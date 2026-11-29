const CJK = /[㐀-鿿豈-﫿]/gu;
const LATIN = /[A-Za-z]/g;

/* Reads the prose, never code fences, inline code or URLs. A document is only
   labelled by language when the signal is strong enough to stand behind. */
export function detectLanguage(text) {
	const prose = String(text)
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/~~~[\s\S]*?~~~/g, ' ')
		.replace(/`[^`\n]*`/g, ' ')
		.replace(/\]\([^)]*\)/g, ']')
		.replace(/https?:\/\/\S+/g, ' ');
	const cjk = (prose.match(CJK) || []).length;
	const latin = (prose.match(LATIN) || []).length;
	if (cjk >= 30 && cjk * 8 >= latin) return 'zh';
	if (latin >= 100 && cjk * 20 < latin) return 'en';
	return 'unknown';
}

export function languageInfo({hasSource, chinesePath, translations, language, translation}) {
	if (!hasSource) return {kind: 'index'};
	if (translation && ['in_review', 'published'].includes(translation.status)) return {kind: 'own', translation};
	if (chinesePath) return {kind: 'zh'};
	if (translations?.length) return {kind: 'partial', translations};
	if (language === 'zh') return {kind: 'zh'};
	if (language === 'en') return {kind: 'en'};
	return {kind: 'unknown'};
}

export function languageLabel(info, lang) {
	const zh = lang === 'zh';
	if (info.kind === 'zh') return zh ? '上游中文版' : 'Chinese README';
	if (info.kind === 'own') {
		const coverage = Math.round((info.translation?.coverage || 0) * 100);
		if (info.translation?.status === 'published') return zh ? `本站译文 · 已复核${coverage < 100 ? ` ${coverage}%` : ''}` : `Site translation · reviewed`;
		return zh ? `本站译文 · 待复核${coverage < 100 ? ` ${coverage}%` : ''}` : `Site translation · in review`;
	}
	if (info.kind === 'partial') {
		const titles = info.translations.map(section => lang === 'zh' ? section.title : section.original || section.title);
		return zh ? `${titles.join('、')}章节有中文` : `Chinese in ${titles.join(', ')}`;
	}
	if (info.kind === 'en') return zh ? '英文原文' : 'English original';
	if (info.kind === 'index') return zh ? '仓库索引' : 'Index entry';
	return zh ? '上游原文' : 'Upstream source';
}
