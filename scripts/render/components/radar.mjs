import {counts} from '../catalog.mjs';
import {esc, href} from '../html.mjs';
import {ICONS} from '../icons.mjs';

function fieldData(lang, sections) {
	return sections.map(section => ({
		code: String(section.index).padStart(2, '0'),
		name: lang === 'zh' ? section.zh : section.name,
		en: lang === 'zh' ? section.name : section.zh,
		count: section.count,
		href: href(`/c/${section.slug}/`, lang),
		samples: section.items.slice(0, 2).map(item => item.name),
		allies: section.allies.map(index => {
			const ally = sections[index];
			return {
				index,
				code: String(ally.index).padStart(2, '0'),
				name: lang === 'zh' ? ally.zh : ally.name,
				href: href(`/c/${ally.slug}/`, lang),
			};
		}),
	}));
}

export function radarCanvas(lang, sections) {
	const fields = fieldData(lang, sections);
	return `<div class="masthead__radar-wrap" aria-hidden="true">
    <canvas class="masthead__radar" data-radar data-fields="${esc(JSON.stringify(fields))}"></canvas>
  </div>
  <span class="masthead__hint" data-radar-hint hidden></span>`;
}

export function radarHud(lang, t, sections) {
	const fields = fieldData(lang, sections);
	const selected = fields[0];

	return `<aside class="signal-hud panel" aria-label="${esc(t.radarAria)}" data-radar-hud>
  <div class="panel__bar">
    <span class="panel__id">SECTOR READOUT</span>
  </div>
  <div class="signal-hud__body" aria-live="polite">
    <div class="readout__cell readout__cell--id">
      <span class="readout__label">${t.radarField}</span>
      <strong data-radar-code>${selected.code}</strong>
    </div>
    <div class="readout__cell readout__cell--name">
      <span class="readout__label">${t.radarSector}</span>
      <strong data-radar-name>${esc(selected.name)}</strong>
      <small data-radar-en>${esc(selected.en)}</small>
    </div>
    <div class="readout__cell readout__cell--count">
      <span class="readout__label">${t.radarListings}</span>
      <strong data-radar-count>${selected.count}</strong>
    </div>
    <p class="readout__samples" data-radar-samples>${esc(selected.samples.join(' · '))}</p>
    <a class="readout__link" href="${selected.href}" data-radar-link>${t.radarOpen} ${ICONS.arrow}</a>
    <div class="readout__allies">
      <span class="readout__allies-label">${t.allianceLabel}</span>
      <span class="readout__allies-list" data-radar-ally-list>${selected.allies.map(ally => `<a href="${ally.href}">${ally.code} ${esc(ally.name)}</a>`).join('<i aria-hidden="true">·</i>')}</span>
    </div>
  </div>
  <div class="signal-hud__controls">
    <label class="controls__label" for="radar-field">SECTOR</label>
    <select id="radar-field" class="select" data-radar-field>
      ${fields.map(field => `<option value="${field.href}">${esc(`${field.code} · ${field.name}`)}</option>`).join('')}
    </select>
  </div>
  <div class="signal-hud__meta">
    <span>${sections.length} SECTORS</span>
    <span>${counts.alliances} ALLIANCES</span>
    <span>CC0</span>
  </div>
</aside>`;
}
