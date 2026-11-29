import {esc, githubPath, href, initials} from '../html.mjs';
import {ICONS} from '../icons.mjs';
import {languageInfo, languageLabel} from '../language.mjs';
import {T} from '../copy.mjs';

export function listCard(item, lang, {showSection = true, index = null} = {}) {
	const t = T[lang];
	const info = languageInfo(item);
	const language = languageLabel(info, lang);
	const upstreamChinese = Boolean(item.chinesePath);
	const ownTranslation = info.kind === 'own';
	const target = lang === 'zh' && item.chinesePath && !ownTranslation ? item.chinesePath : item.detailPath;
	const readableZh = Boolean(upstreamChinese || info.kind === 'partial' || ownTranslation || item.language === 'zh');
	const summary = item.desc;
	const desc = summary ? `<span class="record__desc">${esc(summary)}</span>` : '';
	const lineage = item.group || item.parent;
	const jumps = info.kind === 'partial' ? info.translations.map(section => {
		const url = `${href(item.detailPath, lang)}?read=zh#${section.id}`;
		const label = lang === 'zh' ? `跳到「${section.title}」` : `Open “${section.original || section.title}”`;
		return `<a class="record__jump" href="${url}">${esc(label)}</a>`;
	}).join('') : '';
	const meta = [
		`<span class="record__tag record__tag--lang" data-lang="${info.kind}">${esc(language)}</span>`,
		jumps,
		showSection ? `<span class="record__tag">${esc(lang === 'zh' ? item.sectionZh : item.sectionEn)}</span>` : '',
		lineage ? `<span class="record__lineage">${esc(lineage)}</span>` : '',
		`<span class="record__path">${esc(githubPath(item.url))}</span>`,
	].filter(Boolean).join('');
	const number = index === null ? esc(initials(item.name)) : String(index + 1).padStart(3, '0');
	const aria = info.kind === 'own'
		? `${item.name}，阅读本站中文译文`
		: info.kind === 'partial'
			? `${item.name}，${language}，查看原文`
			: t.listAriaDetail(item.name);

	return `<div class="record" style="--mc:${item.color}"
   data-card${index === null ? '' : ` data-i="${index}"`}
   data-href="${href(target, lang)}"
   data-detail="${item.detailPath}"
   data-name="${esc(item.name.toLowerCase())}"
   data-section="${item.sectionSlug}" data-source="${item.hasSource}" data-chinese="${Boolean(item.chinesePath)}"
   data-readable-zh="${readableZh}"
   data-translation="${info.kind === 'own' ? info.translation.status : ''}"
   data-text="${esc(`${item.name} ${item.desc} ${item.sectionZh} ${item.sectionEn} ${language} ${lineage || ''}`.toLowerCase())}">
  <span class="record__no" aria-hidden="true">${number}</span>
  <span class="record__body">
    <span class="record__name"><a class="record__link" href="${href(target, lang)}" aria-label="${esc(aria)}">${esc(item.name)} <span class="record__arrow" aria-hidden="true">${ICONS.arrow}</span></a></span>
    ${desc}
    <span class="record__meta">${meta}</span>
  </span>
</div>`;
}

export function sectionCard(section, lang, t) {
	const code = `S-${String(section.index).padStart(2, '0')}`;
	const samples = section.items.slice(0, 3).map((item, i) => `<span class="sector__row"><i>${String(i + 1).padStart(2, '0')}</i>${esc(item.name)}</span>`).join('');
	const allies = section.allies.map(index => String(index + 1).padStart(2, '0')).join(' · ');
	return `<a class="sector" href="${href(`/c/${section.slug}/`, lang)}" style="--field-c:${section.color};--field-density:${section.density}%">
  <span class="sector__ghost" aria-hidden="true">${String(section.index).padStart(2, '0')}</span>
  <span class="sector__top"><span class="sector__code">${code}</span><span class="sector__count">${section.count} ${t.listCount}</span></span>
  <h3 class="sector__name">${esc(lang === 'zh' ? section.zh : section.name)}</h3>
  <span class="sector__en">${esc(lang === 'zh' ? section.name : section.zh)}</span>
  <span class="sector__samples">${samples}</span>
  <span class="sector__allies"><b>${t.allianceLabel}</b>${allies}</span>
  <span class="sector__bar" aria-hidden="true"><i style="width:${section.density}%"></i></span>
  <span class="sector__foot"><span class="sector__target">${lang === 'zh' ? '浏览领域' : 'ENTER ↗'}</span></span>
</a>`;
}
