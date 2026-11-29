#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {ROOT} from './render/config.mjs';
import {snapshots} from './render/snapshots.mjs';
import {renderMarkdown} from './render/source-markdown.mjs';
import {applyTranslations} from './render/apply-translation.mjs';

const args = process.argv.slice(2);
const [folder, file] = args;
const reviewerIndex = args.indexOf('--reviewer');
const reviewer = reviewerIndex >= 0 ? args[reviewerIndex + 1] : '';
const publish = args.includes('--publish');
const unpublish = args.includes('--unpublish');
if (!folder || !file || (!publish && !unpublish)) {
	console.error('Usage: node scripts/review-translation.mjs <folder> <file> --publish --reviewer "姓名"');
	console.error('       node scripts/review-translation.mjs <folder> <file> --unpublish');
	process.exit(1);
}
const recordFile = path.join(ROOT, 'src/translations', folder, `${file}.zh.json`);
if (!fs.existsSync(recordFile)) throw new Error('No translation record: ' + recordFile);
const record = JSON.parse(fs.readFileSync(recordFile, 'utf8'));

if (unpublish) {
	record.status = 'in_review';
	record.reviewedBy = null;
	record.reviewedAt = null;
	fs.writeFileSync(recordFile, JSON.stringify(record, null, 2));
	console.log(`Set ${folder}/${file} back to in_review.`);
	process.exit(0);
}

if (!reviewer.trim()) throw new Error('Publishing requires --reviewer "姓名"');
const snapshot = snapshots.get(folder);
if (!snapshot || !snapshot.docs.includes(file)) throw new Error('Unknown document');
if (snapshot.files[file] !== record.sourceBlob) throw new Error('Translation is stale; re-translate before publishing');
const article = renderMarkdown(snapshot, file, 'zh', new Map());
const result = applyTranslations(article.html, {...record, effectiveStatus: 'published', stale: false}, 'zh');
if (result.coverage < 1 || result.skipped.length) {
	throw new Error(`Cannot publish: coverage ${Math.round(result.coverage * 100)}%, skipped ${result.skipped.length} segment(s)`);
}
record.status = 'published';
record.reviewedBy = reviewer.trim();
record.reviewedAt = new Date().toISOString().slice(0, 10);
record.method = record.method === 'llm-draft' ? 'llm-draft+human-review' : record.method;
record.stats = {total: result.total, translated: result.applied};
fs.writeFileSync(recordFile, JSON.stringify(record, null, 2));
console.log(`Published ${folder}/${file} · reviewer ${record.reviewedBy} · coverage ${Math.round(result.coverage * 100)}%.`);
