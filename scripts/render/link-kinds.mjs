import {load} from 'cheerio/slim';

const suffix = (kind, lang) => {
	const zh = lang === 'zh';
	if (kind === 'external') return zh ? '（外部站点）' : ' (external site)';
	if (kind === 'download') return zh ? '（下载原始文件）' : ' (download)';
	return '';
};

export function annotateLinks(html, lang) {
	const $ = load(html, {}, false);
	$('a[href]').each((_, element) => {
		const link = $(element);
		if (link.attr('data-link-kind')) return;
		const href = link.attr('href') || '';
		const kind = href.startsWith('#') ? 'hash'
			: /^(https?:)?\/\//i.test(href) || href.startsWith('mailto:') ? 'external'
				: href.startsWith('/sources/') ? 'download'
					: 'site';
		link.attr('data-link-kind', kind);
		if (kind === 'external' || kind === 'download') {
			if (!link.attr('aria-label')) {
				link.attr('aria-label', `${link.text().replace(/\s+/g, ' ').trim()}${suffix(kind, lang)}`);
			}
			if (kind === 'download') link.attr('download', '');
		}
	});
	return $.html();
}
