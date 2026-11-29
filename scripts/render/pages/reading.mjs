import {translationForSnapshot, translationSections} from '../translation-store.mjs';
import {applyTranslations} from '../apply-translation.mjs';
import {esc, absolute, asset, href} from '../html.mjs';
import {languageInfo, languageLabel} from '../language.mjs';
import {layout} from '../components/layout.mjs';
import {allLists, sections as fields} from '../catalog.mjs';
import {annotateLinks} from '../link-kinds.mjs';
import {snapshots, docRoute, fileRoute, sourceFile} from '../snapshots.mjs';
import {renderMarkdown} from '../source-markdown.mjs';

const catalogRoutes = new Map(allLists.map(item => {
	const url = new URL(item.url);
	return [(url.origin + url.pathname.replace(/\/$/,'')).toLowerCase(),item.detailPath];
}));
const master = {name:'Awesome', url:'https://github.com/sindresorhus/awesome', detailPath:'/upstream/', sectionZh:'上游总表', sectionEn:'Upstream catalog'};

export {master};

export function readingPage(lang, item, file) {
	const zh = lang === 'zh';
	const t = (cn, en) => zh ? cn : en;
	const folder = item === master ? 'upstream' : item.detailPath.split('/')[2];
	const snap = snapshots.get(folder);
	const field = zh ? item.sectionZh : item.sectionEn;
	const doc = file || snap?.primary;
	const pagePath = snap ? docRoute(snap,doc) : item.detailPath;
	const repo = new URL(item.url).pathname.replace(/^\//,'') || new URL(item.url).hostname;
	const isPrimary = !snap || doc === snap.primary;
	const isChinese = Boolean(snap?.chinese && doc === snap.chinese);
	const name = isChinese ? `${item.name} · ${t('中文版','Chinese edition')}` : isPrimary ? item.name : `${item.name} · ${doc}`;
	const fieldHref = href(item.sectionSlug ? '/c/' + item.sectionSlug + '/' : '/all/', lang);
	const article = snap && renderMarkdown(snap, doc, lang, catalogRoutes);
	const title = [name, item.parent || item.group || field, 'ORBIS' + (zh ? '' : ' / EN')].join(' · ');
	const files = snap?.docs || [];
	const switcher = files.filter(p => p === snap.primary || p === snap.chinese);
	const companions = files.filter(p => !switcher.includes(p));
	const fileLink = p => `<a href="${href(docRoute(snap,p),lang)}"${p === doc ? ' aria-current="page"' : ''}>${esc(p === snap.primary ? t('主文档', 'README') : p === snap.chinese ? t('上游中文版（参考）','Chinese README (reference)') : p)}</a>`;
	const source = snap ? sourceFile(snap,doc) : item.url;
	const contents = article?.headings || [];
	const record = snap ? translationForSnapshot(snap, doc) : null;
	const sections = snap ? translationSections(snap, doc) : [];
	const applied = snap ? applyTranslations(article?.html || '', record, lang) : {html: article?.html || '', applied: 0, total: 0, coverage: 0, status: 'none', stale: false};
	const translationActive = Boolean(record && ['in_review', 'published'].includes(record.effectiveStatus));
	const translationInfo = translationActive ? {
		status: record.effectiveStatus,
		coverage: applied.coverage,
		reviewedAt: record.reviewedAt,
		reviewedBy: record.reviewedBy,
		stale: record.stale,
	} : null;
	const language = languageInfo({
		hasSource: Boolean(snap),
		chinesePath: isChinese ? doc : null,
		translation: translationInfo,
		translations: sections,
		language: snap?.languages?.[doc],
	});
	const languageName = language.kind === 'own'
		? t('英文原文', 'English original')
		: languageLabel(language, lang);
	const docLang = language.kind === 'zh' ? 'zh-CN' : (language.kind === 'en' || language.kind === 'partial' || language.kind === 'own') ? 'en' : '';
	const coveragePct = Math.round((applied.coverage || 0) * 100);
	const translationBadge = !snap ? '' : translationActive
		? `<span class="translation-badge" data-state="${record.effectiveStatus}">${zh ? '本站译文' : 'Chinese translation'}${record.effectiveStatus === 'published'
			? ` · ${t('已复核','reviewed')} ${esc(record.reviewedAt || '')}`
			: ` · ${t('待复核','in review')}`} · ${coveragePct}%</span>`
		: (isChinese
			? `<span class="translation-badge" data-state="none">${t('上游中文版（参考）','Upstream Chinese README (reference)')}</span>`
			: (zh ? `<span class="translation-badge" data-state="none">${t('暂无本站译文 · 显示上游原文','No Chinese translation yet')}</span>` : ''));
	const translationWarning = record?.stale
		? `<p class="translation-warning" role="status">${t('上游内容已更新，当前译文与固定版本不一致；本文先显示原文，译文复核后再切换。','The upstream document changed since this translation was recorded; the original is shown until the translation is re-reviewed.')}</p>`
		: '';
	const upstreamChineseNotice = isChinese && !translationActive
		? `<p class="translation-warning" role="status">${t('当前显示上游中文版（参考），不是本站译文；版本与英文原文可能不一致。','This is the upstream Chinese README for reference, not an ORBIS translation; it may differ from the English source.')} <a href="${href(item.detailPath, lang)}">${t('阅读英文原文','Read the English original')}</a></p>`
		: '';

	const labelFor = ({id, label}) => {
		const fieldName = zh && item === master && isPrimary && fields.find(field => field.name === label)?.zh;
		const translatedTitle = zh && sections.find(section => section.id === id)?.title;
		const chinese = fieldName || translatedTitle;
		const clean = value => value.replace(/\s+/g, ' ').trim();
		return {plain: clean(chinese || label), original: chinese ? clean(label) : ''};
	};
	const tocLinks = contents.map(heading => {
		const {plain, original} = labelFor(heading);
		return `<a href="#${esc(heading.id)}" class="toc-level-${heading.level}" data-toc-link data-label="${esc(plain)}"><span class="reader-toc__label">${esc(plain)}</span>${original ? ` <small lang="en">${esc(original)}</small>` : ''}</a>`;
	}).join('');
	const showToc = contents.length >= 3;
	const firstLabel = contents.length ? labelFor(contents[0]).plain : '';
	const sizeButtons = `<div class="reader-size" role="group" aria-label="${t('正文字号','Text size')}">
    <span class="reader-size__label" aria-hidden="true">${t('字号','Text size')}</span>
    <button type="button" data-reader-size-set="standard" aria-pressed="true">${t('标准','Standard')}</button>
    <button type="button" data-reader-size-set="large" aria-pressed="false">${t('大','Large')}</button>
    <button type="button" data-reader-size-set="xlarge" aria-pressed="false">${t('特大','Largest')}</button>
  </div>`;
	const findButton = `<button class="reader-find-toggle" type="button" data-finder-open aria-expanded="false" aria-controls="reader-finder">${t('在本文查找','Find in document')}</button>`;
	const tocSize = snap ? `<div class="reader-toc__size">${sizeButtons}${findButton}</div>` : '';
	const tocNav = `<nav class="reader-toc__nav" aria-label="${t('章节导航','Document sections')}">${tocLinks}</nav>`;
	const desktopToc = showToc ? `<nav class="reader-toc reader-toc--side" data-toc aria-label="${t('本页目录','On this page')}">
  <p class="reader-toc__head"><span>${t('本页目录','On this page')}</span><span>${contents.length}</span></p>
  ${tocSize}
  ${tocNav}
</nav>` : '';
	const mobileToc = showToc ? `<details class="reader-dock" data-reader-dock>
  <summary class="reader-dock__summary">
    <span class="reader-dock__kicker">${t('当前章节','Current section')}</span>
    <span class="reader-dock__current" data-toc-current>${esc(firstLabel)}</span>
    <span class="reader-dock__chevron" aria-hidden="true"></span>
  </summary>
  <div class="reader-dock__panel">
    <p class="reader-toc__head"><span>${t('本页目录','On this page')}</span><span>${contents.length}</span></p>
    ${tocSize}
    ${tocNav}
  </div>
</details>` : '';

	const finalHtml = annotateLinks(applied.html, lang);
	const defaultMode = (zh && translationActive) ? 'zh' : 'original';
	const jumpSection = sections[0];
	const languageOptions = translationActive && applied.applied ? `<fieldset class="document-language" data-document-language>
  <legend class="visually-hidden">${t('正文阅读语言','Document language')}</legend>
  <span class="document-language__label" aria-hidden="true">${t('译文显示','Translation')}</span>
  <label><input type="radio" name="document-mode" value="zh"${defaultMode === 'zh' ? ' checked' : ''}> ${t('中文','Chinese')}</label>
  <label><input type="radio" name="document-mode" value="both"${defaultMode === 'both' ? ' checked' : ''}> ${t('双语','Bilingual')}</label>
  <label><input type="radio" name="document-mode" value="original"${defaultMode === 'original' ? ' checked' : ''}> ${t('原文','Original')}</label>
  ${jumpSection ? `<a class="document-language__jump" href="?read=zh#${esc(jumpSection.id)}">${zh ? `跳到「${jumpSection.title}」章节` : `Jump to “${jumpSection.original || jumpSection.title}”`}</a>` : ''}
</fieldset>` : '';

	const sizeControl = snap ? `<div class="reader-tools">
  ${sizeButtons}
  ${findButton}
  <span class="visually-hidden" role="status" aria-live="polite" data-reader-size-status></span>
</div>` : '';

	const finder = snap ? `<section class="reader-finder" id="reader-finder" data-finder hidden aria-label="${t('在本文查找','Find in this document')}">
  <form class="reader-finder__form" role="search" data-finder-form>
    <span class="reader-finder__prompt" aria-hidden="true">&gt;</span>
    <label class="visually-hidden" for="finder-input">${t('在本文查找','Find in this document')}</label>
    <input class="reader-finder__input" id="finder-input" type="search" autocomplete="off" spellcheck="false" placeholder="${t('搜章节、工具名或说明','Search sections, tools or descriptions')}" data-finder-input>
    <span class="reader-finder__status" role="status" data-finder-status></span>
    <button class="btn btn--ghost btn--sm" type="submit">${t('查找','Find')}</button>
    <button class="btn btn--ghost btn--sm" type="button" data-finder-close>${t('关闭','Close')}</button>
  </form>
  <ol class="reader-finder__results" data-finder-results></ol>
  <button class="reader-finder__more" type="button" data-finder-more hidden>${t('显示更多结果','Show more results')}</button>
</section>
<span class="visually-hidden" role="status" aria-live="polite" data-finder-live></span>` : '';

	const licenseLinks = snap ? snap.licenses.map(p => `<a href="${asset(fileRoute(snap,p))}" data-link-kind="download" aria-label="${esc(p)}${zh ? '（下载许可文件）' : ' (download license)'}" download>${esc(p)}</a>`).join(' ') : '';
	const sourceRecord = snap ? `<details class="source-record" id="source-record">
  <summary>
    <span class="source-record__title">${t('版本与来源','Source details')}</span>
    <span class="source-record__brief"><code>${esc(doc)}</code><span aria-hidden="true"> · </span>${snap.commit.slice(0,7)}</span>
  </summary>
  <div class="source-record__body">
    <dl class="source-record__facts">
      <dt>${t('仓库','Repository')}</dt><dd><a href="${esc(item.url)}" rel="noopener noreferrer" data-link-kind="external" aria-label="${esc(repo)}${zh ? '（外部站点）' : ' (external site)'}">${esc(repo)}</a></dd>
      <dt>${t('文件路径','File path')}</dt><dd><code>${esc(doc)}</code></dd>
      <dt>${t('提交版本','Revision')}</dt><dd><a href="${snap.url}/commit/${snap.commit}" rel="noopener noreferrer" data-link-kind="external" aria-label="${snap.commit}${zh ? '（外部站点）' : ' (external site)'}"><code>${snap.commit}</code></a></dd>
      <dt>${t('许可','License')}</dt><dd>${esc(snap.license)} ${licenseLinks}</dd>
    </dl>
    <div class="source-record__actions">
      <a class="source-record__download" href="${asset(fileRoute(snap,doc))}" download="${esc(doc.split('/').pop())}" data-link-kind="download" aria-label="${esc(doc.split('/').pop())}${zh ? '（下载原始文件）' : ' (download)'}">${t('下载原始文件','Download original file')}</a>
      <a href="${source}" rel="noopener noreferrer" data-link-kind="external" aria-label="${esc(repo + ' ' + doc)}${zh ? '（外部站点）' : ' (external site)'}">${t('在 GitHub 查看该文件','View this file on GitHub')}</a>
    </div>
  </div>
</details>` : `<details class="source-record" id="source-record">
  <summary>
    <span class="source-record__title">${t('版本与来源','Source details')}</span>
    <span class="source-record__brief">${t('仓库索引','Index entry')}</span>
  </summary>
  <div class="source-record__body">
    <dl class="source-record__facts">
      <dt>${t('仓库','Repository')}</dt><dd><a href="${esc(item.url)}" rel="noopener noreferrer" data-link-kind="external" aria-label="${esc(repo)}${zh ? '（外部站点）' : ' (external site)'}">${esc(repo)}</a></dd>
      <dt>${t('上游记录','Catalog line')}</dt><dd><code>${esc(item.sourceLine || item.name)}</code></dd>
    </dl>
    <p class="source-record__note">${t('本站尚未收录该仓库的 README；这里提供总表记录与仓库来源。','The repository README is not in the local collection yet; this page keeps the catalog record and its source.')}</p>
  </div>
</details>`;

	const body = `<div class="container reader">
	<nav class="breadcrumb" aria-label="${t('当前位置','Breadcrumb')}"><a href="${href('/',lang)}">ORBIS</a><span>/</span><a href="${fieldHref}">${esc(field)}</a><span>/</span><span aria-current="page">${esc(item.name)}</span></nav>
	<header class="reading-header">
		<h1>${esc(name)}</h1>
		<p class="reading-byline"><a href="${esc(source)}" rel="noopener noreferrer" data-link-kind="external" aria-label="${esc(repo)}${zh ? '（外部站点）' : ' (external site)'}">${esc(repo)}</a><span class="reading-byline__dot" aria-hidden="true">·</span><span class="lang-badge" data-lang="${language.kind}">${esc(languageName)}</span>${translationBadge ? `<span class="reading-byline__dot" aria-hidden="true">·</span>${translationBadge}` : ''}<span class="reading-byline__dot" aria-hidden="true">·</span><a href="#source-record" data-source-open>${t('版本与来源','Source details')}</a></p>
		<div class="reader-share">
			<button class="reader-share__copy" type="button" data-copy-current>${t('复制本节链接','Copy section link')}</button>
			<span class="visually-hidden" role="status" aria-live="polite" data-copy-status></span>
		</div>
		${sizeControl}
	</header>
	${finder}
	<div class="reader-layout${showToc ? '' : ' reader-layout--single'}"><article class="reading-body">
	${snap ? `<nav class="reader-files" aria-label="${t('文档选项','Document options')}">${switcher.map(fileLink).join('')}${companions.length ? `<details><summary>${t('同仓库文档','Companion documents')} · ${companions.length}</summary><div class="companion-list">${companions.map(fileLink).join('')}</div></details>` : ''}</nav>` : ''}
	${translationWarning}
	${upstreamChineseNotice}
	${languageOptions}
	${sourceRecord}
	${snap ? `<div class="upstream-doc" data-upstream-doc${docLang ? ` lang="${docLang}"` : ''} data-document-mode="${applied.applied ? defaultMode : 'original'}">${finalHtml}</div>` :
	`<section class="upstream-doc"><h2>${t('上游总表条目','Entry in the upstream catalog')}</h2><p lang="en">${esc(item.name)}${item.desc ? ' — ' + esc(item.desc) : ''}</p><p>${t('此条目提供总表记录与仓库来源，本站尚未收录该仓库的 README。','This page contains the catalog record and its source. The repository README is not in the local collection yet.')}</p></section>`}
	</article>${showToc ? `<aside class="reader-aside">${desktopToc}</aside>` : ''}</div>
	${mobileToc}
	</div>`;

	return layout({lang, active:item === master ? 'original' : 'all', path:pagePath, bodyAttrs:'data-page="list"', title,
		description: snap ? `${repo} · ${doc} · ${languageName} · ${translationActive ? `本站中文译文覆盖 ${coveragePct}%` : t('在站内阅读上游原文，查阅来源和版本。','Read the upstream document with its source and revision.')}` : item.desc || item.name + ' · ' + field,
		body,jsonld:[{'@context':'https://schema.org','@type':'WebPage',name, url:absolute(pagePath,lang),isBasedOn:source}]});
}
