import {BASE_PATH, SITE_URL} from './config.mjs';

export const esc = value => String(value)
	.replace(/&/g, '&amp;')
	.replace(/</g, '&lt;')
	.replace(/>/g, '&gt;')
	.replace(/"/g, '&quot;')
	.replace(/'/g, '&#39;');

export const prefixFor = lang => (lang === 'en' ? '/en' : '');

export const href = (p, lang) => `${BASE_PATH}${prefixFor(lang)}${p}`;

export const absolute = (p, lang) => `${SITE_URL}${href(p, lang)}`;

export const asset = p => `${BASE_PATH}${p}`;

export const githubPath = url => {
	try {
		const parsed = new URL(url);
		const parts = parsed.pathname.split('/').filter(Boolean);
		if (parsed.host === 'github.com' && parts.length >= 2) {
			return `${parts[0]}/${parts[1].replace(/\.git$/, '')}`;
		}
		return parsed.host.replace(/^www\./, '');
	} catch {
		return '';
	}
};

export const initials = name => {
	const cleaned = name.replace(/[^\p{L}\p{N}.+# ]/gu, ' ').replace(/^[.\s]+/, '');
	const words = cleaned.split(/[\s/]+/).filter(Boolean);
	if (words.length > 1) {
		const a = words[0].match(/[\p{L}\p{N}]/u)?.[0] || '';
		const b = words[1].match(/[\p{L}\p{N}]/u)?.[0] || '';
		return (a + b).toUpperCase();
	}
	const only = cleaned.replace(/[^\p{L}\p{N}]/gu, '');
	return only.slice(0, 2).toUpperCase();
};
