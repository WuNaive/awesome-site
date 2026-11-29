#!/usr/bin/env node
/**
 * Search acceptance checks: fixed 30-query set, NFKC equivalence, shard integrity
 * and the R14 byte budgets. Run after `node scripts/build.mjs`.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {
	bucketForPrefix,
	matchTermShards,
	mergeTermMatches,
	parseSearchRow,
	searchBase,
	searchTokens,
} from '../src/modules/search-core.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const failures = [];

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const gzipSize = file => gzipSync(fs.readFileSync(file), {level: 9}).length;
const kb = n => `${n.toLocaleString('en-US')} B`;

const manifestFile = path.join(DIST, 'data/search/manifest.json');
if (!fs.existsSync(manifestFile)) {
	console.error('Missing search manifest. Run `npm run build` first.');
	process.exit(1);
}
const manifest = readJson(manifestFile);
if (manifest.schemaVersion !== 1) failures.push('search manifest schemaVersion is not 1');
if (!/^[a-f0-9]{12}$/.test(manifest.releaseId)) failures.push('search manifest releaseId is not a 12-char hash');

const baseFile = path.join(DIST, 'data/search', manifest.base);
const base = readJson(baseFile);
const items = base.rows.map(parseSearchRow);

const shards = new Map();
const tokenBuckets = new Map();
const covered = new Set();
for (let bucket = 0; bucket < manifest.terms.buckets; bucket++) {
	const file = path.join(DIST, 'data/search', manifest.terms.dir, `${bucket}.json`);
	if (!fs.existsSync(file)) {
		failures.push(`missing term shard ${bucket}`);
		continue;
	}
	const body = readJson(file);
	if (!Array.isArray(body.tokens)) {
		failures.push(`term shard ${bucket} has no token array`);
		continue;
	}
	shards.set(bucket, body.tokens);
	for (const [token, ids] of body.tokens) {
		if (bucketForPrefix(token.slice(0, 2)) !== bucket) failures.push(`token ${token} is in the wrong bucket`);
		if (tokenBuckets.has(token)) failures.push(`duplicate token across shards: ${token}`);
		tokenBuckets.set(token, bucket);
		for (const id of ids) {
			if (!Number.isInteger(id) || id < 0 || id >= items.length) failures.push(`bad list id ${id} for token ${token}`);
			covered.add(id);
		}
	}
}
for (const [index, item] of items.entries()) {
	if (item.kind === 'list' && item.hasTerms && !covered.has(index)) failures.push(`list ${item.name} has terms but no shard postings`);
}

const search = query => {
	const result = searchBase(items, query, {lang: 'zh'});
	const tokens = searchTokens(query);
	if (!tokens.length) return result;
	const terms = matchTermShards(items, tokens, shards);
	return terms.length ? mergeTermMatches(result, terms) : result;
};

const cases = readJson(path.join(ROOT, 'test/search-cases.json')).cases;
let answerable = 0;
let answerablePass = 0;
for (const testCase of cases) {
	const result = search(testCase.query);
	if (!testCase.expect.length) {
		if (result.total !== 0) failures.push(`zero case “${testCase.query}” returned ${result.total} results`);
		continue;
	}
	answerable += 1;
	const top = result.matches.slice(0, 3).map(match => match.detailPath);
	const hit = testCase.expect.some(target => top.includes(target));
	if (hit) answerablePass += 1;
	else failures.push(`“${testCase.query}” missed top three: expected ${testCase.expect.join(' or ')}, got ${top.join(' | ') || 'nothing'}`);
}

const a = search('winston').matches.map(match => `${match.detailPath}#${match.anchor || ''}`);
const b = search('ｗｉｎｓｔｏｎ').matches.map(match => `${match.detailPath}#${match.anchor || ''}`);
if (a.join('|') !== b.join('|')) failures.push('NFKC equivalence failed: winston and full-width winston differ');

const fixtures = readJson(path.join(ROOT, 'test/finder-fixtures.json')).fixtures;
for (const fixture of fixtures) {
	const file = path.join(DIST, fixture.path.replace(/^\//, ''), 'index.html');
	if (!fs.existsSync(file)) {
		failures.push(`finder fixture page is missing: ${fixture.path}`);
		continue;
	}
	const html = fs.readFileSync(file, 'utf8');
	const doc = html.match(/<div class="upstream-doc"[\s\S]*?<\/article>/)?.[0] || '';
	if (!doc) failures.push(`finder fixture has no upstream document: ${fixture.path}`);
	if (!new RegExp(`<${fixture.element}[\\s>]`).test(doc)) failures.push(`finder fixture ${fixture.path} has no <${fixture.element}>`);
	if (!html.includes('data-finder-input')) failures.push(`finder fixture ${fixture.path} has no finder control`);
	if (!doc.toLowerCase().includes(fixture.query.toLowerCase())) failures.push(`finder fixture ${fixture.path} no longer contains “${fixture.query}”`);
}

const baseBytes = gzipSize(baseFile);
if (baseBytes > 150000) failures.push(`base search index is ${kb(baseBytes)} gzip, budget 150,000 B`);
if (baseBytes > 120000) console.log(`Note: base index is ${kb(baseBytes)} gzip; move translation entry text into shards before adding many more documents.`);
const indexBytes = {};
for (const file of ['all/index.html', 'en/all/index.html']) {
	const full = path.join(DIST, file);
	if (!fs.existsSync(full)) {
		failures.push(`missing ${file}`);
		continue;
	}
	const bytes = gzipSize(full);
	indexBytes[file] = bytes;
	if (bytes > 180000) failures.push(`${file} is ${kb(bytes)} gzip, budget 180,000 B`);
}
if (manifest.budget?.baseGzipBytes && Math.abs(manifest.budget.baseGzipBytes - baseBytes) > 1024) {
	failures.push('manifest base budget does not match the measured base index');
}

console.log(`R02 cases: ${answerablePass}/${answerable} answerable in top three (${Math.round(answerablePass / answerable * 100)}%), ${cases.length} total including zero cases.`);
console.log(`R14 budgets: base ${kb(baseBytes)} / 150,000; /all ${kb(indexBytes['all/index.html'] || 0)} and /en/all ${kb(indexBytes['en/all/index.html'] || 0)} / 180,000.`);
console.log(`R04 fixtures: ${fixtures.length} pages present (list, table, paragraph), finder control and expected text intact.`);
console.log(`Term shards: ${manifest.terms.buckets} files, ${tokenBuckets.size.toLocaleString('en-US')} tokens, ${covered.size} lists covered.`);

if (failures.length) {
	console.log(`\n${failures.length} failure(s):`);
	for (const failure of failures.slice(0, 40)) console.log(`  ✗ ${failure}`);
	process.exit(1);
}
console.log('✓ Search checks passed.');
