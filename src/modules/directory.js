import {COPY, lang} from './context.js';
import {normalizeSearchText} from './search-core.js';
import {resetSearchIndex, resetTermShards, searchAll} from './search-data.js';

const RETURN_KEY = 'orbis-index-return';

export function initDirectory() {
	const grid = document.querySelector('[data-list-grid]');
	const cards = grid ? Array.from(grid.querySelectorAll('[data-card]')) : [];
	const filterButtons = Array.from(document.querySelectorAll('[data-filter]'));
	const dirSearch = document.querySelector('[data-dir-search]');
	const dirClear = document.querySelector('[data-dir-clear]');
	const dirSort = document.querySelector('[data-dir-sort]');
	const dirCount = document.querySelector('[data-dir-count]');
	const empty = document.querySelector('[data-empty]');
	const reset = document.querySelector('[data-reset]');
	const loadWrap = document.querySelector('[data-load-more-wrap]');
	const loadButton = document.querySelector('[data-load-more]');
	const loadCount = document.querySelector('[data-load-more-count]');
	const stateLine = document.querySelector('[data-search-state]');
	const chipBar = document.querySelector('[data-filter-chips]');

	if (!grid || !cards.length) return;

	const byDetail = new Map(cards.map(card => [card.dataset.detail, card]));
	const normalizedText = new Map(cards.map(card => [card, normalizeSearchText(card.dataset.text)]));
	const sectionNames = new Map(filterButtons.map(button => [button.dataset.filter, button.querySelector('.filter__name')?.textContent || button.dataset.filter]));

	const params = new URLSearchParams(window.location.search);
	const validSections = new Set(filterButtons.map(button => button.dataset.filter).filter(slug => slug !== 'all'));

	const onlySource = document.querySelector('[data-only-source]');
	if (onlySource) onlySource.checked = params.get('read') === '1';
	const onlyChinese = document.querySelector('[data-only-chinese]');
	if (onlyChinese) onlyChinese.checked = params.get('language') === 'zh';
	const onlyReadable = document.querySelector('[data-only-readable]');
	if (onlyReadable) onlyReadable.checked = params.get('coverage') === 'zh';
	let query = (params.get('q') || '').trim();
	let section = params.get('section') || 'all';
	let order = params.get('sort') || 'catalog';
	const pageSize = 48;
	const extra = Math.min(40, Math.max(0, Number.parseInt(params.get('more') || '0', 10) || 0));
	let limit = pageSize * (1 + extra);
	let ordered = cards;
	let lastOrder = '';
	let ranked = null;
	let searchState = 'idle';
	let searchSeq = 0;

	if (!validSections.has(section)) section = 'all';
	if (!['catalog', 'az', 'za'].includes(order)) order = 'catalog';

	if (dirSearch) dirSearch.value = query;
	if (dirSort) dirSort.value = order;

	const urlKey = () => `${window.location.pathname}${window.location.search}`;
	const saveReturn = target => {
		try {
			sessionStorage.setItem(RETURN_KEY, JSON.stringify({
				url: urlKey(),
				scrollY: window.scrollY,
				target: target || '',
				at: Date.now(),
			}));
		} catch {
			/* storage may be unavailable */
		}
	};

	const readReturn = () => {
		try {
			const saved = JSON.parse(sessionStorage.getItem(RETURN_KEY) || 'null');
			if (!saved || saved.url !== urlKey() || Date.now() - saved.at > 30 * 60 * 1000) return null;
			return saved;
		} catch {
			return null;
		}
	};

	const sync = () => {
		const url = new URL(window.location.href);
		if (onlySource?.checked) url.searchParams.set('read','1');
		else url.searchParams.delete('read');
		if (onlyChinese?.checked) url.searchParams.set('language', 'zh');
		else url.searchParams.delete('language');
		if (onlyReadable?.checked) url.searchParams.set('coverage', 'zh');
		else url.searchParams.delete('coverage');
		if (query) url.searchParams.set('q', query);
		else url.searchParams.delete('q');
		if (section !== 'all') url.searchParams.set('section', section);
		else url.searchParams.delete('section');
		if (order !== 'catalog') url.searchParams.set('sort', order);
		else url.searchParams.delete('sort');
		if (limit > pageSize) url.searchParams.set('more', String(Math.ceil(limit / pageSize) - 1));
		else url.searchParams.delete('more');
		const next = `${url.pathname}${url.search}${url.hash}`;
		if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
			window.history.replaceState(null, '', next);
			window.dispatchEvent(new CustomEvent('orbis:url'));
		}
	};

	const reorder = () => {
		ordered = [...cards].sort((a, b) => {
			if (order === 'az') return a.dataset.name.localeCompare(b.dataset.name, 'en');
			if (order === 'za') return b.dataset.name.localeCompare(a.dataset.name, 'en');
			return Number(a.dataset.i) - Number(b.dataset.i);
		});
		const fragment = document.createDocumentFragment();
		for (const card of ordered) fragment.append(card);
		grid.append(fragment);
	};

	const passes = card => {
		if (onlySource?.checked && card.dataset.source !== 'true') return false;
		if (onlyChinese?.checked && card.dataset.chinese !== 'true') return false;
		if (onlyReadable?.checked && card.dataset.readableZh !== 'true') return false;
		if (section !== 'all' && card.dataset.section !== section) return false;
		return true;
	};

	const renderChips = () => {
		if (!chipBar) return;
		const chips = [];
		const chip = (label, onRemove) => {
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'filter-chip';
			const text = document.createElement('b');
			text.textContent = label;
			const close = document.createElement('span');
			close.setAttribute('aria-hidden', 'true');
			close.textContent = '×';
			button.append(text, close);
			button.setAttribute('aria-label', `${COPY.removeFilter(label)}`);
			button.addEventListener('click', onRemove);
			chips.push(button);
		};
		if (query) chip(`${COPY.searchChip} ${query}`, () => {
			query = '';
			if (dirSearch) dirSearch.value = '';
			limit = pageSize;
			searchState = 'idle';
			ranked = null;
			if (stateLine) stateLine.hidden = true;
			apply();
			dirSearch?.focus();
		});
		if (section !== 'all') chip(sectionNames.get(section) || section, () => {
			section = 'all';
			limit = pageSize;
			apply();
			if (query) runSearch();
		});
		if (onlySource?.checked) chip(COPY.filterSource, () => {
			onlySource.checked = false;
			limit = pageSize;
			apply();
		});
		if (onlyChinese?.checked) chip(COPY.filterChinese, () => {
			onlyChinese.checked = false;
			limit = pageSize;
			apply();
		});
		if (onlyReadable?.checked) chip(COPY.filterReadable, () => {
			onlyReadable.checked = false;
			limit = pageSize;
			apply();
		});
		if (order !== 'catalog') chip(`${COPY.sortChip} ${dirSort?.selectedOptions[0]?.textContent || order}`, () => {
			order = 'catalog';
			if (dirSort) dirSort.value = 'catalog';
			limit = pageSize;
			apply();
		});
		chipBar.replaceChildren(...chips);
	};

	const setState = (message, action) => {
		if (!stateLine) return;
		stateLine.replaceChildren();
		stateLine.hidden = !message;
		stateLine.dataset.state = searchState === 'error' ? 'error' : 'info';
		if (!message) return;
		const text = document.createElement('span');
		text.textContent = message;
		stateLine.append(text);
		if (action) {
			stateLine.append(' ');
			const button = document.createElement('button');
			button.type = 'button';
			button.textContent = COPY.retry;
			button.addEventListener('click', () => {
				if (action === 'index') resetSearchIndex();
				else resetTermShards();
				runSearch();
			});
			stateLine.append(button);
		}
	};

	const apply = () => {
		if (order !== lastOrder) {
			reorder();
			lastOrder = order;
		}

		const rankedCards = ranked ? ranked.map(match => byDetail.get(match.detailPath)).filter(Boolean) : null;
		let filtered;
		if (query && rankedCards) {
			filtered = rankedCards.filter(passes);
			if (order === 'az' || order === 'za') {
				filtered = [...filtered].sort((a, b) => order === 'az'
					? a.dataset.name.localeCompare(b.dataset.name, 'en')
					: b.dataset.name.localeCompare(a.dataset.name, 'en'));
			}
		} else {
			const q = normalizeSearchText(query);
			const fallbackAll = Boolean(query) && searchState === 'error';
			filtered = ordered.filter(card => {
				if (!passes(card)) return false;
				if (q && !fallbackAll && !(normalizedText.get(card) || '').includes(q)) return false;
				return true;
			});
		}

		const visible = new Set(filtered.slice(0, limit));

		for (const card of cards) {
			card.classList.toggle('is-hidden', !visible.has(card));
		}

		if (dirCount) {
			dirCount.textContent = searchState === 'loading' && query
				? COPY.loading
				: COPY.shown(Math.min(filtered.length, limit), filtered.length);
		}
		if (empty) {
			const uncertain = Boolean(query) && (searchState === 'loading' || searchState === 'error');
			empty.hidden = filtered.length !== 0 || uncertain;
		}
		if (loadWrap) loadWrap.hidden = filtered.length <= limit;
		if (loadCount) loadCount.textContent = filtered.length > limit ? `· ${COPY.remaining(filtered.length - limit)}` : '';

		for (const button of filterButtons) {
			button.setAttribute('aria-pressed', button.dataset.filter === section ? 'true' : 'false');
		}

		if (dirClear) dirClear.dataset.visible = query ? 'true' : 'false';
		renderChips();
		sync();
	};

	const runSearch = async () => {
		if (!query) {
			ranked = null;
			searchState = 'idle';
			setState('');
			apply();
			return;
		}
		const id = ++searchSeq;
		searchState = 'loading';
		ranked = null;
		setState('');
		apply();
		try {
			const result = await searchAll(query, {section, lang});
			if (id !== searchSeq) return;
			const seen = new Set();
			ranked = result.matches
				.filter(match => match.kind !== 'guide')
				.filter(match => {
					if (seen.has(match.detailPath)) return false;
					seen.add(match.detailPath);
					return true;
				});
			searchState = 'ready';
			if (result.termStatus === 'error') {
				setState(COPY.termError, 'term');
			} else {
				setState('');
			}
		} catch {
			if (id !== searchSeq) return;
			searchState = 'error';
			ranked = null;
			setState(COPY.indexError, 'index');
		}
		apply();
	};

	for (const filter of [onlySource, onlyChinese, onlyReadable]) {
		filter?.addEventListener('change', () => { limit = pageSize; apply(); });
	}

	const resetFilters = () => {
		if (onlySource) onlySource.checked = false;
		if (onlyChinese) onlyChinese.checked = false;
		if (onlyReadable) onlyReadable.checked = false;
		query = '';
		section = 'all';
		order = 'catalog';
		limit = pageSize;
		searchState = 'idle';
		ranked = null;
		if (dirSearch) dirSearch.value = '';
		if (dirSort) dirSort.value = 'catalog';
		setState('');
		apply();
	};

	let debounce = 0;
	let composing = false;
	const queueSearch = () => {
		window.clearTimeout(debounce);
		debounce = window.setTimeout(runSearch, 140);
	};

	dirSearch?.addEventListener('compositionstart', () => {
		composing = true;
	});
	dirSearch?.addEventListener('compositionend', () => {
		composing = false;
		query = dirSearch.value.trim();
		limit = pageSize;
		queueSearch();
	});
	dirSearch?.addEventListener('input', () => {
		query = dirSearch.value.trim();
		limit = pageSize;
		if (dirClear) dirClear.dataset.visible = query ? 'true' : 'false';
		if (composing) return;
		if (!query) {
			window.clearTimeout(debounce);
			runSearch();
			return;
		}
		searchState = 'loading';
		apply();
		queueSearch();
	});

	dirSearch?.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			dirSearch.value = '';
			query = '';
			limit = pageSize;
			runSearch();
		}
	});

	dirClear?.addEventListener('click', () => {
		if (dirSearch) dirSearch.value = '';
		query = '';
		limit = pageSize;
		runSearch();
		dirSearch?.focus();
	});

	for (const button of filterButtons) {
		button.addEventListener('click', () => {
			section = button.dataset.filter;
			limit = pageSize;
			apply();
			if (query) runSearch();
		});
	}

	dirSort?.addEventListener('change', () => {
		order = dirSort.value;
		limit = pageSize;
		apply();
	});

	loadButton?.addEventListener('click', () => {
		limit += pageSize;
		apply();
	});

	reset?.addEventListener('click', resetFilters);

	let returnTarget = '';
	grid.addEventListener('click', event => {
		const link = event.target.closest('.record__link');
		if (!link) return;
		const card = link.closest('[data-card]');
		returnTarget = card?.dataset.href || link.getAttribute('href') || '';
		saveReturn(returnTarget);
	});
	window.addEventListener('pagehide', event => {
		if (!event.persisted) saveReturn(returnTarget);
	});
	window.addEventListener('pageshow', event => {
		if (!event.persisted) return;
		try {
			sessionStorage.removeItem(RETURN_KEY);
		} catch {
			/* storage may be unavailable */
		}
	});

	apply();
	if (query) runSearch();

	const saved = readReturn();
	if (saved) {
		try {
			sessionStorage.removeItem(RETURN_KEY);
		} catch {
			/* storage may be unavailable */
		}
		const target = saved.target
			? cards.find(card => card.dataset.href === saved.target
				|| card.querySelector('.record__link')?.getAttribute('href') === saved.target)
			: null;
		const restore = () => {
			const root = document.documentElement;
			const previous = root.style.scrollBehavior;
			root.style.scrollBehavior = 'auto';
			if (Number.isFinite(saved.scrollY)) window.scrollTo(0, saved.scrollY);
			if (target) {
				const rect = target.getBoundingClientRect();
				if (rect.bottom < 8 || rect.top > window.innerHeight - 8) {
					const top = Math.max(0, window.scrollY + rect.top - (window.innerHeight - rect.height) / 2);
					window.scrollTo(0, top);
				}
			}
			root.style.scrollBehavior = previous;
		};
		requestAnimationFrame(() => {
			restore();
			requestAnimationFrame(restore);
		});
		window.addEventListener('load', restore, {once: true});
		window.setTimeout(restore, 250);
	}
}
