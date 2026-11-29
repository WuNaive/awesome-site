import {absolute, esc, href} from '../html.mjs';
import {layout} from '../components/layout.mjs';
import {T} from '../copy.mjs';

const entryHref = (guide, lang) => {
	const target = href(guide.repositoryPath, lang);
	return lang === 'zh' ? `${target}?read=zh#${guide.sectionId}` : `${target}?read=original#${guide.sectionId}`;
};

export function guidePage(lang, guide) {
	const zh = lang === 'zh';
	const t = T[lang];
	const title = zh ? guide.title : guide.titleEn;
	const summary = zh ? guide.summary : guide.summaryEn;
	const section = zh ? guide.sectionZh : guide.sectionEn;
	const sample = /样例|待具名/.test(guide.reviewedBy || '');
	const pagePath = `/guides/${guide.id}/`;

	const bodyZh = `
<section aria-labelledby="guide-problem"><h2 id="guide-problem">问题</h2><p>${esc(guide.problem)}</p></section>
<section aria-labelledby="guide-scenarios"><h2 id="guide-scenarios">适用场景</h2><ul>${guide.scenarios.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
<section aria-labelledby="guide-options"><h2 id="guide-options">三个选项怎么比</h2>
  <div class="guide-options">
    ${guide.options.map(option => `<article class="guide-option" id="option-${esc(option.entry)}">
      <h3>${esc(option.name)}</h3>
      <p class="guide-option__best"><span>适合</span>${esc(option.bestFor)}</p>
      <p>${esc(option.difference)}</p>
      <p class="guide-option__limit"><span>限制</span>${esc(option.limit)}</p>
      <a class="guide-option__link" href="${esc(entryHref(guide, lang))}">在原文中查看「${esc(option.entry)}」→</a>
    </article>`).join('')}
  </div>
</section>
<section aria-labelledby="guide-decision"><h2 id="guide-decision">选择依据</h2><p>${esc(guide.decision)}</p></section>
<section aria-labelledby="guide-limits"><h2 id="guide-limits">限制与未验证内容</h2><ul>${guide.limitations.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
<section aria-labelledby="guide-sources"><h2 id="guide-sources">来源与复核</h2>
  <ul class="guide-sources">${guide.sources.map(source => `<li><a href="${esc(source)}" rel="noopener noreferrer">${esc(source.replace(/^https:\/\/github\.com\//, ''))}</a></li>`).join('')}</ul>
  <dl class="guide-facts">
    <dt>来源版本</dt><dd><code>${esc(guide.revision)}</code></dd>
    <dt>${sample ? '复核状态' : '复核人'}</dt><dd>${esc(guide.reviewedBy)}</dd>
    <dt>${sample ? '样例日期' : '复核日期'}</dt><dd>${esc(guide.reviewedAt)}</dd>
    <dt>权利依据</dt><dd>${esc(guide.rights.license)} · ${esc(guide.rights.attribution)}</dd>
  </dl>
</section>`;

	const bodyEn = `
<section aria-labelledby="guide-language"><h2 id="guide-language">Language</h2>
  <p>This guide is published in Chinese. The comparison and review record below are kept in the language the editor reviewed.</p>
  <p><a class="btn btn--ghost" href="${href(pagePath, 'zh')}">Read the Chinese guide</a></p>
</section>
<section aria-labelledby="guide-en-decision"><h2 id="guide-en-decision">Decision</h2><p>${esc(guide.decisionEn)}</p></section>
<section aria-labelledby="guide-en-sources"><h2 id="guide-en-sources">Sources and review</h2>
  <ul class="guide-sources">${guide.sources.map(source => `<li><a href="${esc(source)}" rel="noopener noreferrer">${esc(source.replace(/^https:\/\/github\.com\//, ''))}</a></li>`).join('')}</ul>
  <p>Reviewed ${esc(guide.reviewedAt)} · ${esc(guide.rights.license)}</p>
</section>`;

	const body = `<div class="container guide">
  <nav class="breadcrumb" aria-label="${zh ? '当前位置' : 'Breadcrumb'}">
    <a href="${href('/', lang)}">${t.breadcrumbHome}</a><span>/</span><a href="${href('/all/', lang)}?section=${guide.sectionSlug}">${esc(section)}</a><span>/</span><span aria-current="page">${zh ? '中文导读' : 'Guide'}</span>
  </nav>
  <header class="page-head guide__head">
    <p class="hud-kicker">${sample
      ? `${zh ? '试运行样例' : 'TRIAL SAMPLE'} // ${esc(guide.reviewedAt)}`
      : `${zh ? '中文导读' : 'GUIDE'} // ${zh ? '已复核' : 'REVIEWED'} ${esc(guide.reviewedAt)}`}</p>
    <h1>${esc(title)}</h1>
    <p class="page-head__lede">${esc(summary)}</p>
    <p class="guide__meta">${zh ? '来源版本' : 'Revision'} <code>${esc(guide.revision)}</code><span aria-hidden="true"> · </span>${zh ? '权利' : 'Rights'} ${esc(guide.rights.license)}</p>
  </header>
  ${sample ? `<p class="translation-warning" role="status">${zh
    ? '这是一篇试运行样例：内容已整理，但尚无具名复核人签署。引用前请回到下方原始来源核对。'
    : 'This is a trial sample. The content is prepared but has not been signed off by a named reviewer; check the original sources before citing it.'}</p>` : ''}
  <div class="guide__layout">
    <article class="guide__body">
      ${zh ? bodyZh : bodyEn}
    </article>
    <aside class="guide__aside" aria-label="${zh ? '导读入口' : 'Guide links'}">
      <div class="panel guide__panel">
        <p class="guide__panel-title">${zh ? '直接从原文核对' : 'CHECK THE SOURCE'}</p>
        <a href="${esc(entryHref(guide, lang))}">${zh ? '打开 Logging 章节' : 'Open the Logging section'} →</a>
        <a href="${href('/all/', lang)}?coverage=zh">${zh ? '浏览有中文可读的记录' : 'Browse records with Chinese'}</a>
        <a href="${href('/all/', lang)}?section=${guide.sectionSlug}">${zh ? '在索引中查看本领域' : 'Open this field in the index'}</a>
      </div>
      <div class="panel guide__panel">
        <p class="guide__panel-title">${zh ? '这项判断的可信边界' : 'WHAT THIS COVERS'}</p>
        <p>${zh ? '依据固定版本的上游清单描述，不做跨项目基准测试；上线前请用自己的日志样本验证。' : 'Based on the pinned upstream catalog descriptions, not cross-project benchmarks. Validate with your own logs.'}</p>
      </div>
    </aside>
  </div>
</div>`;

	const jsonld = [{
		'@context': 'https://schema.org',
		'@type': 'Article',
		headline: title,
		description: summary,
		inLanguage: zh ? 'zh-CN' : 'en',
		dateModified: guide.reviewedAt,
		author: {'@type': 'Organization', name: 'ORBIS 编辑组'},
		isBasedOn: guide.sources,
		url: absolute(pagePath, lang),
	}];

	return layout({
		lang,
		active: 'all',
		path: pagePath,
		title: `${title} · ORBIS`,
		description: summary,
		body,
		jsonld,
	});
}
