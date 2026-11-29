import {esc, href} from '../html.mjs';

const pad = n => String(n).padStart(2, '0');

export function probePanel(sections, lang) {
	const first = sections[0];
	const name = lang === 'zh' ? first.zh : first.name;
	const samples = first.items.slice(0, 2).map(item => item.name);
	const label = lang === 'zh' ? '盟约' : 'ALLIANCE';
	const allies = first.allies.map(index => {
		const ally = sections[index];
		return `<a href="${href(`/c/${ally.slug}/`, lang)}">${pad(ally.index)} ${esc(lang === 'zh' ? ally.zh : ally.name)}</a>`;
	}).join('');

	return `<div class="masthead__probe">
  <aside class="signal-panel" data-signal-panel aria-label="SECTOR DOSSIER">
    <div class="probe-head">
      <span>SECTOR <b data-probe-code>${pad(first.index)}</b> / ${sections.length}</span>
    </div>
    <a class="probe-open" data-probe-link href="${href(`/c/${first.slug}/`, lang)}"><strong data-probe-name>${esc(name)}</strong><span aria-hidden="true">↗</span></a>
    <div class="probe-meta"><b data-probe-count>${first.count}</b><span>LISTS</span></div>
    <ul class="probe-list" data-probe-samples aria-live="polite">${samples.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
    <div class="probe-allies"><b>${label}</b><span data-probe-ally-list>${allies}</span></div>
  </aside>
</div>`;
}
