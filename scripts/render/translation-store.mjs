import fs from 'node:fs';
import path from 'node:path';
import {ROOT} from './config.mjs';
import {rightsById, sectionKeywordsFor} from './editorial.mjs';
import {snapshots} from './snapshots.mjs';

const DIR = path.join(ROOT, 'src/translations');
const STATUSES = new Set(['draft', 'in_review', 'published', 'needs_review', 'withdrawn']);
const ACTIVE = new Set(['in_review', 'published']);

const walk = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
	const full = path.join(dir, entry.name);
	return entry.isDirectory() ? walk(full) : [full];
});

const records = new Map();
const byFolder = new Map();

if (fs.existsSync(DIR)) {
	for (const file of walk(DIR).filter(file => file.endsWith('.zh.json'))) {
		const record = JSON.parse(fs.readFileSync(file, 'utf8'));
		if (record.schemaVersion !== 1) throw new Error(`Unsupported translation schema: ${file}`);
		if (!record.folder || !record.file) throw new Error(`Translation is missing folder/file: ${file}`);
		if (!STATUSES.has(record.status)) throw new Error(`Unknown translation status: ${file}`);
		const snapshot = snapshots.get(record.folder);
		if (!snapshot) throw new Error(`Translation points at a missing repository: ${file}`);
		if (!snapshot.docs.includes(record.file)) throw new Error(`Translation points at a missing document: ${file}`);
		const rights = rightsById.get(record.rightsRef);
		if (!rights) throw new Error(`Translation has no rights record: ${file}`);
		if (!rights.allowed?.includes('display') || !rights.allowed?.includes('translate')) {
			throw new Error(`Rights record ${rights.id} does not allow translation: ${file}`);
		}
		if (record.status === 'published' && (!record.reviewedBy || !record.reviewedAt)) {
			throw new Error(`Published translation needs a reviewer and review date: ${file}`);
		}
		if (!record.segments || typeof record.segments !== 'object') throw new Error(`Translation has no segments: ${file}`);
		for (const [key, segment] of Object.entries(record.segments)) {
			if (!['heading', 'entry', 'paragraph'].includes(segment.kind)) throw new Error(`Unknown segment kind ${segment.kind}: ${file}`);
			if (!segment.hash || !segment.zh) throw new Error(`Segment ${key} is missing hash or zh text: ${file}`);
		}
		const stale = snapshot.commit !== record.sourceCommit || snapshot.files[record.file] !== record.sourceBlob;
		const effectiveStatus = stale ? 'needs_review' : record.status;
		const normalized = {...record, stale, effectiveStatus};
		const key = `${record.folder}/${record.file}`;
		if (records.has(key)) throw new Error(`Duplicate translation: ${key}`);
		records.set(key, normalized);
		if (!byFolder.has(record.folder)) byFolder.set(record.folder, []);
		byFolder.get(record.folder).push(normalized);
	}
}

export function translationFor(folder, file) {
	return records.get(`${folder}/${file}`) || null;
}

export function translationForSnapshot(snapshot, file = snapshot?.primary) {
	if (!snapshot || !file) return null;
	return translationFor(snapshot.folder, file);
}

export function translationSummary(snapshot, file = snapshot?.primary) {
	const record = translationForSnapshot(snapshot, file);
	if (!record) return null;
	const stats = record.stats || {};
	const total = Number(stats.total) || 0;
	const translated = Number(stats.translated) || 0;
	return {
		status: record.effectiveStatus,
		coverage: total ? Math.min(1, translated / total) : 0,
		reviewedBy: record.reviewedBy || null,
		reviewedAt: record.reviewedAt || null,
		stale: record.stale,
	};
}

export function translationSections(snapshot, file = snapshot?.primary) {
	const record = translationForSnapshot(snapshot, file);
	if (!record || !ACTIVE.has(record.effectiveStatus)) return [];
	const sections = new Map();
	for (const [key, segment] of Object.entries(record.segments)) {
		const id = key.startsWith('h:') ? key.slice(2) : segment.sectionId || key.split(':')[1];
		if (!id || id === 'root') continue;
		if (!sections.has(id)) sections.set(id, {id, title: '', original: '', keywords: [], entryText: []});
		const section = sections.get(id);
		if (segment.kind === 'heading') {
			section.title = segment.zh;
			section.original = segment.original || segment.zh;
			section.keywords.push(segment.zh, segment.original || '');
			continue;
		}
		section.keywords.push(segment.name || '', segment.zh);
		section.entryText.push(segment.zh);
	}
	return [...sections.values()]
		.filter(section => section.title)
		.map(section => ({
			id: section.id,
			title: section.title,
			original: section.original || section.title,
			keywords: [...new Set([
				...sectionKeywordsFor(record.folder, record.file, section.id),
				...section.keywords.filter(Boolean),
			])].join(' '),
			entryText: section.entryText.join(' '),
		}));
}

export const translations = [...records.values()];
