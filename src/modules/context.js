export const doc = document.documentElement;
const body = document.body;

export const lang = body.dataset.lang === 'en' ? 'en' : 'zh';
export const base = body.dataset.base || '';
export const page = body.dataset.page || 'home';

export const COPY = {
	shown: (a, b) => `${a} / ${b}`,
	remaining: n => `+${n}`,
	suggestCount: n => lang === 'zh' ? `${n} 条结果` : `${n}`,
	sectionShown: (a, b) => `${a} / ${b}`,
	all: 'ALL RESULTS',
	randomError: lang === 'zh' ? '索引载入失败，请重试' : 'ERROR',
	loading: lang === 'zh' ? '正在载入索引…' : 'Loading index…',
	retry: lang === 'zh' ? '重试' : 'Retry',
	indexError: lang === 'zh'
		? '索引载入失败，已保留输入；可重试或继续浏览本页条目。'
		: 'Search index failed to load. Your query is kept; retry or keep browsing the loaded records.',
	termError: lang === 'zh'
		? '基础索引已就绪；资源词分片载入失败，深层工具名可能没有出现。'
		: 'Base index ready; resource-term shards failed to load, so deep tool names may be missing.',
	removeFilter: label => lang === 'zh' ? `移除筛选：${label}` : `Remove filter: ${label}`,
	searchChip: lang === 'zh' ? '搜索' : 'Query',
	filterSource: lang === 'zh' ? '仅看站内原文' : 'On-site READMEs',
	filterChinese: lang === 'zh' ? '有上游中文版' : 'Chinese README',
	filterReadable: lang === 'zh' ? '有中文可读' : 'Any Chinese',
	sortChip: lang === 'zh' ? '排序' : 'Sort',
};

export const allPath = `${base}${lang === 'en' ? '/en' : ''}/all/`;
