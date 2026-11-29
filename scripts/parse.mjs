import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));

export const SECTION_META = {
	Platforms: ['平台', '运行平台、操作系统与云服务，从一个生态出发找到整个工具箱。'],
	'Programming Languages': ['编程语言', '从 JavaScript 到 Coq，每种语言都有一份由社区维护的最佳资源清单。'],
	'Front-End Development': ['前端开发', '框架、样式、构建工具与浏览器 API，现代 Web 界面的一切。'],
	'Back-End Development': ['后端开发', '服务端框架、运行时与基础设施，支撑应用背后的那半部分。'],
	'Computer Science': ['计算机科学', '算法、数据结构与理论基础，写给工程师的 CS 地图。'],
	'Big Data': ['大数据', '批处理、流计算与数据湖，处理超出单机规模的数据。'],
	Theory: ['理论', '论文、课程与思想实验，理解计算本身的边界。'],
	Books: ['书籍', '免费与付费的技术书单，按语言、领域与难度整理。'],
	Editors: ['编辑器', '文本编辑器与 IDE，以及让它们更好用的插件和配置。'],
	Gaming: ['游戏', '游戏开发、独立游戏与玩家文化，从引擎到发行。'],
	'Development Environment': ['开发环境', '终端、Shell、Dotfiles 与本地工具链的精选集合。'],
	Entertainment: ['娱乐', '电影、音乐、播客与流媒体，写代码之外的精神食粮。'],
	Databases: ['数据库', '关系型、文档型、时序与图数据库，以及周边的运维工具。'],
	Media: ['媒体', '图像、音频、视频与创意工具，面向创作者的技术清单。'],
	Learn: ['学习', '课程、教程与自学路线，把好奇心变成可复用的技能。'],
	Security: ['安全', '攻防、渗透测试、应用安全与隐私工具。'],
	'Content Management Systems': ['内容管理系统', '建站与发布平台，从静态生成器到完整 CMS。'],
	Hardware: ['硬件', '开发板、机器人、3D 打印与 DIY 电子。'],
	Business: ['商业', '创业、独立开发、增长与团队管理，技术人的商业侧。'],
	Work: ['工作', '远程办公、效率工具与职业发展，让工作更可持续。'],
	Networking: ['网络', '协议、抓包、SDN 与网络自动化。'],
	'Decentralized Systems': ['去中心化系统', '区块链、P2P 与开放协议，重新思考信任与所有权。'],
	'Health and Social Science': ['健康与社会科学', '医疗、心理、神经科学与人文计算。'],
	Events: ['活动', '全球技术会议、聚会与创意活动日历。'],
	Testing: ['测试', '单元测试、端到端测试、性能压测与质量保障。'],
	Miscellaneous: ['杂项', '难以归类的惊喜：从字体到钓鱼，从 Pokémon 到 LaTeX。'],
	Related: ['相关资源', '围绕 Awesome 生态本身：搜索、发现与订阅工具。'],
};

export const SECTION_ORDER = Object.keys(SECTION_META);

