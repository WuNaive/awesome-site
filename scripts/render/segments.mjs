import {createHash} from 'node:crypto';
import {load} from 'cheerio/slim';

const DIRECT_SKIP = new Set(['UL', 'OL', 'BUTTON', 'SCRIPT', 'STYLE', 'PRE']);
const BLOCK_IN_PARAGRAPH = new Set(['UL', 'OL', 'PRE', 'TABLE', 'DIV', 'FIGURE', 'DETAILS', 'BLOCKQUOTE']);

export const normalizeSegmentText = value => String(value || '')
	.normalize('NFKC')
	.replace(/\s+/g, ' ')
	.trim();

export const segmentHash = text => createHash('sha1').update(normalizeSegmentText(text)).digest('hex').slice(0, 16);

const keySlug = name => normalizeSegmentText(name)
	.toLowerCase()
	.replace(/[^\p{L}\p{N}]+/gu, '-')
	.replace(/^-|-$/g, '')
	.slice(0, 56) || 'item';

const directText = (node, $) => {
	const parts = [];
	for (const child of node.children || []) {
		if (child.type === 'text') {
			parts.push(child.data || '');
			continue;
		}
		if (child.type !== 'tag') continue;
		if (DIRECT_SKIP.has(child.name)) continue;
		if (child.attribs?.class?.includes('entry-toggle') || child.attribs?.class?.includes('entry-zh') || child.attribs?.class?.includes('entry-en')) continue;
		parts.push($(child).text() || '');
	}
	return normalizeSegmentText(parts.join(' '));
};

const entryName = (node, $) => {
	const link = (node.children || []).find(child => child.type === 'tag' && child.name === 'a');
	if (link) return normalizeSegmentText($(link).text());
	const strong = (node.children || []).find(child => child.type === 'tag' && (child.name === 'strong' || child.name === 'b'));
	if (strong) return normalizeSegmentText($(strong).text());
	return '';
};

const hasBlockChild = (node, $) => (node.children || []).some(child => child.type === 'tag' && BLOCK_IN_PARAGRAPH.has(child.name));

const isContentsHeading = heading => /^(contents|目录|table of contents)$/i.test(normalizeSegmentText(heading));

export function collectSegments(html, existing) {
	const $ = existing || load(html, {}, false);
	const segments = [];
	let sectionId = 'root';
	let sectionHeading = '';
	const counters = new Map();
	const paragraphCounters = new Map();

	for (const node of $('h2, h3, h4, li, p').toArray()) {
		const tag = node.name;
		if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
			const id = $(node).attr('id');
			if (!id) continue;
			sectionId = id;
			sectionHeading = normalizeSegmentText($(node).text());
			segments.push({
				key: `h:${id}`,
				kind: 'heading',
				sectionId: id,
				sectionTitle: sectionHeading,
				name: sectionHeading,
				source: sectionHeading,
				hash: segmentHash(sectionHeading),
				element: node,
			});
			continue;
		}

		if (isContentsHeading(sectionHeading)) continue;

		if (tag === 'li') {
			if (hasBlockChild(node, $)) continue;
			const text = directText(node, $);
			const name = entryName(node, $);
			if (!name || !text || text === name) continue;
			const children = node.children || [];
			const anchorIndex = children.findIndex(child => child.type === 'tag' && child.name === 'a');
			const afterAnchor = anchorIndex === -1 ? [] : children.slice(anchorIndex + 1);
			const description = afterAnchor
				.filter(child => !(child.type === 'tag' && ['ul', 'ol', 'button'].includes(child.name)))
				.map(child => child.type === 'text' ? child.data : $(child).text())
				.join(' ')
				.replace(/\s+/g, ' ')
				.trim();
			if (!description) continue;
			const base = `e:${sectionId}:${keySlug(name)}`;
			const count = (counters.get(base) || 0) + 1;
			counters.set(base, count);
			const key = count === 1 ? base : `${base}:${count}`;
			segments.push({
				key,
				kind: 'entry',
				sectionId,
				sectionTitle: sectionHeading,
				name,
				source: text,
				hash: segmentHash(text),
				element: node,
			});
			continue;
		}

		if (tag === 'p') {
			if ($(node).closest('li, tr').length) continue;
			if (hasBlockChild(node, $)) continue;
			const text = normalizeSegmentText($(node).text());
			if (text.length < 2 || !/[\p{L}\p{N}]/u.test(text)) continue;
			const index = (paragraphCounters.get(sectionId) || 0) + 1;
			paragraphCounters.set(sectionId, index);
			segments.push({
				key: `p:${sectionId}:${index}`,
				kind: 'paragraph',
				sectionId,
				sectionTitle: sectionHeading,
				name: '',
				source: text,
				hash: segmentHash(text),
				element: node,
			});
		}
	}

	return {html, segments, total: segments.length};
}
