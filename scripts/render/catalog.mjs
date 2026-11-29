import {snapshots, originalBytes, docRoute} from './snapshots.mjs';
import {aliasesByPath} from './editorial.mjs';
import {translationSections, translationSummary} from './translation-store.mjs';
import {createHash} from 'node:crypto';
import {loadData, SECTION_META} from '../parse.mjs';

export const data = loadData();
export const BUILD_DATE = new Date();
export const DATE_ZH = `${BUILD_DATE.getFullYear()}.${String(BUILD_DATE.getMonth() + 1).padStart(2, '0')}`;

const PALETTE = ['#9a7b4f', '#b5543c', '#6f7f8f', '#8a6f4a', '#a35d4d', '#7f8a72'];

const EN_BLURB = {
	Platforms: 'Operating systems, runtimes and clouds — start from an ecosystem and find the whole toolbox.',
	'Programming Languages': 'From JavaScript to Coq, every language has a community-maintained map of its best resources.',
	'Front-End Development': 'Frameworks, styles, build tools and browser APIs — everything behind the modern interface.',
	'Back-End Development': 'Server frameworks, runtimes and infrastructure — the other half of the stack.',
	'Computer Science': 'Algorithms, data structures and theory, mapped for working engineers.',
	'Big Data': 'Batch, streaming and data lakes for datasets that outgrow a single machine.',
	Theory: 'Papers, courses and thought experiments on the limits of computation itself.',
	Books: 'Free and paid technical reading lists, sorted by language, field and level.',
	Editors: 'Text editors, IDEs, and the plugins and configs that make them yours.',
	Gaming: 'Game development, indie studios and player culture — from engine to release.',
	'Development Environment': 'Terminals, shells, dotfiles and local toolchains, curated.',
	Entertainment: 'Film, music, podcasts and streaming — what to enjoy away from the keyboard.',
	Databases: 'Relational, document, time-series and graph databases, plus the tooling around them.',
	Media: 'Image, audio, video and creative tools for people who make things.',
	Learn: 'Courses, tutorials and self-study roadmaps that turn curiosity into skill.',
	Security: 'Offense, defense, pentesting, appsec and privacy tooling.',
	'Content Management Systems': 'Publishing platforms from static generators to full CMSes.',
	Hardware: 'Dev boards, robotics, 3D printing and DIY electronics.',
	Business: 'Startups, indie hacking, growth and management — the business side of tech.',
	Work: 'Remote work, productivity and career growth, made sustainable.',
	Networking: 'Protocols, packet capture, SDN and network automation.',
	'Decentralized Systems': 'Blockchains, P2P and open protocols rethinking trust and ownership.',
	'Health and Social Science': 'Medicine, psychology, neuroscience and computational humanities.',
	Events: 'Conferences, meetups and creative tech events around the world.',
	Testing: 'Unit, end-to-end and load testing, plus quality engineering.',
	Miscellaneous: 'The delightful leftovers: fonts, fishing, Pokémon and LaTeX.',
	Related: 'Tools for the Awesome ecosystem itself — search, discovery and updates.',
};

const largestField = Math.max(1, ...data.sections.map(section => section.count));

export const sections = data.sections.map((section, index) => ({
	...section,
	index: index + 1,
	density: Math.round(Math.sqrt(section.count / largestField) * 100),
	zh: SECTION_META[section.name]?.[0] || section.name,
	zhBlurb: SECTION_META[section.name]?.[1] || '',
	enBlurb: EN_BLURB[section.name] || '',
	color: PALETTE[index % PALETTE.length],
	allies: [],
}));

