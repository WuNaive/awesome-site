import path from 'node:path/posix';
import MarkdownIt from 'markdown-it';
import sanitize from 'sanitize-html';
import {load} from 'cheerio/slim';
import Slugger from 'github-slugger';
import {href, asset, esc} from './html.mjs';
import {bySource, docRoute, fileRoute, originalBytes, sourceFile} from './snapshots.mjs';

const markdown = new MarkdownIt({html: true, linkify: true, typographer: false});
const safeMarkup = {
	allowedTags: ['p','br','hr','article','div','span','section','h1','h2','h3','h4','h5','h6','ul','ol','li','dl','dt','dd','em','strong','b','i','s','del','sup','sub','small','mark','a','blockquote','pre','code','kbd','table','thead','tbody','tr','th','td','img','details','summary','figure','figcaption'],
	allowedAttributes: {a:['href','name','id','title'], img:['src','alt','title'], ol:['start'], th:['colspan','rowspan'],td:['colspan','rowspan'],code:['class'],'*':['dir','lang']},
	allowedSchemes: ['http','https','mailto'], allowProtocolRelative: true,
};
const safeDecode = text => { try {return decodeURIComponent(text);} catch {return text;} };


export function renderMarkdown(snap, file, lang, catalogRoutes) {
	const bytes = originalBytes(snap, file);
	const raw = bytes.toString('utf8');
	const html = /\.(?:md|markdown)$/i.test(file) ? sanitize(markdown.render(raw),safeMarkup) : '<pre>' + esc(raw) + '</pre>';
	const $ = load(html, {}, false);
	const headings = [], ids = new Set(), slugger = new Slugger();
	const anchorId = id => 'up-' + id;

	$('h1,h2,h3,h4,h5,h6').each((_, h) => {
		const label = $(h).text().trim();
		const id = anchorId(slugger.slug(label));
		$(h).attr('id', id);
		ids.add(id);
		if (h.name === 'h1') h.name = 'h2';
		if (label && /^h[23]$/.test(h.name)) headings.push({label, id, level: Number(h.name.slice(1))});
	});
	$('a[id],a[name]').each((_, a) => {
		const id = anchorId($(a).attr('name') || $(a).attr('id'));
		$(a).removeAttr('name').removeAttr('id');
		if (!ids.has(id)) { $(a).attr('id',id); ids.add(id); }
	});
	const localFile = (target, name, fragment) => {
		if (target.docs.includes(name)) return href(docRoute(target, name), lang) + (fragment ? '#' + anchorId(fragment.slice(1)) : '');
		if (target.files[name]) return asset(fileRoute(target, name));
		return sourceFile(target, name) + fragment;
	};
	const baseUrl = new URL(sourceFile(snap,file));
	const upstreamPath = new URL(snap.url).pathname;
	function resolveLink(raw) {
		if (raw.startsWith('#')) return '#' + anchorId(raw.slice(1));
		let url;
		try {url = new URL(raw,baseUrl);} catch {return '';}
		const catalogPath = catalogRoutes.get((url.origin + url.pathname.replace(/\/$/,'')).toLowerCase());
		if (catalogPath && !url.search && (!url.hash || url.hash.toLowerCase() === '#readme')) return href(catalogPath,lang);
		if (url.hostname !== 'github.com') return url.href;
		const [owner, repo, type, ...parts] = url.pathname.slice(1).split('/');
		const repoKey = '/' + owner + '/' + (repo || '').replace(/\.git$/i,'');
		const target = bySource.get(repoKey.toLowerCase());
		const route = target?.route;
		if (!type && route && (!url.hash || url.hash.toLowerCase() === '#readme')) return href(route, lang);
		if (target && type === 'blob' && parts[0] === target.commit) {
			return localFile(target, safeDecode(parts.slice(1).join('/')), url.hash);
		}
		if (target && /^(blob|tree)$/.test(type) && ['main','master','HEAD'].includes(parts[0])) {
			const name = safeDecode(parts.slice(1).join('/'));
			if (target.files[name]) return localFile(target, name, url.hash);
		}
		if (!type && url.hash && target) return href(target.route, lang) + '#' + anchorId(url.hash.slice(1));
		return url.href;
	}
	$('a[href]').each((_, el) => {
		const dest = resolveLink($(el).attr('href'));
		if (!dest) {$(el).removeAttr('href');return;}
		$(el).attr('href',dest);
		if (/^https?:/.test(dest)) $(el).attr('rel','noopener noreferrer');
	});
	$('img').each((_, el) => {
		const img = $(el), raw = img.attr('src') || '', alt = img.attr('alt') || '';
		const rel = safeDecode(raw.split(/[?#]/)[0]);
		let name = path.normalize(path.join(path.dirname(file), rel));
		const upstreamAsset = raw;
		const parsed = URL.canParse(upstreamAsset) ? new URL(upstreamAsset) : null;
		if (parsed && ['github.com','raw.githubusercontent.com'].includes(parsed.hostname)) {
			const parts = safeDecode(parsed.pathname).split('/').filter(Boolean);
			if (('/' + parts.slice(0,2).join('/')).toLowerCase() === upstreamPath.toLowerCase()) {
				const rest = parts.slice(2);
				if (['raw','blob'].includes(rest[0])) rest.shift();
				if (rest[0] === 'refs' && rest[1] === 'heads') rest.splice(0,2);
				name = rest.slice(1).join('/');
			}
		}
		if (snap.images.includes(name)) {
			const src = name.toLowerCase().endsWith('.svg') ? 'data:image/svg+xml;base64,' + originalBytes(snap,name).toString('base64') : asset(fileRoute(snap,name));
			img.attr({src,loading:'lazy',decoding:'async'});
			return;
		}
		const fallback = $('<span></span>').attr('class','upstream-image-label').text(alt || (lang === 'zh' ? '原图' : 'Image'));
		if (img.parents('a').length || !raw) img.replaceWith(fallback);
		else img.replaceWith($('<a></a>').attr('href',resolveLink(raw)).append(fallback));
	});
	const result = {html: $.html(), headings};
	return result;
}
