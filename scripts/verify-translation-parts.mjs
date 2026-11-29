#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [folder, file] = process.argv.slice(2);
if (!folder || !file) {
	console.error('Usage: node scripts/verify-translation-parts.mjs <folder> <file>');
	process.exit(1);
}
const dir = path.join(ROOT, 'src/translations/_drafts', folder, file.replaceAll('/', '__'));
const originals = fs.readdirSync(dir).filter(name => name.endsWith('.json') && !name.endsWith('.translated.json')).sort();
const failures = [];
let total = 0;
let translated = 0;
for (const name of originals) {
	const original = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
	const target = path.join(dir, name.replace('.json', '.translated.json'));
	if (!fs.existsSync(target)) {
		failures.push(`${name}: no translated file`);
		total += original.segments.length;
		continue;
	}
	const translatedPart = JSON.parse(fs.readFileSync(target, 'utf8'));
	if (translatedPart.segments.length !== original.segments.length) {
		failures.push(`${name}: segment count ${translatedPart.segments.length} != ${original.segments.length}`);
	}
	const byKey = new Map(translatedPart.segments.map(segment => [segment.key, segment]));
	for (const segment of original.segments) {
		total += 1;
		const hit = byKey.get(segment.key);
		if (!hit) {
			failures.push(`${name}: missing ${segment.key}`);
			continue;
		}
		if (hit.hash !== segment.hash) failures.push(`${name}: hash changed for ${segment.key}`);
		if (!hit.zh || !String(hit.zh).trim()) {
			failures.push(`${name}: empty zh for ${segment.key}`);
			continue;
		}
		translated += 1;
	}
}
console.log(`Parts: ${originals.length}; translated ${translated}/${total} segments (${Math.round(translated / total * 100)}%).`);
if (failures.length) {
	console.log(`\n${failures.length} issue(s):`);
	for (const failure of failures.slice(0, 40)) console.log('  ✗ ' + failure);
	process.exit(1);
}
console.log('✓ All parts match the source segments and have Chinese text.');
