#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [templatePath, sizeArg = '220'] = process.argv.slice(2);
if (!templatePath) {
	console.error('Usage: node scripts/split-translation-template.mjs <template.json> [size]');
	process.exit(1);
}
const template = JSON.parse(fs.readFileSync(path.resolve(ROOT, templatePath), 'utf8'));
const size = Math.max(20, Number.parseInt(sizeArg, 10) || 220);
const base = `${template.folder}__${template.file.replaceAll('/', '__')}`;
const outDir = path.join(ROOT, 'src/translations/_drafts', template.folder, template.file.replaceAll('/', '__'));
fs.rmSync(outDir, {recursive: true, force: true});
fs.mkdirSync(outDir, {recursive: true});

const parts = [];
for (let i = 0; i < template.segments.length; i += size) parts.push(template.segments.slice(i, i + size));
parts.forEach((segments, index) => {
	const part = {
		schemaVersion: 1,
		folder: template.folder,
		file: template.file,
		locale: template.locale,
		sourceCommit: template.sourceCommit,
		sourceBlob: template.sourceBlob,
		rightsRef: template.rightsRef,
		status: 'in_review',
		method: 'llm-draft',
		part: index + 1,
		totalParts: parts.length,
		segments,
	};
	const file = path.join(outDir, `${base}__part-${String(index + 1).padStart(2, '0')}.json`);
	fs.writeFileSync(file, JSON.stringify(part, null, 2));
});
console.log(`Wrote ${parts.length} part(s) to ${path.relative(ROOT, outDir)}`);
for (const [index, segments] of parts.entries()) {
	const kinds = segments.reduce((acc, segment) => ((acc[segment.kind] = (acc[segment.kind] || 0) + 1), acc), {});
	console.log(`part-${String(index + 1).padStart(2, '0')}: ${segments.length} segments`, kinds);
}
