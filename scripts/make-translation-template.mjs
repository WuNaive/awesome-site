#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT} from './render/config.mjs';
import {snapshots} from './render/snapshots.mjs';
import {renderMarkdown} from './render/source-markdown.mjs';
import {collectSegments} from './render/segments.mjs';

const [folder, file, rightsRef = ''] = process.argv.slice(2);
if (!folder || !file) {
	console.error('Usage: node scripts/make-translation-template.mjs <folder> <file> [rightsRef]');
	process.exit(1);
}
const snapshot = snapshots.get(folder);
if (!snapshot) throw new Error('Unknown snapshot: ' + folder);
if (!snapshot.docs.includes(file)) throw new Error('Unknown document: ' + file);

const stripName = (source, name) => {
	if (!name) return source;
	const at = source.indexOf(name);
	if (at === -1) return source;
	return source.slice(at + name.length).replace(/^\s*[-–—:|·]\s*/, '').trim() || source;
};

const article = renderMarkdown(snapshot, file, 'zh', new Map());
const {segments, total} = collectSegments(article.html);
const outDir = path.join(ROOT, 'src/translations/_templates');
fs.mkdirSync(outDir, {recursive: true});
const out = path.join(outDir, `${folder}__${file.replaceAll('/', '__')}.template.json`);
const template = {
	schemaVersion: 1,
	folder,
	file,
	locale: 'zh-CN',
	sourceCommit: snapshot.commit,
	sourceBlob: snapshot.files[file],
	rightsRef,
	status: 'draft',
	method: 'llm-draft',
	total,
	segments: segments.map(({key, kind, sectionId, sectionTitle, name, source, hash}) => ({
		key,
		kind,
		sectionId,
		sectionTitle,
		name,
		source,
		text: kind === 'entry' ? stripName(source, name) : source,
		hash,
		zh: '',
	})),
};
fs.writeFileSync(out, JSON.stringify(template, null, 2));
console.log(`Template: ${path.relative(ROOT, out)}`);
console.log(`Segments: ${total} (headings ${segments.filter(s => s.kind === 'heading').length}, entries ${segments.filter(s => s.kind === 'entry').length}, paragraphs ${segments.filter(s => s.kind === 'paragraph').length})`);
