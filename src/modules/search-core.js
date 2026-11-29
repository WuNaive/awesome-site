/* Shared vocabulary for every search entry point. Pure functions only, so the
   build-time checker can replay the exact ranking the browser uses. */

export const normalizeSearchText = value => String(value || '')
	.normalize('NFKC')
	.replace(/[\u200B-\u200D\uFEFF]/g, '')
	.toLowerCase()
	.replace(/\s+/g, ' ')
	.trim();

export const searchTokens = query => normalizeSearchText(query)
	.split(' ')
	.filter(token => token.length >= 2);

export const SHARD_BUCKETS = 256;

export const bucketForPrefix = prefix => {
	let hash = 0x811c9dc5;
	for (const char of prefix) {
		hash ^= char.codePointAt(0);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash % SHARD_BUCKETS;
};

export function parseSearchRow(row) {
	const sections = (row[8] || []).map(([id, title, keywords, original, entryText = '']) => ({
		id,
		title,
		original: original || title,
		keywords: keywords || '',
		entryText,
		titleLower: normalizeSearchText(title),
		originalLower: normalizeSearchText(original || title),
		keywordsLower: normalizeSearchText(keywords),
		entryLower: normalizeSearchText(entryText),
	}));
	return {
		name: row[0],
		desc: row[1] || '',
		sectionSlug: row[2],
		zh: row[3],
		en: row[4],
		lineage: row[5] || '',
		detailPath: row[6],
		hasSource: row[7],
		sections,
		chinesePath: row[9] || null,
		language: row[10] || null,
		aliases: row[11] || [],
		hasTerms: Boolean(row[12]),
		order: row[13],
		kind: row[14] || 'list',
		nameEn: row[15] || row[0],
		descEn: row[16] || row[1] || '',
		translation: row[17] || null,
		nameLower: normalizeSearchText(row[0]),
		nameEnLower: normalizeSearchText(row[15] || row[0]),
		descLower: normalizeSearchText(row[1]),
		descEnLower: normalizeSearchText(row[16] || row[1]),
		lineageLower: normalizeSearchText(row[5]),
		aliasesLower: (row[11] || []).map(normalizeSearchText),
	};
}

export const displayName = (item, lang) => lang === 'en' ? item.nameEn : item.name;
export const displayDesc = (item, lang) => lang === 'en' ? item.descEn : item.desc;

export function languageInfo(item) {
	if (item.kind === 'guide') return {kind: 'guide'};
	if (!item.hasSource && !item.chinesePath) return {kind: 'index'};
	if (item.translation && ['in_review', 'published'].includes(item.translation.status)) return {kind: 'own', translation: item.translation};
	if (item.chinesePath) return {kind: 'zh'};
	if (item.sections?.length) return {kind: 'partial', translations: item.sections};
	if (item.language === 'zh') return {kind: 'zh'};
	if (item.language === 'en') return {kind: 'en'};
	return {kind: 'unknown'};
}

export function languageLabel(item, lang) {
	const info = languageInfo(item);
	const zh = lang === 'zh';
	if (info.kind === 'guide') return zh ? '中文导读' : 'Chinese guide';
	if (info.kind === 'own') {
		const coverage = Math.round((info.translation?.coverage || 0) * 100);
		if (info.translation?.status === 'published') return zh ? `本站译文 · 已复核${coverage < 100 ? ` ${coverage}%` : ''}` : 'Site translation · reviewed';
		return zh ? `本站译文 · 待复核${coverage < 100 ? ` ${coverage}%` : ''}` : 'Site translation · in review';
	}
	if (info.kind === 'zh') return zh ? '上游中文版' : 'Chinese README';
	if (info.kind === 'partial') {
		const titles = info.translations.map(section => zh ? section.title : section.original || section.title);
		return zh ? `${titles.join('、')}章节有中文` : `Chinese in ${titles.join(', ')}`;
	}
	if (info.kind === 'index') return zh ? '仓库索引' : 'Index entry';
	if (info.kind === 'en') return zh ? '英文原文' : 'English original';
	return zh ? '上游原文' : 'Upstream source';
}

/* Scores follow the handbook: exact name, editor alias, section title,
   prefix, name containment, section keywords, description, lineage, terms. */
export const SCORES = {
	nameExact: 0,
	aliasExact: 0.4,
	sectionExact: 0.6,
	namePrefix: 1,
	aliasPrefix: 1.2,
	nameContains: 2,
	sectionContains: 3,
	descContains: 4,
	lineageContains: 5,
	term: 6,
};

const pushMatch = (matches, item, {score, reason, anchor = '', label = ''}) => {
	matches.push({
		...item,
		score,
		reason,
		anchor,
		label,
		key: `${item.detailPath}#${anchor}`,
	});
};

export function searchBase(items, query, {section = 'all', lang = 'zh'} = {}) {
	const q = normalizeSearchText(query);
	if (!q) return {query: '', matches: [], total: 0};
	const matches = [];
	for (const item of items) {
		if (section !== 'all' && item.sectionSlug !== section) continue;
		const primaryName = lang === 'en' ? item.nameEnLower : item.nameLower;
		const secondaryName = lang === 'en' ? item.nameLower : item.nameEnLower;
		const primaryDesc = lang === 'en' ? item.descEnLower : item.descLower;

		if (primaryName === q || secondaryName === q) {
			pushMatch(matches, item, {score: SCORES.nameExact, reason: 'name'});
		} else if (item.aliasesLower.some(alias => alias === q)) {
			pushMatch(matches, item, {score: SCORES.aliasExact, reason: 'alias'});
		} else if (primaryName.startsWith(q) || secondaryName.startsWith(q)) {
			pushMatch(matches, item, {score: SCORES.namePrefix, reason: 'prefix'});
		} else if (item.aliasesLower.some(alias => alias.startsWith(q))) {
			pushMatch(matches, item, {score: SCORES.aliasPrefix, reason: 'alias'});
		} else if (primaryName.includes(q) || secondaryName.includes(q)) {
			pushMatch(matches, item, {score: SCORES.nameContains, reason: 'name'});
		} else if (primaryDesc.includes(q)) {
			pushMatch(matches, item, {score: SCORES.descContains, reason: 'desc'});
		} else if (item.lineageLower.includes(q)) {
			pushMatch(matches, item, {score: SCORES.lineageContains, reason: 'lineage'});
		}

		for (const sectionInfo of item.sections) {
			const title = lang === 'en' ? sectionInfo.originalLower : sectionInfo.titleLower;
			const entry = sectionInfo.entryLower;
			const keywords = sectionInfo.keywordsLower;
			let score = null;
			if (title === q) score = SCORES.sectionExact;
			else if (keywords.includes(q) || entry.includes(q)) score = SCORES.sectionContains;
			if (score === null) continue;
			pushMatch(matches, item, {
				score,
				reason: 'section',
				anchor: sectionInfo.id,
				label: lang === 'en' ? sectionInfo.original : sectionInfo.title,
			});
		}
	}
	return finish(matches, q, items, section);
}

const finish = (matches, query, items, section) => {
	const seen = new Set();
	const unique = [];
	for (const match of matches.sort((a, b) => a.score - b.score
		|| a.order - b.order
		|| displayName(a, 'zh').localeCompare(displayName(b, 'zh'), 'en'))) {
		if (seen.has(match.key)) continue;
		seen.add(match.key);
		unique.push(match);
	}
	return {query, matches: unique, total: unique.length, items, section};
};

export function scoreOf(match) {
	return match.score;
}

export function matchTermShards(items, tokens, shards) {
	if (!tokens.length) return [];
	const postings = tokens.map(token => {
		const ids = new Set();
		const seenBuckets = new Set();
		for (const tokenPrefix of [token.slice(0, 2)]) {
			const bucket = bucketForPrefix(tokenPrefix);
			if (seenBuckets.has(bucket)) continue;
			seenBuckets.add(bucket);
			for (const [term, listIds] of shards.get(bucket) || []) {
				if (!term.startsWith(token)) continue;
				for (const id of listIds) ids.add(id);
			}
		}
		return ids;
	});
	if (postings.some(set => set.size === 0)) return [];
	let ids = [...postings[0]].filter(id => postings.slice(1).every(set => set.has(id)));
	return ids.map(id => items[id]).filter(Boolean);
}

export function mergeTermMatches(result, termItems) {
	if (!termItems.length) return result;
	const seen = new Set(result.matches.map(match => match.key));
	const extra = [];
	for (const item of termItems) {
		const key = `${item.detailPath}#`;
		if (seen.has(key)) continue;
		seen.add(key);
		extra.push({...item, score: SCORES.term, reason: 'term', anchor: '', label: '', key});
	}
	if (!extra.length) return result;
	const matches = [...result.matches, ...extra].sort((a, b) => a.score - b.score || a.order - b.order);
	return {...result, matches, total: matches.length};
}

export function reasonLabel(reason, lang) {
	const zh = lang === 'zh';
	return {
		name: zh ? '名称匹配' : 'Name',
		prefix: zh ? '名称前缀' : 'Name prefix',
		alias: zh ? '编辑别名' : 'Alias',
		section: zh ? '章节匹配' : 'Section',
		desc: zh ? '简介匹配' : 'Summary',
		lineage: zh ? '分组匹配' : 'Group',
		term: zh ? '资源词匹配' : 'Resource term',
	}[reason] || (zh ? '匹配' : 'Match');
}
