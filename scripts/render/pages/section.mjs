import {T} from '../copy.mjs';
import {guides} from '../editorial.mjs';
import {absolute, esc, href} from '../html.mjs';
import {ICONS} from '../icons.mjs';
import {listCard} from '../components/cards.mjs';
import {layout} from '../components/layout.mjs';

export function sectionPage(lang, section, prev, next) {
	const t = T[lang];
	const zh = lang === 'zh';
	const guide = guides.find(item => item.sectionSlug === section.slug);
	const title = zh ? section.zh : section.name;
	const subtitle = lang === 'zh' ? section.name : section.zh;
	const blurb = lang === 'zh' ? section.zhBlurb : section.enBlurb;
	const code = String(section.index).padStart(2, '0');
	const cards = section.items.map((item, index) => listCard(item, lang, {showSection: false, index})).join('\n');
	const samples = section.items.slice(0, 3).map(item => item.name).join(' · ');

	const pagerLink = (item, direction) => {
		if (!item) return '<span></span>';
		return `<a href="${href(`/c/${item.slug}/`, lang)}">
  <span class="pager__label">${direction === 'prev' ? (lang === 'zh' ? '上一个领域' : '← PREV') : (lang === 'zh' ? '下一个领域' : 'NEXT →')}</span>
  <span class="pager__name">${esc(lang === 'zh' ? item.zh : item.name)}</span>
</a>`;
	};

	const body = `<div class="page-aura" style="--aura:${section.color}" aria-hidden="true"></div>
<div class="container">
  <div class="field-hero">
    <nav class="breadcrumb" aria-label="${lang === 'zh' ? '当前位置' : 'Breadcrumb'}">
      <a href="${href('/', lang)}">${t.breadcrumbHome}</a><span>/</span><a href="${href('/#sectors', lang)}">${t.breadcrumbSections}</a><span>/</span><span aria-current="page">${esc(title)}</span>
    </nav>
    <div class="field-hero__grid">
      <div>
        <p class="hud-kicker">${lang === 'zh' ? '领域' : 'FIELD'} ${code} // ${section.count} ${t.sectionLists} / ${esc(subtitle)}</p>
        <h1>${esc(title)}</h1>
        <p class="field-hero__en">${esc(subtitle)}</p>
        <p class="field-hero__lede">${esc(blurb)}</p>
      </div>
      <aside class="field-meter panel" style="--field-c:${section.color}" aria-label="${lang === 'zh' ? '领域数据' : 'Field telemetry'}">
        <div class="panel__bar"><span>${lang === 'zh' ? '领域数据' : 'FIELD TELEMETRY'}</span><span class="panel__status"><i></i>${lang === 'zh' ? '已收录' : 'LIVE'}</span></div>
        <div class="field-meter__body">
          <p class="meter__count">${section.count}</p>
          <p class="meter__label">${t.sectionLists} / ${section.density}% ${lang === 'zh' ? '相对密度' : 'DENSITY'}</p>
          <div class="meter__bar" aria-hidden="true"><i style="width:${section.density}%"></i></div>
          <p class="meter__samples">${esc(samples)}</p>
          <a class="section-head__link" href="${href('/all/', lang)}?section=${section.slug}">${lang === 'zh' ? '在索引中查看' : 'ALL RECORDS'} ${ICONS.arrow}</a>
          <a class="section-head__link" href="${href('/all/', lang)}">${lang === 'zh' ? '返回全部索引' : 'FULL INDEX'} ${ICONS.arrow}</a>
        </div>
      </aside>
    </div>
    ${guide ? `<a class="field-guide" href="${href(`/guides/${guide.id}/`, lang)}">
      <p><b>${zh ? '本领域中文导读' : 'FIELD GUIDE'}</b> · ${esc(zh ? guide.title : guide.titleEn)}</p>
      <span>${zh ? '先看选择依据' : 'READ THE REASONING'} ${ICONS.arrow}</span>
    </a>` : ''}
  </div>
</div>

<div class="container section-body">
  <div class="section-tools">
    <div class="field">
      <span class="field__prompt" aria-hidden="true">&gt;</span>
      <label class="visually-hidden" for="section-search">${t.sectionFilterPlaceholder}</label>
      <input class="toolbar__input" id="section-search" type="search" autocomplete="off" spellcheck="false" placeholder="${t.sectionFilterPlaceholder}" data-section-search>
      <button class="field__clear" type="button" data-section-clear data-visible="false" aria-label="${t.resetFilters}">${ICONS.close}</button>
    </div>
    <span class="section-tools__count" data-section-count aria-live="polite">${t.sectionShown(section.count, section.count)}</span>
  </div>
  <p class="section-tools__state" data-section-state role="status" hidden></p>
  <div class="list-grid" data-list-grid>
    ${cards}
  </div>
  <p class="section-empty" data-section-empty>${t.sectionEmpty}</p>

  <nav class="pager" aria-label="${lang === 'zh' ? '领域导航' : 'Field navigation'}">
    ${pagerLink(prev, 'prev')}
    ${pagerLink(next, 'next')}
  </nav>
</div>`;

	const jsonld = [
		{
			'@context': 'https://schema.org',
			'@type': 'CollectionPage',
			name: title,
			description: blurb,
			url: absolute(`/c/${section.slug}/`, lang),
			inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
			mainEntity: {
				'@type': 'ItemList',
				numberOfItems: section.count,
				itemListElement: section.items.map((item, i) => ({
					'@type': 'ListItem',
					position: i + 1,
					name: item.name,
					url: absolute(item.detailPath, lang),
				})),
			},
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{'@type': 'ListItem', position: 1, name: t.breadcrumbHome, item: absolute('/', lang)},
				{'@type': 'ListItem', position: 2, name: t.breadcrumbSections, item: absolute('/#sectors', lang)},
				{'@type': 'ListItem', position: 3, name: title, item: absolute(`/c/${section.slug}/`, lang)},
			],
		},
	];

	return layout({
		lang,
		active: 'sections',
		path: `/c/${section.slug}/`,
		bodyAttrs: 'data-page="section"',
		title: `${title} · ORBIS`,
		description: lang === 'zh'
			? `${title}领域的 ${section.count} 份精选清单：${blurb}`
			: `${section.count} curated ${title} lists: ${blurb}`,
		body,
		jsonld,
	});
}
