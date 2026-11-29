import {load} from 'cheerio/slim';
import {collectSegments} from './segments.mjs';

const ACTIVE = new Set(['in_review', 'published']);
const BLOCK = 'ul, ol, pre, table, div, figure, details, blockquote';

const escapeText = value => String(value)
	.replace(/&/g, '&amp;')
	.replace(/</g, '&lt;')
	.replace(/>/g, '&gt;')
	.replace(/"/g, '&quot;');

const appendInline = ($, parent, text) => {
	for (const part of String(text).split(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/g)) {
		if (!part) continue;
		if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
			parent.append($('<code></code>').text(part.slice(1, -1)));
			continue;
		}
		const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
		if (link && /^(https?:\/\/|mailto:|#|\/)/.test(link[2])) {
			parent.append($('<a></a>').attr({href: link[2], rel: 'noopener noreferrer'}).text(link[1]));
			continue;
		}
		parent.append(escapeText(part));
	}
};

const isBlocked = (node, $) => (node.children || []).some(child => {
	if (child.type !== 'tag') return false;
	if (child.name === 'img') return true;
	return BLOCK.split(', ').includes(child.name) || $(child).is(BLOCK);
});

function applyHeading($, segment, text) {
	const heading = $(segment.element);
	if (heading.find('.section-title--zh').length) return false;
	const anchors = heading.find('a');
	if (anchors.length === 1) {
		const anchor = anchors.first();
		const headingText = heading.text().replace(/\s+/g, ' ').trim();
		const anchorText = anchor.text().replace(/\s+/g, ' ').trim();
		if (headingText === anchorText) {
			const en = $('<span></span>').attr({class: 'section-title section-title--en', 'data-original': '', lang: 'en'});
			en.append(anchor.contents());
			const zh = $('<span></span>').attr({class: 'section-title section-title--zh', 'data-translated': '', lang: 'zh-CN'});
			appendInline($, zh, text);
			anchor.append(zh, en);
			return true;
		}
	}
	const en = $('<span></span>').attr({class: 'section-title section-title--en', 'data-original': '', lang: 'en'});
	en.append(heading.contents());
	const zh = $('<span></span>').attr({class: 'section-title section-title--zh', 'data-translated': '', lang: 'zh-CN'});
	appendInline($, zh, text);
	heading.append(zh, en);
	return true;
}

function applyEntry($, segment, text, state, lang) {
	const entry = $(segment.element);
	if (entry.hasClass('entry--translated') || entry.find('.entry-zh').length) return false;
	const anchor = entry.children('a').first();
	if (!anchor.length) return false;
	const description = [];
	let seenAnchor = false;
	for (const child of entry[0].children || []) {
		if (child === anchor[0]) {
			seenAnchor = true;
			continue;
		}
		if (!seenAnchor) continue;
		if (child.type === 'tag' && ['ul', 'ol', 'button'].includes(child.name)) continue;
		description.push(child);
	}
	if (!description.some(child => child.type === 'text' ? child.data.trim() : true)) return false;
	if (description.some(child => child.type === 'tag' && $(child).is(BLOCK))) return false;

	const id = `entry-original-${++state.counter}`;
	const zh = $('<span></span>').attr({class: 'entry-zh', 'data-translated': '', lang: 'zh-CN'});
	appendInline($, zh, text);
	const en = $('<span></span>').attr({class: 'entry-en', 'data-original': '', id, lang: 'en'});
	for (const child of description) en.append($(child));

	const zhLabel = lang === 'zh' ? '查看原文' : 'View original';
	const enLabel = lang === 'zh' ? '收起原文' : 'Hide original';
	const button = $('<button></button>').attr({
		type: 'button',
		class: 'entry-toggle',
		'data-entry-toggle': '',
		'data-open-label': zhLabel,
		'data-close-label': enLabel,
		'aria-expanded': 'false',
		'aria-controls': id,
	});
	button.append($('<span></span>').attr('data-toggle-label', '').text(zhLabel));
	anchor.after(zh);
	zh.after(en);
	en.after(button);
	entry.addClass('entry--translated').attr({'data-translated-entry': 'true', 'data-original-open': 'false'});
	return true;
}

function applyParagraph($, segment, text, state, lang) {
	const paragraph = $(segment.element);
	if (paragraph.hasClass('para--translated') || paragraph.find('.entry-zh').length) return false;
	const anchors = paragraph.find('a');
	if (anchors.length === 1) {
		const anchor = anchors.first();
		if (paragraph.text().replace(/\s+/g, ' ').trim() === anchor.text().replace(/\s+/g, ' ').trim()) {
			if (anchor.find('.section-title--zh').length) return false;
			const en = $('<span></span>').attr({class: 'section-title section-title--en', 'data-original': '', lang: 'en'});
			en.append(anchor.contents());
			const zh = $('<span></span>').attr({class: 'section-title section-title--zh', 'data-translated': '', lang: 'zh-CN'});
			appendInline($, zh, text);
			anchor.append(zh, en);
			paragraph.addClass('para--link-translated');
			return true;
		}
	}
	if (isBlocked(paragraph[0], $)) return false;
	if (!paragraph.contents().length) return false;

	const id = `para-original-${++state.counter}`;
	const zh = $('<span></span>').attr({class: 'entry-zh', 'data-translated': '', lang: 'zh-CN'});
	appendInline($, zh, text);
	const en = $('<span></span>').attr({class: 'entry-en', 'data-original': '', id, lang: 'en'});
	en.append(paragraph.contents());

	const zhLabel = lang === 'zh' ? '查看原文' : 'View original';
	const enLabel = lang === 'zh' ? '收起原文' : 'Hide original';
	const button = $('<button></button>').attr({
		type: 'button',
		class: 'entry-toggle',
		'data-entry-toggle': '',
		'data-open-label': zhLabel,
		'data-close-label': enLabel,
		'aria-expanded': 'false',
		'aria-controls': id,
	});
	button.append($('<span></span>').attr('data-toggle-label', '').text(zhLabel));
	paragraph.append(zh, en, button);
	paragraph.addClass('para--translated').attr({'data-translated-entry': 'true', 'data-original-open': 'false'});
	return true;
}

const translateSectionLinks = ($, record) => {
	const headings = new Map();
	for (const [key, segment] of Object.entries(record.segments)) {
		if (segment.kind === 'heading' && key.startsWith('h:')) {
			headings.set(key.slice(2), {zh: segment.zh, original: segment.original || ''});
		}
	}
	$('a[href^="#"]').each((_, element) => {
		const link = $(element);
		const id = decodeURIComponent((link.attr('href') || '').slice(1));
		const heading = headings.get(id);
		if (!heading || link.find('.section-title--zh').length) return;
		if (link.closest('.section-title--en, .entry-en').length) return;
		const text = link.text().replace(/\s+/g, ' ').trim();
		if (!text || text !== heading.original.replace(/\s+/g, ' ').trim()) return;
		const en = $('<span></span>').attr({class: 'section-title section-title--en', 'data-original': '', lang: 'en'});
		en.append(link.contents());
		const zh = $('<span></span>').attr({class: 'section-title section-title--zh', 'data-translated': '', lang: 'zh-CN'});
		appendInline($, zh, heading.zh);
		link.append(zh, en);
	});
};

/**
 * Apply a versioned translation record to a freshly rendered document.
 * Segments whose source hash no longer matches are left in the original language.
 */
export function applyTranslations(html, record, lang = 'zh') {
	if (!record || !ACTIVE.has(record.effectiveStatus)) {
		return {html, applied: 0, total: 0, coverage: 0, status: record?.effectiveStatus || 'none', stale: record?.stale || false};
	}
	const $ = load(html, {}, false);
	const {segments, total} = collectSegments(html, $);
	const byKey = new Map(segments.map(segment => [segment.key, segment]));
	const state = {counter: 0};
	let applied = 0;
	const skipped = [];
	for (const [key, translation] of Object.entries(record.segments)) {
		const segment = byKey.get(key);
		if (!segment || segment.hash !== translation.hash) {
			skipped.push(key);
			continue;
		}
		let done = false;
		if (translation.kind === 'heading') done = applyHeading($, segment, translation.zh);
		else if (translation.kind === 'entry') done = applyEntry($, segment, translation.zh, state, lang);
		else if (translation.kind === 'paragraph') done = applyParagraph($, segment, translation.zh, state, lang);
		if (done) applied += 1;
		else skipped.push(key);
	}
	translateSectionLinks($, record);
	return {
		html: $.html(),
		applied,
		total,
		coverage: total ? applied / total : 0,
		status: record.effectiveStatus,
		stale: record.stale,
		skipped,
	};
}
