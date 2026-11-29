import {counts, DATE_ZH} from '../catalog.mjs';
import {T} from '../copy.mjs';
import {absolute, esc, href} from '../html.mjs';
import {layout} from '../components/layout.mjs';

export function aboutPage(lang) {
	const t = T[lang];
	const facts = [
		[String(counts.lists), t.factLists],
		[String(counts.sections), t.factFields],
		['0', t.factTrackers],
		['CC0', lang === 'zh' ? '总表许可' : 'CATALOG LICENSE'],
	];
	const rows = [
		['NAME', 'ORBIS'],
		['DATA', '<a href="https://github.com/sindresorhus/awesome" target="_blank" rel="noopener noreferrer">sindresorhus/awesome</a>'],
		['CATALOG LICENSE', '<a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0</a>', 'license'],
		['CODE', 'MIT'],
		['RECORDS', `${counts.lists} / ${counts.sections} SECTORS`],
		['STACK', 'NODE ≥20 / STATIC HTML'],
		['BUILD', '<code>npm run restore</code>'],
		['DEPLOY', '<code>SITE_URL=https://your-domain.com npm run build</code>', 'deploy'],
		['SUBPATH', '<code>BASE_PATH=/repo</code>'],
		['TRACKING', 'NONE'],
	];

	const body = `<div class="container">
  <div class="page-head">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="${href('/', lang)}">${t.breadcrumbHome}</a><span>/</span><span aria-current="page">SYSTEM</span>
    </nav>
    <p class="hud-kicker">SYSTEM / COLOPHON</p>
    <h1>${t.aboutTitle}</h1>
    <p class="page-head__lede">${esc(t.aboutLede)}</p>
  </div>
</div>
<div class="container about">
  <div class="about__grid">
    <div class="spec">
      <section class="reading-section"><h2>${lang === 'zh' ? '内容从哪里来？' : 'Where do the documents come from?'}</h2>
        <p>${lang === 'zh' ? '本站独立运营，目录来自 sindresorhus/awesome。站内原文由各仓库作者撰写。打开文档即可查到对应提交、文件路径和许可，也可以下载逐字节保留的原始文件。上游在同一仓库提供的已收录中文版，可从文档上方切换。' : 'This independent site indexes sindresorhus/awesome. Documents belong to their upstream authors. Each local snapshot links to the exact commit, file and licence and offers the original file for download. Where available, a Chinese document from the same repository appears in the file navigation.'}</p>
      </section>
      <section class="reading-section" id="contribute"><h2>${lang === 'zh' ? '上游总表与贡献说明' : 'Catalog and contribution guides'}</h2>
        <p><a class="reading-cite" href="${href('/upstream/',lang)}">${lang === 'zh' ? '阅读上游总表、Awesome 宣言与贡献指南' : 'Read the catalog, manifesto and contribution guides'}</a></p>
      </section>
      ${rows.map(([key, value, id]) => `<div class="spec__row"${id ? ` id="${id}"` : ''}>
        <span class="spec__key">${key}</span>
        <span class="spec__value">${value}</span>
      </div>`).join('')}
    </div>
    <aside class="about__aside" aria-label="${lang === 'zh' ? '站点数据' : 'Site facts'}">
      ${facts.map(([value, label]) => `<div class="fact"><p class="fact__label">${esc(label)}</p><p class="fact__value">${esc(value)}</p></div>`).join('')}
      <div class="fact">
        <p class="fact__label">BUILD</p>
        <p class="fact__text">NODE ≥20 / STATIC HTML / NO FONTS / NO ANALYTICS</p>
      </div>
      <div class="fact">
        <p class="fact__label">BUILD DATE</p>
        <p class="fact__value">${DATE_ZH}</p>
      </div>
    </aside>
  </div>
</div>`;

	const jsonld = [{
		'@context': 'https://schema.org',
		'@type': 'AboutPage',
		name: 'ORBIS / SYSTEM',
		url: absolute('/about/', lang),
		inLanguage: lang === 'zh' ? 'zh-CN' : 'en',
		description: t.aboutLede,
	}];

	return layout({
		lang,
		active: 'about',
		path: '/about/',
		title: lang === 'zh' ? 'SYSTEM · ORBIS' : 'SYSTEM / EN · ORBIS',
		description: t.aboutLede,
		body,
		jsonld,
	});
}
