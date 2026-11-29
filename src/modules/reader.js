const SIZE_KEY = 'orbis-reader-size';
const SIZES = ['standard', 'large', 'xlarge'];

const scrollByInstant = delta => {
	const root = document.documentElement;
	const previous = root.style.scrollBehavior;
	root.style.scrollBehavior = 'auto';
	window.scrollBy(0, delta);
	root.style.scrollBehavior = previous;
};

const scrollToElement = target => {
	const head = document.querySelector('[data-header]')?.offsetHeight || 0;
	const top = window.scrollY + target.getBoundingClientRect().top - head - 24;
	const root = document.documentElement;
	const previous = root.style.scrollBehavior;
	root.style.scrollBehavior = 'auto';
	window.scrollTo(0, Math.max(0, top));
	root.style.scrollBehavior = previous;
};

function initTextSize(root) {
	const buttons = Array.from(document.querySelectorAll('[data-reader-size-set]'));
	if (!buttons.length) return;
	const status = document.querySelector('[data-reader-size-status]');
	const reading = document.querySelector('.upstream-doc');
	const zh = document.documentElement.lang === 'zh-CN';
	const names = {standard: zh ? '标准' : 'Standard', large: zh ? '大' : 'Large', xlarge: zh ? '特大' : 'Largest'};

	let current = root.dataset.readerSize;
	if (!SIZES.includes(current)) {
		try {
			current = localStorage.getItem(SIZE_KEY);
		} catch {
			current = null;
		}
	}
	if (!SIZES.includes(current)) current = 'standard';
	root.dataset.readerSize = current;

	const paint = () => {
		for (const button of buttons) {
			button.setAttribute('aria-pressed', String(button.dataset.readerSizeSet === current));
		}
	};
	paint();

	const pickAnchor = () => {
		if (!reading) return null;
		const y = (document.querySelector('[data-header]')?.offsetHeight || 0) + 8;
		const blocks = reading.querySelectorAll('h2, h3, h4, p, li, pre, table, blockquote');
		for (const block of blocks) {
			if (block.getBoundingClientRect().bottom > y) return block;
		}
		return null;
	};

	for (const button of buttons) {
		button.addEventListener('click', () => {
			const size = button.dataset.readerSizeSet;
			if (!SIZES.includes(size) || size === current) return;
			const anchor = pickAnchor();
			const before = anchor?.getBoundingClientRect().top;
			current = size;
			root.dataset.readerSize = size;
			paint();
			if (anchor) scrollByInstant(anchor.getBoundingClientRect().top - before);
			try {
				localStorage.setItem(SIZE_KEY, size);
			} catch {
				/* storage may be unavailable */
			}
			if (status) status.textContent = zh ? `正文字号已切换为${names[size]}` : `Text size set to ${names[size]}`;
		});
	}
}

function initDocumentModes() {
	const options = document.querySelector('[data-document-language]');
	const body = document.querySelector('[data-upstream-doc]');
	if (!options || !body) return;
	const mode = new URLSearchParams(window.location.search).get('read');
	if (['zh', 'both', 'original'].includes(mode)) {
		body.dataset.documentMode = mode;
		const input = options.querySelector(`[value="${mode}"]`);
		if (input) input.checked = true;
	}
	options.addEventListener('change', event => {
		body.dataset.documentMode = event.target.value;
		const url = new URL(window.location.href);
		url.searchParams.set('read', event.target.value);
		window.history.replaceState(null, '', url);
	});
}

function initEntryToggles() {
	const body = document.querySelector('[data-upstream-doc]');
	if (!body) return;
	body.addEventListener('click', event => {
		const button = event.target.closest('[data-entry-toggle]');
		if (!button) return;
		const entry = button.closest('[data-translated-entry]');
		if (!entry) return;
		const open = entry.dataset.originalOpen !== 'true';
		entry.dataset.originalOpen = open ? 'true' : 'false';
		button.setAttribute('aria-expanded', String(open));
		const label = button.querySelector('[data-toggle-label]');
		if (label) label.textContent = open ? button.dataset.closeLabel : button.dataset.openLabel;
	});
}

