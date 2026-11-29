import {searchBlock} from '../components/search.mjs';
import {counts, FEATURED, sections, sourceCount} from '../catalog.mjs';
import {guides} from '../editorial.mjs';
import {languageInfo, languageLabel} from '../language.mjs';
import {T} from '../copy.mjs';
import {absolute, esc, githubPath, href} from '../html.mjs';
import {ICONS} from '../icons.mjs';
import {sectionCard} from '../components/cards.mjs';
import {layout} from '../components/layout.mjs';
import {radarCanvas} from '../components/radar.mjs';

export function homePage(lang) {
	const t = T[lang];
	const zh = lang === 'zh';
	const guide = guides[0];
	const guideTeaser = guide ? `<a class="guide-teaser" href="${href(`/guides/${guide.id}/`, lang)}">
  <span class="guide-teaser__kicker">${zh
    ? (/样例|待具名/.test(guide.reviewedBy) ? '中文导读 · 试运行样例' : `中文导读 · ${guide.reviewedAt} 复核`)
    : `GUIDE · ${/样例|待具名/.test(guide.reviewedBy) ? 'TRIAL SAMPLE' : `REVIEWED ${guide.reviewedAt}`}`}</span>
  <strong class="guide-teaser__title">${esc(zh ? guide.title : guide.titleEn)}</strong>
  <span class="guide-teaser__desc">${esc(zh ? guide.summary : guide.summaryEn)}</span>
  <span class="guide-teaser__more">${zh ? '从读者问题开始 →' : 'START WITH THE QUESTION →'}</span>
</a>` : '';
	const featured = FEATURED.map((item, i) => {
		const field = lang === 'zh' ? item.sectionZh : item.sectionEn;
		const info = languageInfo(item);
		const target = lang === 'zh' && item.chinesePath ? item.chinesePath : item.detailPath;
		return `<a class="signal" href="${href(target, lang)}" style="--field-c:${item.color}">
  <span class="signal__no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
  <span>
    <span class="signal__name">${esc(item.name)}</span>
    <span class="signal__desc">${esc(item.desc || field)}</span>
    <span class="signal__meta"><span class="tag" style="--field-c:${item.color}">${esc(field)}</span><span class="signal__lang" data-lang="${info.kind}">${esc(languageLabel(info, lang))}</span><span>${esc(githubPath(item.url))}</span></span>
  </span>
</a>`;
	}).join('');

	const first = sections[0];
	const fieldName = lang === 'zh' ? first.zh : first.name;
	const intro = lang === 'zh' ? `按领域查找 ${counts.lists} 个仓库与资源入口，其中 ${sourceCount} 份 README 已收录原文。` : `Browse ${counts.lists} catalog entries and read ${sourceCount} repository READMEs here.`;
	const body = `<section class="hero masthead">
  <div class="masthead__stage" data-masthead-stage>
    ${radarCanvas(lang, sections)}
    <div class="masthead__inner container">
      <h1 class="masthead__word">
        <span class="visually-hidden">ORBIS</span>
        <span class="masthead__o" aria-hidden="true"></span>
      </h1>
      <div class="masthead__intro">
        <p class="masthead__lede">${zh
          ? `收录 ${counts.lists} 份 Awesome 清单与 ${sourceCount} 份可读原文。从中文问题出发，找到具体工具，再回到原文核对来源。`
          : `${counts.lists} curated Awesome lists and ${sourceCount} readable upstream documents. Start with a question, pick a tool, then check the source.`}</p>
        <nav class="masthead__entries" aria-label="${zh ? '主要入口' : 'Primary entries'}">
          <a href="${href('/all/', lang)}">${zh ? '搜索清单' : 'Search lists'}</a>
          <a href="${href('/all/', lang)}?coverage=zh">${zh ? '有中文可读' : 'Chinese available'}</a>
          <a href="${href('/#sectors', lang)}">${zh ? '领域索引' : 'Field index'}</a>
        </nav>
      </div>
      <div class="sector-station">
        <div class="sector-station__head">
          <span class="sector-lock__index">${lang === 'zh' ? '领域' : 'Sector'} <b data-lock-code>${String(first.index).padStart(2, '0')}</b> / ${counts.sections}</span>
          <div class="sector-step" hidden data-sector-step>
            <button type="button" data-step="-1" aria-label="${lang === 'zh' ? '上一个领域' : 'Previous sector'}">‹</button>
            <button type="button" data-step="1" aria-label="${lang === 'zh' ? '下一个领域' : 'Next sector'}">›</button>
          </div>
        </div>
        <a class="sector-lock" data-sector-lock href="${href(`/c/${first.slug}/`, lang)}">
          <strong data-lock-name>${esc(fieldName)}</strong>
          <span class="sector-lock__count"><b data-lock-count>${first.count}</b> ${lang === 'zh' ? '清单' : 'lists'} ${ICONS.arrow}</span>
        </a>
        <span class="sector-lock__samples" data-lock-samples>${esc(first.items.slice(0, 2).map(item => item.name).join(' · '))}</span>
        <div class="sector-lock__meta">
          <button class="sector-lock__coord" type="button" data-lock-copy data-copied-label="${esc(t.copied)}" aria-label="${esc(t.copyLink)}" title="${esc(t.copyLink)}">
            <span data-lock-coord></span>
            ${ICONS.copy}
          </button>
          <span class="visually-hidden" role="status" aria-live="polite" data-lock-copy-state></span>
          <span class="sector-lock__allies"><b>${t.allianceLabel}</b><span data-lock-allies></span></span>
        </div>
        <button class="sector-station__search" type="button" data-command-trigger hidden aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k">
          ${ICONS.search}<span>${lang === 'zh' ? '搜索清单' : 'Search lists'}</span><kbd data-command-key>⌘K</kbd>
        </button>
      </div>
      <div class="masthead__controls">
        <button class="map-btn" type="button" data-radar-web hidden aria-pressed="false" data-web-on="${esc(t.radarWebOn)}" data-web-off="${esc(t.radarWebOff)}" aria-label="${esc(t.radarWebOn)}" title="${esc(t.radarWebOn)}">
          ${ICONS.web}<span class="map-btn__label">${t.radarWeb}</span>
        </button>
        <button class="map-btn" type="button" data-radar-motion data-pause="${esc(t.radarPause)}" data-resume="${esc(t.radarResume)}" hidden aria-pressed="false" aria-label="${t.radarPause}" title="${t.radarPause}">
          ${ICONS.pause}${ICONS.play}<span class="map-btn__label" data-radar-motion-label>${t.radarPause}</span>
        </button>
        <button class="map-btn" type="button" data-radar-focus data-expand="${esc(t.radarExpand)}" data-exit="${esc(t.radarExit)}" hidden aria-pressed="false" aria-label="${t.radarExpand}" title="${t.radarExpand}">
          ${ICONS.crosshair}<span class="map-btn__label" data-radar-focus-label>${t.radarExpand}</span>
        </button>
      </div>
    </div>
    <div class="masthead__horizon" aria-hidden="true"></div>
    <a class="masthead__scroll" href="#sectors" aria-label="${lang === 'zh' ? '查看领域索引' : 'View sector index'}"></a>
  </div>
</section>


<div class="container">${searchBlock(lang, t)}</div>
<section class="sectors container" id="sectors" aria-labelledby="sector-index-title">
  <div class="section-head section-head--editorial sectors__head">
    <div class="section-head__copy">
      <p class="hud-kicker">${t.sectionsKicker}</p>
      <h2 id="sector-index-title">${t.sectionsTitle}</h2>
      <p class="sectors__meta">${esc(intro)} <a class="reading-cite" href="${href('/upstream/',lang)}">${lang === 'zh' ? '阅读 Awesome 总表原文' : 'Read the original Awesome catalog'}</a>${lang === 'zh' ? ` · <a class="reading-cite" href="${href('/all/',lang)}?language=zh">浏览上游中文版</a>` : ''}</p>
    </div>
    <a class="section-head__link" href="${href('/all/', lang)}">${t.sectionsMore} ${ICONS.arrow}</a>
  </div>
  <div class="sector-grid">
    ${sections.map(section => sectionCard(section, lang, t)).join('')}
  </div>
</section>

<section class="picks container" aria-label="${t.featuredKicker}">
  <div class="section-head section-head--editorial">
    <div class="section-head__copy">
      <h2>${t.featuredTitle}</h2>
    </div>
  </div>
  ${guideTeaser}
  <div class="signal-list">${featured}</div>
</section>

<section class="cta-wrap container" aria-label="DATA CORE">
  <div class="cta-panel panel">
    <div class="cta-panel__copy">
      <p class="cta-panel__number">${counts.lists}<span>${t.statLists}</span></p>
    </div>
    <div class="cta-panel__specs">
      <span><b>${counts.sections}</b>${t.statFields}</span>
      <span><b>${counts.alliances}</b>${t.statAlliances}</span>
      <span><b>CC0</b>${lang === 'zh' ? '数据' : 'DATA'}</span>
      <span><b>MIT</b>${lang === 'zh' ? '代码' : 'CODE'}</span>
    </div>
    <div class="cta-panel__actions">
      <button class="btn btn--ghost" type="button" data-random>${t.ctaRandom}</button>
      <a class="btn" href="${href('/all/', lang)}">${t.ctaButton} ${ICONS.arrow}</a>
    </div>
  </div>
</section>
`;

	const jsonld = [
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			name: 'ORBIS',
			alternateName: 'ORBIS Deep Index',
			url: absolute('/', lang),
			description: intro,
			inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
			potentialAction: {
				'@type': 'SearchAction',
				target: `${absolute('/all/', lang)}?q={search_term_string}`,
				'query-input': 'required name=search_term_string',
			},
		},
		{
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			name: 'SECTOR INDEX',
			numberOfItems: sections.length,
			itemListElement: sections.map((section, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				name: lang === 'zh' ? section.zh : section.name,
				url: absolute(`/c/${section.slug}/`, lang),
			})),
		},
	];

	return layout({
		lang,
		active: 'home',
		path: '/',
		title: lang === 'zh'
			? 'ORBIS · Awesome 中文站'
			: `ORBIS / EN — ${counts.lists} RECORDS / ${counts.sections} SECTORS / ${counts.alliances} ALLIANCES`,
		description: intro,
		body,
		jsonld,
	});
}