function readingData(item) {
	const url = new URL(item.url);
	const label = [url.hostname === 'github.com' ? '' : url.hostname, ...url.pathname.split('/')].filter(Boolean).join('-');
	const slug = label.toLowerCase().replace(/[^a-z0-9._-]+/g, '-') || 'list';
	const suffix = url.search || url.hash ? '-' + createHash('sha256').update(item.url).digest('hex').slice(0, 10) : '';
	const isMaster = item.url === data.source;
	const snap = snapshots.get(isMaster ? 'upstream' : slug + suffix);
	const names = new Set();
	if (snap) {
		for (const file of [snap.primary, snap.chinese].filter(Boolean)) {
			const source = originalBytes(snap, file).toString('utf8');
			for (const match of source.matchAll(/^\s*[-*+]\s+(?:\*\*)?\[([^\]\n]{1,100})\]\(/gm)) names.add(match[1]);
		}
	}
	return {
		detailPath: isMaster ? '/upstream/' : '/l/' + slug + suffix + '/',
		chinesePath: snap?.chinese ? docRoute(snap, snap.chinese) : null,
		hasSource: Boolean(snap),
		language: snap?.languages?.[snap.primary] || null,
		translations: snap ? translationSections(snap, snap.primary).map(({id, title, original}) => ({id, title, original})) : [],
		resourceTerms: [...names].join(' '),
		aliases: aliasesByPath.get(isMaster ? '/upstream/' : '/l/' + slug + suffix + '/') || [],
		translation: translationSummary(snap),
	};
}

for (const section of sections) {
	section.items = section.items.map(item => ({
		...item,
		...readingData(item),
		sectionZh: section.zh,
		sectionEn: section.name,
		color: section.color,
	}));
}

/* 合纵连横: the editorial alliance web. Each pair draws one treaty line
   between two sectors; every sector should appear at least once. */
const ALLIANCE_PAIRS = [
	['Platforms', 'Back-End Development'],
	['Platforms', 'Development Environment'],
	['Programming Languages', 'Front-End Development'],
	['Programming Languages', 'Computer Science'],
	['Front-End Development', 'Back-End Development'],
	['Front-End Development', 'Editors'],
	['Back-End Development', 'Databases'],
	['Back-End Development', 'Testing'],
	['Computer Science', 'Big Data'],
	['Computer Science', 'Theory'],
	['Big Data', 'Databases'],
	['Theory', 'Books'],
	['Theory', 'Learn'],
	['Books', 'Learn'],
	['Editors', 'Development Environment'],
	['Editors', 'Hardware'],
	['Editors', 'Miscellaneous'],
	['Development Environment', 'Testing'],
	['Gaming', 'Entertainment'],
	['Gaming', 'Media'],
	['Gaming', 'Hardware'],
	['Entertainment', 'Media'],
	['Entertainment', 'Events'],
	['Media', 'Content Management Systems'],
	['Learn', 'Business'],
	['Learn', 'Health and Social Science'],
	['Security', 'Networking'],
	['Security', 'Decentralized Systems'],
	['Content Management Systems', 'Business'],
	['Business', 'Work'],
	['Work', 'Events'],
	['Networking', 'Decentralized Systems'],
	['Health and Social Science', 'Theory'],
	['Miscellaneous', 'Related'],
];

const sectionIndex = new Map(sections.map(section => [section.name, section.index - 1]));
export const alliances = ALLIANCE_PAIRS
	.map(([from, to]) => [sectionIndex.get(from), sectionIndex.get(to)])
	.filter(([from, to]) => from !== undefined && to !== undefined);

for (const [from, to] of alliances) {
	sections[from].allies.push(to);
	sections[to].allies.push(from);
}

export const allLists = sections.flatMap(section => section.items);
export const counts = {
	lists: allLists.length,
	sections: sections.length,
	alliances: alliances.length,
};

const detailPaths = new Set(allLists.map(item => item.detailPath));
if (detailPaths.size !== allLists.length) throw new Error('Two catalog entries share a reading URL.');
for (const detailPath of aliasesByPath.keys()) {
	if (!detailPaths.has(detailPath)) throw new Error('Alias record points at a missing catalog entry: ' + detailPath);
}

const preferred = ['Node.js', 'React', 'CSS', 'Fonts', 'Markdown', 'Jupyter'];
export const FEATURED = preferred.map(name => allLists.find(item => item.name === name && item.hasSource))
	.filter(Boolean);
export const sourceCount = allLists.filter(item => item.hasSource).length;
