import {T} from '../copy.mjs';
import {href} from '../html.mjs';
import {ICONS} from '../icons.mjs';
import {layout} from '../components/layout.mjs';

export function notFoundPage(lang) {
	const t = T[lang];
	const body = `<div class="container notfound">
  <div class="notfound__inner">
    <p class="notfound__code" aria-hidden="true">4<span>0</span>4</p>
    <p class="hud-kicker">ERROR // SIGNAL LOST</p>
    <h1>${t.notFoundTitle}</h1>
    <p class="notfound__text">${t.notFoundText}</p>
    <form class="notfound__search" action="${href('/all/', lang)}" method="get" role="search">
      <label class="visually-hidden" for="notfound-search">${t.searchAllPlaceholder}</label>
      <input id="notfound-search" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="${t.searchAllPlaceholder}">
      <button class="btn" type="submit">${lang === 'zh' ? '搜索索引' : 'SEARCH'}</button>
    </form>
    <div class="notfound__actions">
      <a class="btn" href="${href('/', lang)}">${t.notFoundHome} ${ICONS.arrow}</a>
      <a class="btn btn--ghost" href="${href('/all/', lang)}">${t.notFoundAll}</a>
    </div>
  </div>
</div>`;
	return layout({
		lang,
		active: '404',
		path: '/404.html',
		noindex: true,
		title: lang === 'zh' ? '404 · ORBIS' : '404 / EN · ORBIS',
		description: t.notFoundText,
		body,
		jsonld: [],
	});
}
