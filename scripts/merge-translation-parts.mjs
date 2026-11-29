#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT} from './render/config.mjs';

const [folder, file] = process.argv.slice(2);
if (!folder || !file) {
	console.error('Usage: node scripts/merge-translation-parts.mjs <folder> <file>');
	process.exit(1);
}
const dir = path.join(ROOT, 'src/translations/_drafts', folder, file.replaceAll('/', '__'));
if (!fs.existsSync(dir)) throw new Error('No draft directory: ' + dir);
const m = name => name.endsWith('.translated.json');
const allFiles = fs.readdirSync(dir).filter(name => name.endsWith('.json')).sort();
const translatedFiles = allFiles.filter(m);
const partFiles = (translatedFiles.length ? translatedFiles : allFiles);
if (!partFiles.length) throw new Error('No draft parts in ' + dir);
const parts = partFiles.map(name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
const first = parts[0];
for (const part of parts) {
	if (part.folder !== folder || part.file !== file) throw new Error('Part metadata mismatch');
	if (part.sourceCommit !== first.sourceCommit || part.sourceBlob !== first.sourceBlob) throw new Error('Part source mismatch');
}
const segments = {};
let total = 0;
let translated = 0;
for (const part of parts) {
	for (const segment of part.segments) {
		total += 1;
		if (!segment.zh || !String(segment.zh).trim()) continue;
		if (Object.hasOwn(segments, segment.key)) throw new Error('Duplicate segment: ' + segment.key);
		segments[segment.key] = {
			kind: segment.kind,
			hash: segment.hash,
			zh: String(segment.zh).trim(),
			...(segment.kind === 'heading' ? {original: segment.source} : {}),
			...(segment.kind === 'entry' ? {name: segment.name, sectionId: segment.sectionId} : {}),
			...(segment.kind === 'paragraph' ? {sectionId: segment.sectionId} : {}),
		};
		translated += 1;
	}
}
const record = {
	schemaVersion: 1,
	folder,
	file,
	locale: 'zh-CN',
	sourceCommit: first.sourceCommit,
	sourceBlob: first.sourceBlob,
	rightsRef: first.rightsRef,
	status: 'in_review',
	method: 'llm-draft',
	reviewedBy: null,
	reviewedAt: null,
	stats: {total, translated},
	segments,
};
const outDir = path.join(ROOT, 'src/translations', folder);
fs.mkdirSync(outDir, {recursive: true});
const outFile = path.join(outDir, `${file}.zh.json`);
fs.writeFileSync(outFile, JSON.stringify(record, null, 2));
console.log(`Merged ${parts.length} part(s): ${path.relative(ROOT, outFile)}`);
console.log(`Translated ${translated}/${total} segments (${Math.round(translated / total * 100)}%).`);
