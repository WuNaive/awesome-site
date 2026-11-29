import {COPY, lang} from './context.js';
import {normalizeSearchText} from './search-core.js';
import {resetSearchIndex, resetTermShards, searchAll} from './search-data.js';

export function initField() {
	const grid = document.querySelector('[data-list-grid]');
	const cards = grid ? Array.from(grid.querySelectorAll('[data-card]')) : [];
	const input = document.querySelector('[data-section-search]');
	const clear = document.querySelector('[data-section-clear]');
	const count = document.querySelector('[data-section-count]');
	const empty = document.querySelector('[data-section-empty]');
	const stateLine = document.querySelector('[data-section-state]');

	if (!grid || !cards.length || !input) return;

	const total = cards.length;
	const byDetail = new Map(cards.map(card => [card.dataset.detail, card]));
	const normalizedText = new Map(cards.map(card => [card, normalizeSearchText(card.dataset.text)]));
	const section = cards[0].dataset.section;
	let ranked = null;
	let searchState = 'idle';
	let seq = 0;

	const params = new URLSearchParams(window.location.search);
	const initial = (params.get('q') || '').trim();
	if (initial) input.value = initial;

	const syncUrl = value => {
		const url = new URL(window.location.href);
		if (value) url.searchParams.set('q', value);
		else url.searchParams.delete('q');
		const next = `${url.pathname}${url.search}${url.hash}`;
		if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
			window.history.replaceState(null, '', next);
			window.dispatchEvent(new CustomEvent('orbis:url'));
		}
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
		if (!action) return;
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
	};

	const apply = () => {
		const q = normalizeSearchText(input.value);
		let filtered;
		if (q && ranked) {
			filtered = ranked.map(match => byDetail.get(match.detailPath)).filter(Boolean);
		} else {
			const fallbackAll = Boolean(q) && searchState === 'error';
			filtered = cards.filter(card => !q || fallbackAll || (normalizedText.get(card) || '').includes(q));
		}
		const visible = new Set(filtered);
		for (const card of cards) card.classList.toggle('is-hidden', !visible.has(card));
		if (count) {
			count.textContent = searchState === 'loading' && q ? COPY.loading : COPY.sectionShown(filtered.length, total);
		}
		if (empty) {
			const uncertain = Boolean(q) && (searchState === 'loading' || searchState === 'error');
			empty.dataset.visible = filtered.length === 0 && !uncertain ? 'true' : 'false';
		}
		if (clear) clear.dataset.visible = q ? 'true' : 'false';
		syncUrl(input.value.trim());
	};

	const runSearch = async () => {
		const value = input.value.trim();
		if (!value) {
			ranked = null;
			searchState = 'idle';
			setState('');
			apply();
			return;
		}
		const id = ++seq;
		searchState = 'loading';
		ranked = null;
		setState('');
		apply();
		try {
			const result = await searchAll(value, {section, lang});
			if (id !== seq) return;
			const seen = new Set();
			ranked = result.matches
				.filter(match => match.kind !== 'guide')
				.filter(match => {
					if (seen.has(match.detailPath)) return false;
					seen.add(match.detailPath);
					return true;
				});
			searchState = 'ready';
			setState(result.termStatus === 'error' ? COPY.termError : '', result.termStatus === 'error' ? 'term' : '');
		} catch {
			if (id !== seq) return;
			searchState = 'error';
			ranked = null;
			setState(COPY.indexError, 'index');
		}
		apply();
	};

	let debounce = 0;
	let composing = false;
	const queue = () => {
		window.clearTimeout(debounce);
		debounce = window.setTimeout(runSearch, 140);
	};

	input.addEventListener('compositionstart', () => {
		composing = true;
	});
	input.addEventListener('compositionend', () => {
		composing = false;
		queue();
	});
	input.addEventListener('input', () => {
		if (composing) {
			apply();
			return;
		}
		searchState = input.value.trim() ? 'loading' : 'idle';
		ranked = null;
		apply();
		queue();
	});
	input.addEventListener('keydown', event => {
		if (event.key === 'Escape') {
			input.value = '';
			runSearch();
		}
	});
	clear?.addEventListener('click', () => {
		input.value = '';
		runSearch();
		input.focus();
	});

	apply();
	if (initial) runSearch();
}
