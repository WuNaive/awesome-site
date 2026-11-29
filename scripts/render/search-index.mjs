import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';

export const SHARD_BUCKETS = 256;

export function normalizeSearchText(value) {
	return String(value || '')
		.normalize('NFKC')
		.replace(/[\u200B-\u200D\uFEFF]/g, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();
}

export function bucketForPrefix(prefix) {
	let hash = 0x811c9dc5;
	for (const char of prefix) {
		hash ^= char.codePointAt(0);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash % SHARD_BUCKETS;
}

const tokenize = value => [...new Set(
	normalizeSearchText(value)
		.split(/[\s,;|·/]+/)
		.map(token => token.replace(/^[^\p{L}\p{N}+#.]+|[^\p{L}\p{N}+#.]+$/gu, ''))
		.filter(token => token.length >= 2),
)];

export function buildSearchIndex({lists, guides = [], translatedSections, generatedAt}) {
	const rows = lists.map((item, index) => {
		const sections = translatedSections ? translatedSections(item) : [];
		const translations = sections.map(({id, title, keywords, original, entries}) => {
			const entryText = Object.entries(entries || {})
				.map(([name, desc]) => `${name} ${desc}`)
				.join(' ');
			return [id, title, keywords || '', original || title, entryText];
		});
		return [
			item.name,
			item.desc || '',
			item.sectionSlug || '',
			item.sectionZh || '',
			item.sectionEn || '',
			item.group || item.parent || '',
			item.detailPath,
			Boolean(item.hasSource),
			translations,
			item.chinesePath || null,
			item.language || null,
			item.aliases || [],
			Boolean(item.resourceTerms),
			index,
			'list',
			null,
			null,
			item.translation || null,
		];
	});

	for (const guide of guides) {
		rows.push([
			guide.title,
			guide.summary,
			guide.sectionSlug || '',
			guide.sectionZh || '',
			guide.sectionEn || '',
			'',
			`/guides/${guide.id}/`,
			true,
			[],
			null,
			'zh',
			guide.aliases || [],
			false,
			-1,
			'guide',
			guide.titleEn || guide.title,
			guide.summaryEn || guide.summary,
			null,
		]);
	}

	const buckets = new Map();
	for (let i = 0; i < SHARD_BUCKETS; i++) buckets.set(i, new Map());
	lists.forEach((item, index) => {
		if (!item.resourceTerms) return;
		for (const token of tokenize(item.resourceTerms)) {
			const bucket = buckets.get(bucketForPrefix(token.slice(0, 2)));
			if (!bucket.has(token)) bucket.set(token, []);
			bucket.get(token).push(index);
		}
	});

	const shardFiles = [];
	for (let i = 0; i < SHARD_BUCKETS; i++) {
		const tokens = [...buckets.get(i).entries()].sort(([a], [b]) => a.localeCompare(b, 'en'));
		shardFiles.push({bucket: i, content: JSON.stringify({schemaVersion: 1, tokens})});
	}

	const baseBody = {schemaVersion: 1, rows};
	const releaseId = createHash('sha256')
		.update(JSON.stringify(baseBody))
		.update(shardFiles.map(file => file.content).join('\n'))
		.digest('hex')
		.slice(0, 12);
	const baseJson = JSON.stringify({...baseBody, releaseId});
	const manifest = {
		schemaVersion: 1,
		releaseId,
		generatedAt: generatedAt.toISOString(),
		lists: lists.length,
		guides: guides.length,
		base: `base.${releaseId}.json`,
		terms: {
			dir: `terms/${releaseId}/`,
			buckets: SHARD_BUCKETS,
			prefixLength: 2,
			version: 1,
		},
		budget: {
			baseGzipBytes: gzipSync(baseJson, {level: 9}).length,
		},
	};

	return {
		manifest,
		baseJson,
		shardFiles: shardFiles.map(({bucket, content}) => ({path: `terms/${releaseId}/${bucket}.json`, content})),
		releaseId,
	};
}
