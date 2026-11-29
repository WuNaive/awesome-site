import {COPY, allPath, lang} from './context.js';
import {readingHref} from './catalog.js';
import {displayName, languageLabel, reasonLabel} from './search-core.js';
import {resetSearchIndex, resetTermShards, searchAll, loadSearchIndex} from './search-data.js';

export function initCommandPalette() {
	const command = document.querySelector('[data-command]');
	const triggers = Array.from(document.querySelectorAll('[data-command-trigger]'));
	const commandInput = document.querySelector('[data-command-query]');
	const options = document.querySelector('[data-command-results]');
	const status = document.querySelector('[data-command-status]');
	const allResults = document.querySelector('[data-command-all]');
	const localized = lang === 'zh';
	const hasDialog = typeof command?.showModal === 'function'
		&& commandInput && options && status && allResults;

	if (hasDialog) {
		let ready = false;
		let matches = [];
		let selected = -1;
		let composing = false;
		let composedAt = 0;
		let seq = 0;

		const choose = (index, scroll = true) => {
			if (!matches.length) return;
			selected = (index + matches.length) % matches.length;
			Array.from(options.children).forEach((option, i) => {
				option.setAttribute('aria-selected', String(i === selected));
			});
			const option = options.children[selected];
			commandInput.setAttribute('aria-activedescendant', option.id);
			if (scroll) option.scrollIntoView({block: 'nearest'});
		};

		const optionFor = (item, index) => {
			const link = document.createElement('a');
			link.className = 'command__option';
			link.id = `command-option-${index}`;
			link.href = readingHref(item);
			link.tabIndex = -1;
			link.setAttribute('role', 'option');
			link.setAttribute('aria-selected', 'false');
			const name = document.createElement('span');
			const field = document.createElement('small');
			const path = document.createElement('small');
			const reason = document.createElement('small');
			name.textContent = displayName(item, lang) + (item.anchor ? ` / ${item.label}` : '');
			field.textContent = localized ? item.zh : item.en;
			path.className = 'command__path';
			path.textContent = languageLabel(item, lang);
			reason.className = 'command__reason';
			reason.textContent = reasonLabel(item.reason, lang);
			link.append(name, field, path, reason);
			link.addEventListener('pointerenter', () => choose(index, false));
			link.addEventListener('click', () => command.close());
			return link;
		};

		const showError = message => {
			const box = document.createElement('div');
			box.className = 'command__error';
			const text = document.createElement('p');
			text.textContent = message;
			const retry = document.createElement('button');
			retry.type = 'button';
			retry.textContent = COPY.retry;
			retry.addEventListener('click', () => {
				resetSearchIndex();
				load();
			});
			box.append(text, retry);
			options.replaceChildren(box);
		};

		const render = async () => {
			const query = commandInput.value.trim();
			allResults.href = query ? `${allPath}?q=${encodeURIComponent(query)}` : allPath;
			commandInput.removeAttribute('aria-activedescendant');
			if (!query) {
				matches = [];
				selected = -1;
				options.replaceChildren();
				commandInput.setAttribute('aria-expanded', 'false');
				status.textContent = localized ? '输入关键词查找清单' : 'INDEX READY';
				return;
			}
			const id = ++seq;
			status.textContent = COPY.loading;
			try {
				const result = await searchAll(query, {lang});
				if (id !== seq) return;
				matches = result.matches.slice(0, 8);
				selected = -1;
				const nodes = matches.map(optionFor);
				if (result.termStatus === 'error') {
					const notice = document.createElement('p');
					notice.className = 'command__notice';
					const text = document.createElement('span');
					text.textContent = COPY.termError;
					const retry = document.createElement('button');
					retry.type = 'button';
					retry.textContent = COPY.retry;
					retry.addEventListener('click', () => {
						resetTermShards();
						render();
					});
					notice.append(text, ' ', retry);
					nodes.push(notice);
				}
				options.replaceChildren(...nodes);
				commandInput.setAttribute('aria-expanded', String(matches.length > 0));
				status.textContent = COPY.suggestCount(result.total);
				if (!matches.length) {
					const empty = document.createElement('p');
					empty.className = 'command__empty';
					empty.textContent = localized ? '没有匹配的清单，换个关键词试试。' : 'No matching lists. Try another keyword.';
					options.append(empty);
				}
			} catch {
				if (id !== seq) return;
				matches = [];
				status.textContent = COPY.indexError;
				showError(COPY.indexError);
			}
		};

		const load = () => {
			command.setAttribute('aria-busy', 'true');
			status.textContent = COPY.loading;
			loadSearchIndex().then(() => {
				ready = true;
				if (command.open) render();
			}).catch(() => {
				status.textContent = COPY.indexError;
				showError(COPY.indexError);
			}).finally(() => command.removeAttribute('aria-busy'));
		};

		const open = () => {
			if (command.open) return;
			command.showModal();
			commandInput.select();
			if (ready) render();
			else load();
		};

		const keyText = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
		for (const keyHint of document.querySelectorAll('[data-command-key]')) keyHint.textContent = keyText;
		for (const trigger of triggers) {
			trigger.hidden = false;
			trigger.addEventListener('click', open);
		}
		command.querySelector('[data-command-close]')?.addEventListener('click', () => command.close());
		command.addEventListener('click', event => {
			if (event.target === command) command.close();
		});
		commandInput.addEventListener('compositionstart', () => {
			composing = true;
		});
		commandInput.addEventListener('compositionend', () => {
			composing = false;
			composedAt = performance.now();
			render();
		});
		commandInput.addEventListener('input', () => {
			if (composing) return;
			render();
		});
		command.querySelector('.command__form')?.addEventListener('submit', event => {
			if (composing || performance.now() - composedAt < 120) event.preventDefault();
		});
		commandInput.addEventListener('keydown', event => {
			if (event.isComposing || composing || performance.now() - composedAt < 120 || !matches.length) return;
			if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
				event.preventDefault();
				choose(event.key === 'ArrowDown' ? selected + 1 : selected < 0 ? matches.length - 1 : selected - 1);
			} else if (event.key === 'Enter' && selected >= 0) {
				event.preventDefault();
				options.children[selected].click();
			}
		});
		document.addEventListener('keydown', event => {
			if (!event.isComposing && !document.querySelector('dialog[open]')
				&& (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				open();
			}
		});
	}

	document.addEventListener('keydown', event => {
		if (event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]')) return;
		const target = event.target;
		const typing = target instanceof HTMLElement
			&& (target.matches('input, textarea, select') || target.isContentEditable);
		const slash = event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;
		const commandKey = !hasDialog && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
		if (!slash && !commandKey) return;
		const focusTarget = document.querySelector('[data-search-input], [data-dir-search], [data-section-search]');
		if (!focusTarget) return;
		event.preventDefault();
		focusTarget.focus();
	});
}