function cleanText(input) {
	return String(input || '')
		.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
		.replace(/`([^`]+)`/g, '$1')
		.replace(/\*\*([^*]+)\*\*/g, '$1')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/\s+/g, ' ')
		.trim();
}

function slugify(name) {
	return name
		.toLowerCase()
		.replace(/&/g, 'and')
		.replace(/\+/g, 'plus')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

export function parseAwesome(md) {
	const lines = md.split('\n');
	const sections = [];
	let current = null;
	let started = false;
	let skipped = 0;

	for (const raw of lines) {
		const line = raw.replace(/\s+$/, '');
		if (!line) continue;

		const heading = /^##\s+(.+?)\s*$/.exec(line);
		if (heading) {
			const name = heading[1];
			if (name === 'Contents') {
				started = false;
				current = null;
				continue;
			}
			started = true;
			current = {
				name,
				slug: slugify(name),
				items: [],
			};
			sections.push(current);
			continue;
		}

		if (!started || !current) continue;
		if (!/^(\t+)?- /.test(line)) continue;

		const depth = (/^(\t*)/.exec(line)[1] || '').length;
		const content = line.replace(/^\t*- /, '').trim();
		if (content.startsWith('<') || content.startsWith('![')) continue;

		const link = /^\[([^\]]+)\]\(([^)\s]+)\)\s*(?:[-–—]\s*)?(.*)$/.exec(content);
		if (!link) {
			const bare = /^([^[]+?)(?:\s+[-–—]\s+(.*))?$/.exec(content);
			if (bare) {
				current.items.push({
					name: cleanText(bare[1]),
					url: null,
					desc: (bare[2] || '').trim(),
					depth,
				});
			} else {
				skipped++;
			}
			continue;
		}

		const [, name, url, desc] = link;
		current.items.push({
			name: cleanText(name),
			sourceLine: line.trim(),
			url: url.trim(),
			desc: desc.trim(),
			depth,
		});
	}

	// Resolve parents: a URL-less top-level item names a group; its children inherit the
	// group label. A linked top-level item that has children becomes their `parent`.
	for (const section of sections) {
		let group = null;
		let parent = null;
		for (const item of section.items) {
			item.section = section.name;
			item.sectionSlug = section.slug;
			const depth = item.depth;
			delete item.depth;

			if (depth === 0) {
				group = null;
				parent = null;
			}

			if (!item.url) {
				group = {name: item.name, desc: item.desc};
				continue;
			}
			if (depth > 0) {
				if (group) {
					item.group = group.name;
					item.groupDesc = group.desc || '';
				} else if (parent) {
					item.parent = parent.name;
				}
			} else {
				parent = {name: item.name};
			}
		}

		// Drop parent stubs that have no URL of their own.
		section.items = section.items.filter(item => item.url);

		// Parent linking with nested children: keep parent as-is, children stay flat with group.
		section.items = section.items.map(item => ({
			...item,
			desc: cleanText(item.desc),
			url: item.url.replace(/#readme$/, ''),
			host: (() => {
				try {
					return new URL(item.url).host.replace(/^www\./, '');
				} catch {
					return '';
				}
			})(),
		}));

		section.count = section.items.length;
	}

	const kept = sections.filter(section => section.items.length > 0);
	return {sections: kept, skipped};
}

export function loadData() {
	const manifest = JSON.parse(fs.readFileSync(path.join(root,'src/upstream/upstream/meta.json'),'utf8'));
	const md = fs.readFileSync(path.join(root,'src/upstream/upstream/files',manifest.files[manifest.primary]),'utf8');
	const {sections, skipped} = parseAwesome(md);
	const seen = new Set();
	const lists = [];
	for (const section of sections) {
		for (const item of section.items) {
			const key = item.url.toLowerCase();
			if (seen.has(key)) continue;
			seen.add(key);
			lists.push({...item, id: slugify(item.name)});
		}
	}
	return {
		generatedAt: new Date().toISOString(),
		source: 'https://github.com/sindresorhus/awesome',
		sections,
		lists,
		stats: {
			sections: sections.length,
			lists: lists.length,
			skipped,
		},
	};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const data = loadData();
	console.log(JSON.stringify(data.stats, null, 2));
	for (const section of data.sections) {
		const groups = new Set(section.items.map(i => i.group).filter(Boolean));
		console.log(
			String(section.count).padStart(4),
			section.name.padEnd(32),
			groups.size ? `groups: ${[...groups].join(', ')}` : '',
		);
	}
	const noDesc = data.lists.filter(l => !l.desc);
	console.log('\nwithout description:', noDesc.length);
	console.log(noDesc.slice(0, 20).map(l => l.name).join(' | '));
	console.log('\ngrouped sample:', data.lists.filter(l => l.group).slice(0, 8).map(l => `${l.group} > ${l.name}`).join(' | '));
	console.log('\nduplicate urls:', data.lists.length, 'unique of', data.sections.reduce((n, s) => n + s.count, 0));
}
