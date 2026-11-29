import {counts} from '../catalog.mjs';
import {esc, href} from '../html.mjs';
import {ICONS} from '../icons.mjs';
import {T} from '../copy.mjs';

export function commandPalette(lang) {
	const zh = lang === 'zh';
	return `<dialog class="command" aria-labelledby="command-title" data-command>
  <div class="command__shell">
    <div class="command__bar">
      <span class="command__id">${zh ? '快速搜索' : 'CONSOLE // INDEX SEARCH'}</span>
      <span class="command__system"><i></i> ${zh ? '仓库索引' : 'INDEX ONLINE'}</span>
      <button class="command__close" type="button" data-command-close aria-label="${zh ? '关闭搜索' : 'Close search'}"><span>ESC</span>${ICONS.close}</button>
    </div>
    <form class="command__form" role="search" action="${href('/all/', lang)}" method="get">
      <span class="command__prompt" aria-hidden="true">&gt;</span>
      <label class="visually-hidden" id="command-title" for="command-query">${zh ? '快速搜索' : 'Quick search'}</label>
      <input id="command-query" name="q" type="search" role="combobox" aria-autocomplete="list" aria-controls="command-options" aria-expanded="false" autocomplete="off" spellcheck="false" autofocus placeholder="${zh ? '搜仓库名、工具或领域' : 'Search topics or tools'}" data-command-query>
      <kbd>ENTER</kbd>
    </form>
    <div class="command__meta">
      <p class="command__status" role="status" data-command-status></p>
      <a class="command__all" href="${href('/all/', lang)}" data-command-all>${T[lang].seeAll}</a>
    </div>
    <div id="command-options" class="command__options" role="listbox" aria-labelledby="command-title" data-command-results></div>
    <div class="command__footer">
      <span><kbd>↑</kbd><kbd>↓</kbd> ${zh ? '选择' : 'SELECT'} <kbd>↵</kbd> ${zh ? '打开' : 'OPEN'} <kbd>ESC</kbd> ${zh ? '关闭' : 'CLOSE'}</span>
      <span class="command__credit">${counts.lists} ${zh ? '份清单' : 'LISTS'}</span>
    </div>
  </div>
</dialog>`;
}

export function searchBlock(lang, t) {
	return `<div class="search">
  <form class="search__form field" role="search" action="${href('/all/', lang)}" method="get" data-search-form>
    <span class="field__prompt" aria-hidden="true">&gt;</span>
    <label class="visually-hidden" for="site-search">${t.searchPlaceholder}</label>
    <input class="search__input" id="site-search" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t.searchPlaceholder)}" role="combobox" data-search-input aria-autocomplete="list" aria-controls="search-suggest" aria-expanded="false">
    <kbd class="search__kbd" aria-hidden="true">${t.searchShortcut}</kbd>
    <button class="search__go" type="submit"><span>${t.searchGo}</span>${ICONS.arrow}</button>
  </form>
  <div class="search__suggest" data-suggest hidden>
    <div class="suggest__meta">
      <span>${t.suggestMeta}</span>
      <span class="suggest__meta-right"><span data-suggest-count aria-live="polite"></span><a class="suggest__all" href="${href('/all/', lang)}" data-suggest-all>${t.seeAll}</a></span>
    </div>
    <div class="suggest__list" id="search-suggest" role="listbox" aria-label="${t.suggestMeta}" data-suggest-list></div>
  </div>
</div>`;
}
