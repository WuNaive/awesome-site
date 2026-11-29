#!/usr/bin/env node
/**
 * Post-build sanity check: broken internal links, metadata, anchors, data.
 * Run: npm run check
 */
import fs from 'node:fs';
import {snapshots, docRoute, fileRoute, originalBytes} from './render/snapshots.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
let BASE = (process.env.BASE_PATH || '').trim().replace(/\/+$/, '');
if (BASE && !BASE.startsWith('/')) BASE = `/${BASE}`;
const errors = [];
const warnings = [];

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
	console.error('dist/ is missing. Run `npm run build` first.');
	process.exit(1);
}

const walk = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
	const full = path.join(dir, entry.name);
	return entry.isDirectory() ? walk(full) : [full];
});

const files = walk(DIST);
const pages = files.filter(file => file.endsWith('.html'));
const pageSet = new Set(pages);

const rel = file => path.relative(DIST, file).split(path.sep).join('/');
const pageUrl = file => {
	const r = rel(file);
	if (r.endsWith('index.html')) return `/${r.slice(0, -'index.html'.length)}`;
	return `/${r}`;
};

const stripBase = pathname => {
	if (!BASE) return pathname;
	if (pathname === BASE) return '/';
	if (pathname.startsWith(`${BASE}/`)) return pathname.slice(BASE.length);
	return pathname;
};

const resolveInternal = (href, from) => {
	let url;
	try {
		url = new URL(href, `https://atlas.local${pageUrl(from)}`);
	} catch {
		return {ok: false, reason: 'invalid URL'};
	}
	if (url.origin !== 'https://atlas.local') return {ok: true, external: true};
	if (url.pathname === '/') return {ok: pageSet.has(path.join(DIST, 'index.html')), file: 'index.html'};

	const pathname = stripBase(url.pathname);
	const clean = pathname.replace(/^\/+/, '');
	const candidates = [
		path.join(DIST, clean),
		path.join(DIST, `${clean}.html`),
		path.join(DIST, clean, 'index.html'),
	];
	const hit = candidates.find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
	return {ok: Boolean(hit), file: clean || 'index.html'};
};

const anchorsCache = new Map();
const anchorsOf = file => {
	if (!anchorsCache.has(file)) {
		const html = fs.readFileSync(file, 'utf8');
		const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]));
		anchorsCache.set(file, ids);
	}
	return anchorsCache.get(file);
};

const seenTitles = new Map();
const broken = new Map();
let linkCount = 0;

for (const file of pages) {
	const html = fs.readFileSync(file, 'utf8');
	const name = rel(file);

	if (!/<html lang="(zh-CN|en)">/.test(html)) errors.push(`${name}: missing/incorrect <html lang>`);
	const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/g)];
	if (titles.length !== 1) errors.push(`${name}: expected exactly one <title>, found ${titles.length}`);
	else {
		const title = titles[0][1].trim();
		if (seenTitles.has(title)) warnings.push(`duplicate title “${title}” in ${name} and ${seenTitles.get(title)}`);
		else seenTitles.set(title, name);
	}

	if (!/<link rel="canonical" href="https:\/\/[^"]+">/.test(html)) errors.push(`${name}: missing canonical`);
	if (!/<meta name="description" content="[^"]+">/.test(html)) errors.push(`${name}: missing meta description`);
	const h1s = [...html.matchAll(/<h1[\s>]/g)].length;
	if (h1s !== 1) errors.push(`${name}: expected one <h1>, found ${h1s}`);

	for (const asset of ['styles.css', 'app.js']) {
		const filename = asset.replace('.', '\\.');
		const pattern = new RegExp(`(?:href|src)="([^"]*/assets/[a-f0-9]{12}/${filename})"`);
		const match = html.match(pattern);
		if (!match || !resolveInternal(match[1], file).ok) errors.push(`${name}: missing ${asset}`);
	}

	for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
		try {
			JSON.parse(match[1]);
		} catch {
			errors.push(`${name}: invalid JSON-LD`);
		}
	}

	const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
	const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
	if (duplicateIds.length) errors.push(`${name}: duplicate ids: ${[...new Set(duplicateIds)].join(', ')}`);

	const siteMarkup = html.replace(/<div class="upstream-doc" data-upstream-doc[^>]*>[\s\S]*?<\/article>/, '');
	if (/>undefined</.test(siteMarkup) || />NaN</.test(siteMarkup)) errors.push(`${name}: rendered undefined/NaN`);

	for (const match of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)) {
		const tag = match[0];
		const href = match[1].replace(/&amp;/g, '&');
		linkCount += 1;

		if (/^(https?:|mailto:|tel:)/.test(href) || href.startsWith('#') || href.startsWith('//')) {
			if (href.startsWith('http') && /target="_blank"/.test(tag) && !/rel="[^"]*noopener/.test(tag)) {
				warnings.push(`${name}: target=_blank without noopener → ${href}`);
			}
			continue;
		}

		const result = resolveInternal(href, file);
		if (!result.ok) {
			const key = `${href} (from ${name})`;
			if (!broken.has(href)) broken.set(href, []);
			broken.get(href).push(name);
			if (!broken.has(key)) broken.set(key, []);
		} else if (result.file) {
			const targetFile = path.join(DIST, result.file);
			const hash = new URL(href, 'https://atlas.local/').hash.slice(1);
			if (hash && pageSet.has(targetFile)) {
				const decoded = decodeURIComponent(hash);
				if (!anchorsOf(targetFile).has(decoded)) {
					warnings.push(`${name}: missing anchor #${decoded} in ${result.file}`);
				}
			}
		}
	}
}

