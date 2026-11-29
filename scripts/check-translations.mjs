#!/usr/bin/env node
import {translations} from './render/translation-store.mjs';
import {sectionKeywordRecords} from './render/editorial.mjs';
import {snapshots} from './render/snapshots.mjs';
import {renderMarkdown} from './render/source-markdown.mjs';
import {applyTranslations} from './render/apply-translation.mjs';

const failures = [];
const rows = [];
const strict = process.env.STRICT_TRANSLATIONS === '1';

for (const record of translations) {
	const folder = record.folder;
	const snapshot = snapshots.get(folder);
	if (!snapshot) continue;
	const file = record.file;
	const article = renderMarkdown(snapshot, file, 'zh', new Map());
	const result = applyTranslations(article.html, record, 'zh');
	const pct = Math.round(result.coverage * 100);
	rows.push({folder, file, status: record.effectiveStatus, stale: record.stale, coverage: pct, applied: result.applied, total: result.total, skipped: result.skipped});
	if (record.effectiveStatus === 'published') {
		if (record.stale) failures.push(`${folder}/${file}: published translation is stale`);
		if (result.coverage < 1) failures.push(`${folder}/${file}: published translation covers only ${pct}%`);
	}
	if (strict && record.effectiveStatus !== 'published') {
		failures.push(`${folder}/${file}: STRICT_TRANSLATIONS=1 requires a published, reviewed translation`);
	}
	if (record.effectiveStatus === 'in_review' && result.coverage < 0.95) {
		failures.push(`${folder}/${file}: in-review translation covers only ${pct}% (expected at least 95%)`);
	}
	if (record.stats && record.stats.total !== result.total) {
		failures.push(`${folder}/${file}: stats.total ${record.stats.total} != rendered total ${result.total}`);
	}
	const headings = new Set(article.headings.map(heading => heading.id));
	for (const [key, sections] of sectionKeywordRecords) {
		if (key !== `${folder}/${file}`) continue;
		for (const sectionId of Object.keys(sections)) {
			if (!headings.has(sectionId)) failures.push(`${folder}/${file}: section keyword points at missing heading ${sectionId}`);
		}
	}
}

for (const row of rows) {
	console.log(`${(row.folder + '/' + row.file).padEnd(46)} ${row.status.padEnd(12)} ${String(row.coverage).padStart(3)}%  ${row.applied}/${row.total}${row.stale ? '  STALE' : ''}`);
	if (row.skipped?.length) console.log(`  not applied: ${row.skipped.slice(0, 8).join(', ')}`);
}
if (failures.length) {
	console.log(`\n${failures.length} failure(s):`);
	for (const failure of failures) console.log('  ✗ ' + failure);
	process.exit(1);
}
console.log('✓ Translation records match their pinned sources.');
