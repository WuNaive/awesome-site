import {allLists, counts, sections} from '../catalog.mjs';
import {T} from '../copy.mjs';
import {absolute, esc, href} from '../html.mjs';
import {ICONS} from '../icons.mjs';
import {listCard} from '../components/cards.mjs';
import {layout} from '../components/layout.mjs';

export function allPage(lang) {
	const t = T[lang];
	const cards = allLists.map((item, index) => listCard(item, lang, {index})).join('\n');
	const filters = [
		`<button class="filter" type="button" data-filter="all" aria-pressed="true"><span class="filter__name">${t.filterAll}</span><span class="filter__count">${counts.lists}</span></button>`,
		...sections.map(section => `<button class="filter" type="button" data-filter="${section.slug}" aria-pressed="false"><span class="filter__name">${esc(lang === 'zh' ? section.zh : section.name)}</span><span class="filter__count">${section.count}</span></button>`),
	].join('');

	const body = `<div class="container">
  <div class="page-head">
    <nav class="breadcrumb" aria-label="${lang === 'zh' ? '当前位置' : 'Breadcrumb'}">
      <a href="${href('/', lang)}">${t.breadcrumbHome}</a><span>/</span><span aria-current="page">${t.allTitle}</span>
    </nav>
    <h1>${t.allTitle} <span class="page-head__count">${counts.lists} ${t.listCount}</span></h1>
    <p class="page-head__lede">${t.allLede}</p>
  </div>
</div>

<div class="container directory">
  <div class="dir-grid">
    <aside class="filters" aria-label="${t.filterTitle}">
      <div class="filters__head"><span>${t.filterTitle}</span><span>${counts.sections + 1}</span></div>
      <div class="filters__list">
        ${filters}
      </div>
    </aside>
    <div class="records">
      <div class="toolbar">
        <div class="toolbar__search field">
          <span class="field__prompt" aria-hidden="true">&gt;</span>
          <label class="visually-hidden" for="dir-search">${t.searchAllPlaceholder}</label>
          <input class="toolbar__input" id="dir-search" type="search" autocomplete="off" spellcheck="false" placeholder="${t.searchAllPlaceholder}" data-dir-search>
          <button class="field__clear" type="button" data-dir-clear data-visible="false" aria-label="${t.resetFilters}">${ICONS.close}</button>
        </div>
        <label class="visually-hidden" for="dir-sort">${t.sortLabel}</label>
        <select class="select" id="dir-sort" data-dir-sort>
          <option value="catalog">${t.sortCatalog}</option>
          <option value="az">${t.sortAZ}</option>
          <option value="za">${t.sortZA}</option>
        </select>
        <span class="toolbar__count" data-dir-count aria-live="polite">${t.resultCount(counts.lists, counts.lists)}</span>
      </div>
      <p class="search-state" data-search-state role="status" hidden></p>
      <div class="result-meta">
        <label><input type="checkbox" data-only-source> ${lang === 'zh' ? '仅看站内原文' : 'On-site READMEs only'}</label>
        <label><input type="checkbox" data-only-chinese> ${lang === 'zh' ? '有上游中文版' : 'Chinese README available'}</label>
        <label><input type="checkbox" data-only-readable> ${lang === 'zh' ? '有中文可读' : 'Any Chinese available'}</label>
        <button class="result-meta__random" type="button" data-random>${lang === 'zh' ? '全站随机阅读' : t.random}</button>
      </div>
      <div class="filter-chips" data-filter-chips aria-label="${lang === 'zh' ? '当前筛选条件' : 'Active filters'}"></div>
      <div class="list-grid" data-list-grid>
        ${cards}
      </div>
      <div class="empty" data-empty hidden>
        <p class="empty__title">${t.emptyTitle}</p>
        <p class="empty__text">${t.emptyText}</p>
        <button class="btn btn--ghost btn--sm empty__reset" type="button" data-reset>${t.resetFilters}</button>
      </div>
      <div class="load-more" data-load-more-wrap hidden>
        <button class="btn btn--ghost" type="button" data-load-more>${t.loadMore} <span data-load-more-count></span></button>
      </div>
    </div>
  </div>
</div>`;

	const jsonld = [{
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name: t.allTitle,
		url: absolute('/all/', lang),
		inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
		mainEntity: {
			'@type': 'ItemList',
			itemListElement: allLists.slice(0, 100).map((item, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				name: item.name,
				url: absolute(item.detailPath, lang),
			})),
		},
	}];

	return layout({
		lang,
		active: 'all',
		path: '/all/',
		bodyAttrs: 'data-page="directory"',
		title: `${t.allTitle} · ORBIS`,
		description: lang === 'zh'
			? `${counts.lists} 份 Awesome 清单的完整索引，支持按领域筛选与即时搜索。`
			: `The complete index of ${counts.lists} Awesome lists, with field filters and instant search.`,
		body,
		jsonld,
	});
}