if (broken.size) {
	for (const key of broken.keys()) {
		if (!key.includes(' (from ')) errors.push(`broken internal link: ${key} → seen in ${[...new Set(broken.get(key))].slice(0, 3).join(', ')}`);
	}
}

// data
const dataFile = path.join(DIST, 'data', 'lists.json');
if (!fs.existsSync(dataFile)) errors.push('missing data/lists.json');
else {
	const rows = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
	if (!Array.isArray(rows)) errors.push('data/lists.json is not an array');
	else {
		const readingPaths = new Set();
		for (const row of rows) {
			if (!Array.isArray(row)) continue;
			const page = row[7];
			if (page !== '/upstream/' && !/^\/l\/[a-z0-9._-]+\/$/.test(page)) { errors.push('Invalid reading path for ' + row[0]); continue; }
			if (readingPaths.has(page)) errors.push('Duplicate reading path: ' + page);
			readingPaths.add(page);
			const snapshot = snapshots.get(page === '/upstream/' ? 'upstream' : page.split('/')[2]);
			const chinesePath = snapshot?.chinese ? docRoute(snapshot, snapshot.chinese) : null;
			if (row[11] !== chinesePath) errors.push('Incorrect Chinese README path for ' + row[0]);
			for (const prefix of ['', 'en']) {
				const target = path.join(DIST, prefix, page, 'index.html');
				if (!pageSet.has(target)) errors.push('Missing reader: ' + target);
			}
		}
		const bad = rows.filter(row => !Array.isArray(row) || (row.length !== 13 || typeof row[8] !== 'boolean' || !['zh','en','unknown',null].includes(row[12])) || !row[1].startsWith('https://'));
		if (bad.length) errors.push(`data/lists.json: ${bad.length} malformed rows`);
	}
}

// The copy offered by the website must be byte-for-byte identical to its pinned Git blob.
let sourceFiles = 0;
for (const snap of snapshots.values()) {
	for (const name of Object.keys(snap.files)) {
		const file = path.join(DIST,fileRoute(snap,name));
		if (!fs.existsSync(file) || !originalBytes(snap,name).equals(fs.readFileSync(file))) {
			errors.push('Incorrect published source: ' + snap.folder + '/' + name);
		}
		sourceFiles++;
	}
}
console.log(`Verified ${sourceFiles} published source files against their pinned blobs.`);

// sitemap
const sitemapFile = path.join(DIST, 'sitemap.xml');
if (!fs.existsSync(sitemapFile)) errors.push('missing sitemap.xml');
else {
	const sitemap = fs.readFileSync(sitemapFile, 'utf8');
	const locs = [...sitemap.matchAll(/<loc>/g)].length;
	const expected = pages.filter(file => !rel(file).endsWith('404.html')).length;
	if (locs !== expected) errors.push(`sitemap has ${locs} URLs, expected ${expected}`);
}

const htmlCount = pages.length;
const totalBytes = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);

console.log(`Checked ${htmlCount} pages, ${linkCount} links, ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
if (warnings.length) {
	console.log(`\n${warnings.length} warning(s):`);
	for (const warning of warnings.slice(0, 20)) console.log(`  ⚠ ${warning}`);
	if (warnings.length > 20) console.log(`  … ${warnings.length - 20} more`);
}
if (errors.length) {
	console.log(`\n${errors.length} error(s):`);
	for (const error of errors.slice(0, 40)) console.log(`  ✗ ${error}`);
	if (errors.length > 40) console.log(`  … ${errors.length - 40} more`);
	process.exit(1);
}
console.log('✓ No errors.');
