import {base, lang} from './context.js';
import {loadSearchIndex} from './search-data.js';
import {languageInfo} from './search-core.js';

export const loadLists = () => loadSearchIndex()
	.then(({items}) => items.filter(item => item.kind !== 'guide'))
	.catch(error => {
		throw error;
	});

export const readingHref = item => {
	const own = item.translation && ['in_review', 'published'].includes(item.translation.status);
	const upstream = lang === 'zh' && !item.anchor && item.chinesePath && !own;
	const path = upstream ? item.chinesePath : item.detailPath;
	return `${base}${lang === 'en' ? '/en' : ''}${path}${item.anchor ? `?read=zh#${item.anchor}` : ''}`;
};

export {languageInfo};
export {languageLabel} from './search-core.js';
