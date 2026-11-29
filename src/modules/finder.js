import {normalizeSearchText} from './search-core.js';

const PAGE = 20;

export function initFinder() {
	const panel = document.querySelector('[data-finder]');
	const content = document.querySelector('[data-upstream-doc]');
	if (!panel || !content) return;

	const toggles = Array.from(document.querySelectorAll('[data-finder-open]'));
	const form = panel.querySelector('[data-finder-form]');
	const input = panel.querySelector('[data-finder-input]');
	const status = panel.querySelector('[data-finder-status]');
	const list = panel.querySelector('[data-finder-results]');
	const more = panel.querySelector('[data-finder-more]');
	const closeButton = panel.querySelector('[data-finder-close]');
	const live = document.querySelector('[data-finder-live]');
	const zh = document.documentElement.lang === 'zh-CN';

	let index = null;
	let matches = [];
	let shown = PAGE;
	let query = '';
	let lastTrigger = null;
	let highlighted = null;
	let timer = 0;

	const headingInfo = node => {
		const zhTitle = node.querySelector('.section-title--zh')?.textContent?.trim();
		const enTitle = node.querySelector('.section-title--en')?.textContent?.trim();
		return {
			title: zhTitle || enTitle || node.textContent.trim(),
			original: zhTitle && enTitle ? enTitle : '',
		};
	};

	const directText = node => {
		const parts = [];
		for (const child of node.childNodes) {
			if (child.nodeType === Node.TEXT_NODE) {
				parts.push(child.textContent);
				continue;
			}
			if (child.nodeType !== Node.ELEMENT_NODE) continue;
			if (child.matches('ul, ol, button, script, style, .entry-toggle')) continue;
			parts.push(child.textContent || '');
		}
		return parts.join(' ').replace(/\s+/g, ' ').trim();
	};

	const build = () => {
		if (index) return index;
		index = [];
		let section = '';
		let order = 0;
		for (const node of content.querySelectorAll('h2, h3, h4, li, tr, p')) {
			if (/^H[2-4]$/.test(node.tagName)) {
				const info = headingInfo(node);
				section = info.title;
				index.push({
					kind: 'section',
					title: info.title,
					original: info.original,
					section,
					text: [info.title, info.original].filter(Boolean).join(' '),
					element: node,
					order: order++,
				});
				continue;
			}
			if (node.tagName === 'LI') {
				const text = directText(node);
				if (!text) continue;
				const name = node.querySelector('a')?.textContent?.trim() || text;
				index.push({
					kind: 'entry',
					title: name,
					original: '',
					section,
					text,
					element: node,
					order: order++,
				});
				continue;
			}
			if (node.tagName === 'TR') {
				const text = node.textContent.replace(/\s+/g, ' ').trim();
				if (!text) continue;
				index.push({
					kind: 'entry',
					title: node.querySelector('th, td')?.textContent.trim() || text,
					original: '',
					section,
					text,
					element: node,
					order: order++,
				});
				continue;
			}
			if (node.tagName === 'P') {
				if (node.closest('li, tr, blockquote')) continue;
				const text = node.textContent.replace(/\s+/g, ' ').trim();
				if (text.length < 2) continue;
				index.push({
					kind: 'paragraph',
					title: text.slice(0, 36),
					original: '',
					section,
					text,
					element: node,
					order: order++,
				});
			}
		}
		for (const item of index) {
			item.titleLower = normalizeSearchText(`${item.title} ${item.original}`);
			item.textLower = normalizeSearchText(item.text);
		}
		return index;
	};

	const search = value => {
		const q = normalizeSearchText(value);
		if (!q) return [];
		const found = [];
		const seen = new Set();
		for (const item of build()) {
			let score = null;
			if (item.kind === 'section') {
				if (item.titleLower === q) score = 0;
				else if (item.titleLower.startsWith(q)) score = 1;
				else if (item.titleLower.includes(q)) score = 2;
				else if (item.textLower.includes(q)) score = 3;
			} else {
				if (item.titleLower === q) score = 0.5;
				else if (item.titleLower.startsWith(q)) score = 1.5;
				else if (item.titleLower.includes(q)) score = 2.5;
				else if (item.textLower.includes(q)) score = 3.5;
			}
			if (score === null || seen.has(item.element)) continue;
			seen.add(item.element);
			found.push({...item, score});
		}
		return found.sort((a, b) => a.score - b.score || a.order - b.order);
	};

	const snippet = item => {
		const text = item.text;
		if (text.length <= 150) return text;
		const lower = item.textLower;
		const q = normalizeSearchText(query);
		const at = lower.indexOf(q);
		const start = at > 50 ? at - 50 : 0;
		return `${start > 0 ? '…' : ''}${text.slice(start, start + 150).trim()}${start + 150 < text.length ? '…' : ''}`;
	};

	const updateStatus = () => {
		if (!status) return;
		if (!query) {
			status.textContent = zh ? '输入关键词，在当前文档内查找' : 'Type to search this document';
			return;
		}
		status.textContent = matches.length
			? (zh ? `${matches.length} 条结果` : `${matches.length} results`)
			: (zh ? '本文没有匹配项' : 'No matches in this document');
	};

	const render = () => {
		shown = PAGE;
		list.replaceChildren();
		updateStatus();
		if (!matches.length) {
			more.hidden = true;
			return;
		}
		appendResults();
	};

	const appendResults = () => {
		const slice = matches.slice(0, shown);
		list.replaceChildren(...slice.map((item, i) => {
			const li = document.createElement('li');
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'reader-finder__hit';
			button.dataset.finderHit = String(i);
			const title = document.createElement('span');
			title.className = 'reader-finder__hit-title';
			title.textContent = item.title;
			const meta = document.createElement('span');
			meta.className = 'reader-finder__hit-meta';
			meta.textContent = [item.kind === 'section' ? (zh ? '章节' : 'Section') : (zh ? '条目' : 'Entry'), item.kind === 'section' ? '' : item.section]
				.filter(Boolean).join(' · ');
			const text = document.createElement('span');
			text.className = 'reader-finder__hit-text';
			text.textContent = snippet(item);
			button.append(title, meta, text);
			button.addEventListener('click', () => select(item));
			li.append(button);
			return li;
		}));
		more.hidden = matches.length <= shown;
	};

	const scrollTo = element => {
		const head = document.querySelector('[data-header]')?.offsetHeight || 0;
		const top = window.scrollY + element.getBoundingClientRect().top - head - 24;
		const root = document.documentElement;
		const previous = root.style.scrollBehavior;
		root.style.scrollBehavior = 'auto';
		window.scrollTo(0, Math.max(0, top));
		root.style.scrollBehavior = previous;
	};

	const select = item => {
		const element = item.element;
		for (let parent = element.parentElement; parent; parent = parent.parentElement) {
			if (parent instanceof HTMLDetailsElement) parent.open = true;
		}
		if (highlighted) highlighted.classList.remove('is-find-target');
		highlighted = element;
		element.classList.add('is-find-target');
		window.clearTimeout(timer);
		timer = window.setTimeout(() => element.classList.remove('is-find-target'), 2200);
		element.setAttribute('tabindex', '-1');
		element.focus({preventScroll: true});
		scrollTo(element);
		close(false);
		if (live) {
			const label = [item.title, item.section].filter(Boolean).join('，');
			live.textContent = zh ? `已定位：${label}` : `Located: ${label}`;
		}
	};

	const run = () => {
		query = input.value.trim();
		matches = search(query);
		render();
	};

	let debounce = 0;
	let composing = false;
	input.addEventListener('compositionstart', () => {
		composing = true;
	});
	input.addEventListener('compositionend', () => {
		composing = false;
		run();
	});
	input.addEventListener('input', () => {
		if (composing) return;
		window.clearTimeout(debounce);
		debounce = window.setTimeout(run, 120);
	});
	input.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			event.preventDefault();
			close(true);
		} else if (event.key === 'ArrowDown') {
			event.preventDefault();
			list.querySelector('button')?.focus();
		}
	});

	form.addEventListener('submit', event => {
		event.preventDefault();
		window.clearTimeout(debounce);
		run();
	});

	list.addEventListener('keydown', event => {
		const buttons = Array.from(list.querySelectorAll('button'));
		const current = buttons.indexOf(document.activeElement);
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			const next = event.key === 'ArrowDown' ? Math.min(buttons.length - 1, current + 1) : Math.max(0, current - 1);
			buttons[next]?.focus();
		}
	});

	more.addEventListener('click', () => {
		shown += PAGE;
		appendResults();
	});

	const open = trigger => {
		lastTrigger = trigger || document.activeElement;
		panel.hidden = false;
		for (const button of toggles) button.setAttribute('aria-expanded', 'true');
		build();
		if (!query && input.value) query = input.value.trim();
		render();
		input.focus();
		input.select();
	};

	const close = (returnFocus = true) => {
		if (panel.hidden) return;
		panel.hidden = true;
		for (const button of toggles) button.setAttribute('aria-expanded', 'false');
		if (returnFocus) {
			const target = lastTrigger instanceof HTMLElement ? lastTrigger : toggles[0];
			target?.focus({preventScroll: true});
		}
	};

	for (const toggle of toggles) {
		toggle.addEventListener('click', () => {
			if (panel.hidden) open(toggle);
			else close(true);
		});
	}
	closeButton?.addEventListener('click', () => close(true));
	panel.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			event.preventDefault();
			close(true);
		}
	});
}
