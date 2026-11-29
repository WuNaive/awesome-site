import fs from 'node:fs';
import path from 'node:path';
import {ROOT} from './config.mjs';
import {snapshots} from './snapshots.mjs';

const source = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/editorial/guides.json'), 'utf8'));
export const rightsById = new Map(source.rights.map(record => [record.id, record]));

if (source.schemaVersion !== 1) throw new Error('Unsupported editorial schema');

const published = [];
for (const guide of source.guides) {
	if (!/^[a-z0-9][a-z0-9-]*$/.test(guide.id)) throw new Error('Invalid guide id: ' + guide.id);
	if (!['draft', 'in_review', 'published', 'needs_review', 'withdrawn'].includes(guide.status)) {
		throw new Error(`Unknown guide status: ${guide.id} ${guide.status}`);
	}
	if (guide.status !== 'published') continue;
	for (const field of ['title', 'summary', 'problem', 'decision', 'reviewedBy', 'reviewedAt', 'rightsRef']) {
		if (!guide[field]) throw new Error(`Published guide ${guide.id} is missing ${field}`);
	}
	if (!Array.isArray(guide.sources) || !guide.sources.length) throw new Error(`Guide ${guide.id} has no sources`);
	if (!Array.isArray(guide.options) || guide.options.length < 2) throw new Error(`Guide ${guide.id} needs at least two options`);
	const rights = rightsById.get(guide.rightsRef);
	if (!rights) throw new Error(`Guide ${guide.id} references unknown rights record ${guide.rightsRef}`);
	if (!rights.allowed?.includes('display') || !rights.allowed?.includes('translate')) {
		throw new Error(`Rights record ${rights.id} does not allow display and translation`);
	}
	const snapshot = snapshots.get(guide.repositoryPath.split('/')[2]);
	if (!snapshot) throw new Error(`Guide ${guide.id} points at a missing repository ${guide.repositoryPath}`);
	if (snapshot.commit !== guide.sourceCommit || snapshot.files[guide.sourceFile] !== guide.sourceBlob) {
		throw new Error(`Guide ${guide.id} source no longer matches the pinned snapshot`);
	}
	published.push({...guide, rights});
}

export const guides = published;
export const rights = source.rights;
export const guideBySection = new Map(guides.map(guide => [guide.sectionSlug, guide]));

const aliasSource = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/editorial/search-aliases.json'), 'utf8'));
if (aliasSource.schemaVersion !== 1) throw new Error('Unsupported alias schema');
if (!aliasSource.reviewedBy || !aliasSource.reviewedAt) throw new Error('Alias records need a reviewer and date');
const aliasRecords = new Map();
for (const record of aliasSource.records) {
	if (!Array.isArray(record.aliases) || !record.aliases.length) throw new Error(`Alias record ${record.detailPath} is empty`);
	if (record.detailPath !== '/upstream/' && !/^\/l\/[a-z0-9._-]+\/$/.test(record.detailPath)) {
		throw new Error(`Alias record has an invalid path: ${record.detailPath}`);
	}
	aliasRecords.set(record.detailPath, record.aliases.map(String));
}
export const aliasesByPath = aliasRecords;

const keywordSource = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/editorial/section-keywords.json'), 'utf8'));
if (keywordSource.schemaVersion !== 1) throw new Error('Unsupported section keyword schema');
const keywordRecords = new Map();
for (const record of keywordSource.records) {
	const snapshot = snapshots.get(record.folder);
	if (!snapshot || !snapshot.docs.includes(record.file)) {
		throw new Error(`Section keywords point at a missing document: ${record.folder}/${record.file}`);
	}
	keywordRecords.set(`${record.folder}/${record.file}`, record.sections || {});
}
export function sectionKeywordsFor(folder, file, sectionId) {
	return keywordRecords.get(`${folder}/${file}`)?.[sectionId] || [];
}
export const sectionKeywordRecords = [...keywordRecords.entries()];
