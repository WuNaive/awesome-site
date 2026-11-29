import {COPY, allPath, lang} from './context.js';
import {readingHref} from './catalog.js';
import {displayName, languageLabel, reasonLabel} from './search-core.js';
import {resetSearchIndex, resetTermShards, searchAll} from './search-data.js';

const QUERY_KEY = 'orbis-home-search';

export function initHomeSearch() {
	const searchForm = document.querySelector('[data-search-form]');
	const searchInput = document.querySelector('[data-search-input]');
	const suggestBox = document.querySelector('[data-suggest]');
	const suggestList = document.querySelector('[data-suggest-list]');
	const suggestCount = document.querySelector('[data-suggest-count]');
	const suggestAll = document.querySelector('[data-suggest-all]');

	if (!searchInput || !suggestBox || !suggestList) return;

	let results = [];
	let renderedQuery = '';
	let active = -1;
	let composing = false;
	let composedAt = 0;
	let seq = 0;

	const remember = value => {
		try {
			if (value) sessionStorage.setItem(QUERY_KEY, value);
			else sessionStorage.removeItem(QUERY_KEY);
		} catch {
			/* storage may be unavailable */
		}
	};

	const navigation = performance.getEntriesByType?.('navigation')?.[0];
	if (!searchInput.value && navigation?.type === 'back_forward') {
		try {
			searchInput.value = sessionStorage.getItem(QUERY_KEY) || '';
		} catch {
			/* storage may be unavailable */
		}
	}

	const closeSuggest = () => {
		suggestBox.hidden = true;
		searchInput.setAttribute('aria-expanded', 'false');
		searchInput.removeAttribute('aria-activedescendant');
		active = -1;
	};

	const openSuggest = () => {
		suggestBox.hidden = false;
		searchInput.setAttribute('aria-expanded', 'true');
	};

	const setActive = index => {
		const options = Array.from(suggestList.querySelectorAll('.suggest__item'));
		if (!options.length) return;
		active = (index + options.length) % options.length;
		options.forEach((option, i) => {
			const on = i === active;
			option.classList.toggle('is-active', on);
			option.setAttribute('aria-selected', on ? 'true' : 'false');
		});
		const current = options[active];
		searchInput.setAttribute('aria-activedescendant', current.id);
		current.scrollIntoView({block: 'nearest'});
	};

	const status = message => {
		if (!suggestCount) return;
		suggestCount.replaceChildren();
		if (!message) return;
		const text = document.createElement('span');
		text.textContent = message;
		suggestCount.append(text);
	};

	const showError = (message, retry, kind) => {
		const box = document.createElement('div');
		box.className = 'suggest__error';
		const text = document.createElement('p');
		text.textContent = message;
		const button = document.createElement('button');
		button.type = 'button';
		button.textContent = COPY.retry;
		button.addEventListener('click', () => {
			if (kind === 'index') resetSearchIndex();
			else resetTermShards();
			renderSuggestions(searchInput.value);
		});
		box.append(text, button);
		suggestList.replaceChildren(box);
		openSuggest();
	};

	const optionFor = (item, index) => {
		const option = document.createElement('a');
		option.className = 'suggest__item';
		option.id = `suggest-${index}`;
		option.href = readingHref(item);
		option.tabIndex = -1;
		option.setAttribute('role', 'option');
		option.setAttribute('aria-selected', 'false');

		const name = document.createElement('span');
		name.className = 'suggest__name';
		name.textContent = displayName(item, lang);
		if (item.anchor) {
			const anchor = document.createElement('small');
			anchor.className = 'suggest__anchor';
			anchor.textContent = ` / ${item.label}`;
			name.append(anchor);
		}

		const reason = document.createElement('span');
		reason.className = 'suggest__reason';
		reason.textContent = reasonLabel(item.reason, lang);

		const section = document.createElement('span');
		section.className = 'suggest__section';
		section.textContent = lang === 'zh' ? item.zh : item.en;

		const language = document.createElement('span');
		language.className = 'suggest__lang';
		language.textContent = languageLabel(item, lang);

		const tags = document.createElement('span');
		tags.className = 'suggest__tags';
		tags.append(reason, section, language);

		option.append(name, tags);
		option.addEventListener('mouseenter', () => setActive(index));
		option.addEventListener('click', closeSuggest);
		return option;
	};

	const renderSuggestions = async query => {
		const q = query.trim();
		renderedQuery = q;
		if (!q) {
			status('');
			closeSuggest();
			return;
		}

		const id = ++seq;
		openSuggest();
		status(COPY.loading);
		suggestList.replaceChildren();
		if (suggestAll) suggestAll.href = `${allPath}?q=${encodeURIComponent(q)}`;

		try {
			const result = await searchAll(q, {lang});
			if (id !== seq) return;
			results = result.matches.slice(0, 6);
			active = -1;
			const nodes = results.map(optionFor);
			if (result.termStatus === 'error') {
				const notice = document.createElement('p');
				notice.className = 'suggest__notice';
				const text = document.createElement('span');
				text.textContent = COPY.termError;
				const retry = document.createElement('button');
				retry.type = 'button';
				retry.textContent = COPY.retry;
				retry.addEventListener('click', () => {
					resetTermShards();
					renderSuggestions(searchInput.value);
				});
				notice.append(text, ' ', retry);
				nodes.push(notice);
			}
			suggestList.replaceChildren(...nodes);
			if (!results.length) {
				const empty = document.createElement('p');
				empty.className = 'suggest__empty';
				empty.textContent = lang === 'zh'
					? '没有找到匹配的清单，换个关键词试试。'
					: 'No list matches that. Try another keyword.';
				suggestList.append(empty);
			}
			status(COPY.suggestCount(result.total));
			openSuggest();
		} catch {
			if (id !== seq) return;
			results = [];
			status('');
			showError(COPY.indexError, true, 'index');
		}
	};

	let debounce = 0;
	const queueRender = () => {
		window.clearTimeout(debounce);
		debounce = window.setTimeout(() => renderSuggestions(searchInput.value), 60);
	};

	searchInput.addEventListener('focus', () => {
		if (searchInput.value.trim()) renderSuggestions(searchInput.value);
	});

	searchInput.addEventListener('compositionstart', () => {
		composing = true;
	});

	searchInput.addEventListener('compositionend', () => {
		composing = false;
		composedAt = performance.now();
		if (document.activeElement === searchInput) renderSuggestions(searchInput.value);
	});

	searchInput.addEventListener('input', () => {
		remember(searchInput.value.trim());
		if (composing) return;
		queueRender();
	});

	searchInput.addEventListener('keydown', event => {
		if (event.isComposing || composing || performance.now() - composedAt < 120 || suggestBox.hidden) return;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			setActive(active + 1);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			setActive(active < 0 ? results.length - 1 : active - 1);
		} else if (event.key === 'Enter' && active >= 0) {
			event.preventDefault();
			const item = results[active];
			if (item) {
				closeSuggest();
				window.location.assign(readingHref(item));
			}
		} else if (event.key === 'Escape') {
			closeSuggest();
		}
	});

	searchForm?.addEventListener('submit', event => {
		if (composing || performance.now() - composedAt < 120) {
			event.preventDefault();
			return;
		}
		const match = results[0];
		if (match?.anchor && searchInput.value.trim().toLowerCase() === renderedQuery) {
			event.preventDefault();
			window.location.assign(readingHref(match));
		}
		closeSuggest();
	});

	document.addEventListener('click', event => {
		if (!suggestBox.hidden && event.target instanceof Element && !event.target.closest('.search')) closeSuggest();
	});
}