function initToc() {
	const dock = document.querySelector('[data-reader-dock]');
	const links = Array.from(document.querySelectorAll('[data-toc-link]'));
	if (!links.length) return;
	const seenHeadings = new Set();
	const headings = links
		.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))))
		.filter(heading => {
			if (!heading || seenHeadings.has(heading.id)) return false;
			seenHeadings.add(heading.id);
			return true;
		});
	if (!headings.length) return;
	const current = dock?.querySelector('[data-toc-current]');
	let active = '';
	let queued = false;

	const paint = () => {
		queued = false;
		const head = document.querySelector('[data-header]')?.offsetHeight || 0;
		const y = head + 8;
		const lookahead = head + Math.min(280, window.innerHeight * .3);
		let id = headings[0].id;
		for (const heading of headings) {
			const top = heading.getBoundingClientRect().top;
			if (top <= y) id = heading.id;
			else {
				if (top < lookahead) id = heading.id;
				break;
			}
		}
		if (id === active) return;
		active = id;
		let label = '';
		for (const link of links) {
			const on = decodeURIComponent(link.hash) === `#${id}`;
			if (on) link.setAttribute('aria-current', 'location');
			else link.removeAttribute('aria-current');
			if (on && !label) label = link.dataset.label || '';
		}
		if (current && label) current.textContent = label;
	};

	const schedule = () => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(paint);
		window.setTimeout(() => {
			if (queued) paint();
		}, 120);
	};

	window.addEventListener('scroll', schedule, {passive: true});
	window.addEventListener('resize', schedule, {passive: true});
	paint();

	if (!dock) return;
	const summary = dock.querySelector('summary');

	dock.addEventListener('click', event => {
		const link = event.target.closest('a[data-toc-link]');
		if (!link) return;
		event.preventDefault();
		dock.open = false;
		const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
		if (!target) return;
		window.history.pushState(null, '', link.hash);
		target.setAttribute('tabindex', '-1');
		target.focus({preventScroll: true});
		scrollToElement(target);
	});

	dock.addEventListener('keydown', event => {
		if (event.key !== 'Escape' || !dock.open) return;
		event.preventDefault();
		dock.open = false;
		summary?.focus();
	});

	dock.addEventListener('toggle', () => {
		if (!dock.open) return;
		const link = dock.querySelector('a[aria-current="location"]') || dock.querySelector('a[data-toc-link]');
		if (!link) return;
		link.focus({preventScroll: true});
		const panel = dock.querySelector('.reader-dock__panel');
		if (panel) {
			const rect = link.getBoundingClientRect();
			const bounds = panel.getBoundingClientRect();
			panel.scrollTop += rect.top - bounds.top - (panel.clientHeight - rect.height) / 2;
		}
	});
}

function initSourceRecord() {
	const details = document.getElementById('source-record');
	if (window.location.hash === '#source-record' && details instanceof HTMLDetailsElement) details.open = true;
	for (const link of document.querySelectorAll('[data-source-open]')) {
		link.addEventListener('click', event => {
			const href = link.getAttribute('href') || '';
			const target = href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
			if (!(target instanceof HTMLDetailsElement)) return;
			event.preventDefault();
			target.open = true;
			window.history.replaceState(null, '', href);
			target.querySelector('summary')?.focus({preventScroll: true});
			scrollToElement(target);
		});
	}
}

function settleHash() {
	if (!window.location.hash || window.location.hash === '#source-record') return;
	const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
	if (!target || !target.closest('.reader')) return;
	const top = target.getBoundingClientRect().top;
	const head = document.querySelector('[data-header]')?.offsetHeight || 0;
	const expected = head + 24;
	if (Math.abs(top - expected) > 10 && top > -window.innerHeight && top < window.innerHeight * 1.5) {
		scrollToElement(target);
	}
}

function initCopyLink() {
	const buttons = Array.from(document.querySelectorAll('[data-copy-current]'));
	if (!buttons.length) return;
	const status = document.querySelector('[data-copy-status]');
	const zh = document.documentElement.lang === 'zh-CN';
	const announce = message => {
		if (status) status.textContent = message;
	};
	const showFallback = button => {
		let box = button.parentElement.querySelector('.reader-share__fallback');
		if (!box) {
			box = document.createElement('div');
			box.className = 'reader-share__fallback';
			const input = document.createElement('input');
			input.type = 'text';
			input.readOnly = true;
			input.setAttribute('aria-label', zh ? '本节链接' : 'Section link');
			input.value = window.location.href;
			const close = document.createElement('button');
			close.type = 'button';
			close.textContent = zh ? '收起' : 'Close';
			close.addEventListener('click', () => box.remove());
			box.append(input, close);
			button.parentElement.append(box);
		}
		const input = box.querySelector('input');
		input.value = window.location.href;
		input.focus();
		input.select();
		announce(zh ? '复制失败，已选中链接，请手动复制。' : 'Copy failed; the link is selected for manual copy.');
	};
	for (const button of buttons) {
		button.addEventListener('click', async () => {
			try {
				await navigator.clipboard.writeText(window.location.href);
				announce(zh ? '已复制本节链接。' : 'Section link copied.');
			} catch {
				showFallback(button);
			}
		});
	}
}

export function initReader() {
	const root = document.documentElement;
	initTextSize(root);
	initDocumentModes();
	initEntryToggles();
	initToc();
	initSourceRecord();
	initCopyLink();
	let userMoved = false;
	for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
		window.addEventListener(type, () => {
			userMoved = true;
		}, {once: true, passive: true});
	}
	const settle = () => {
		if (userMoved) return;
		settleHash();
	};
	window.addEventListener('load', () => {
		settle();
		window.setTimeout(settle, 350);
		window.setTimeout(settle, 1000);
		window.setTimeout(settle, 2000);
		for (const image of document.querySelectorAll('.upstream-doc img')) {
			if (!image.complete) image.addEventListener('load', settle, {once: true});
		}
	}, {once: true});
	if (document.readyState === 'complete') settle();
}
