import {counts} from '../catalog.mjs';
import {esc, href} from '../html.mjs';
import {ICONS} from '../icons.mjs';

const pad = n => String(n).padStart(2, '0');

export function allianceSection(lang, sections, alliances, t) {
	const SIZE = 720;
	const center = SIZE / 2;
	const ring = 260;
	const maxCount = Math.max(1, ...sections.map(section => section.count));
	const points = sections.map((section, i) => {
		const angle = -Math.PI / 2 + i / sections.length * Math.PI * 2;
		return {
			x: center + Math.cos(angle) * ring,
			y: center + Math.sin(angle) * ring,
			angle,
		};
	});

	const ticks = Array.from({length: 72}, (_, i) => {
		const angle = i / 72 * Math.PI * 2;
		const major = i % 6 === 0;
		const inner = 292;
		const outer = major ? 304 : 297;
		return `<line class="alliance-tick${major ? ' is-major' : ''}" x1="${(center + Math.cos(angle) * inner).toFixed(1)}" y1="${(center + Math.sin(angle) * inner).toFixed(1)}" x2="${(center + Math.cos(angle) * outer).toFixed(1)}" y2="${(center + Math.sin(angle) * outer).toFixed(1)}"/>`;
	}).join('');

	const warps = points.map((point, i) => {
		const x1 = center + Math.cos(point.angle) * 56;
		const y1 = center + Math.sin(point.angle) * 56;
		const x2 = center + Math.cos(point.angle) * (ring - 10);
		const y2 = center + Math.sin(point.angle) * (ring - 10);
		return `<line class="alliance-warp" data-warp="${i}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
	}).join('');

	const edges = alliances.map(([a, b]) => {
		const arcRadius = ring - 20;
		const aa = points[a].angle;
		const ab = points[b].angle;
		const delta = ((ab - aa + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
		if (Math.abs(delta) < .02) return '';
		const end = aa + delta;
		const x1 = center + Math.cos(aa) * arcRadius;
		const y1 = center + Math.sin(aa) * arcRadius;
		const x2 = center + Math.cos(end) * arcRadius;
		const y2 = center + Math.sin(end) * arcRadius;
		const largeArc = Math.abs(delta) > Math.PI ? 1 : 0;
		const sweep = delta > 0 ? 1 : 0;
		return `<path class="alliance-edge" data-edge data-a="${a}" data-b="${b}" d="M${x1.toFixed(1)} ${y1.toFixed(1)} A${arcRadius} ${arcRadius} 0 ${largeArc} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
	}).join('');

	const nodes = sections.map((section, i) => {
		const point = points[i];
		const radius = 3 + Math.sqrt(section.count / maxCount) * 5;
		const lx = center + Math.cos(point.angle) * (ring + 25);
		const ly = center + Math.sin(point.angle) * (ring + 25);
		const cos = Math.cos(point.angle);
		const anchor = cos < -.3 ? 'end' : cos > .3 ? 'start' : 'middle';
		const name = lang === 'zh' ? section.zh : section.name;
		const en = lang === 'zh' ? section.name : section.zh;
		const allyCodes = section.allies.map(index => pad(sections[index].index)).join(' · ');
		return `<a class="alliance-node" href="${href(`/c/${section.slug}/`, lang)}" data-node data-index="${i}" data-code="${pad(section.index)}" data-name="${esc(name)}" data-en="${esc(en)}" data-count="${section.count}" data-allies="${allyCodes}" aria-label="${esc(`${name} · ${section.count}`)}">
  <circle class="alliance-node__hit" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="15"/>
  <circle class="alliance-node__halo" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="14"/>
  <circle class="alliance-node__ring" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${(radius + 5).toFixed(1)}"/>
  <circle class="alliance-node__dot" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="${radius.toFixed(1)}"/>
  <text class="alliance-node__code" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle">${pad(section.index)}</text>
</a>`;
	}).join('');

	const hex = Array.from({length: 6}, (_, k) => {
		const angle = -Math.PI / 2 + k * Math.PI / 3;
		return `${(center + Math.cos(angle) * 28).toFixed(1)},${(center + Math.sin(angle) * 28).toFixed(1)}`;
	}).join(' ');
	const first = sections[0];
	const firstAllies = first.allies.map(index => pad(sections[index].index)).join(' · ');
	const name = lang === 'zh' ? first.zh : first.name;
	const en = lang === 'zh' ? first.name : first.zh;

	const svg = `<svg class="alliance-map" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="${esc(lang === 'zh' ? '领域盟约图' : 'Sector alliance map')}">
  <defs>
    <radialGradient id="alliance-core-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="currentColor" stop-opacity=".32"/>
      <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle class="alliance-halo" cx="${center}" cy="${center}" r="${ring + 62}"/>
  <circle class="alliance-ring" cx="${center}" cy="${center}" r="${ring + 40}"/>
  <circle class="alliance-ring alliance-ring--inner" cx="${center}" cy="${center}" r="${ring - 26}"/>
  <g class="alliance-ticks">${ticks}</g>
  <g class="alliance-axis">
    <line x1="${center - ring + 12}" y1="${center}" x2="${center + ring - 12}" y2="${center}"/>
    <line x1="${center}" y1="${center - ring + 12}" x2="${center}" y2="${center + ring - 12}"/>
  </g>
  <g class="alliance-warps">${warps}</g>
  <g class="alliance-edges">${edges}</g>
  <g class="alliance-core">
    <circle class="alliance-core__glow" cx="${center}" cy="${center}" r="104"/>
    <circle class="alliance-core__disc" cx="${center}" cy="${center}" r="46"/>
    <circle class="alliance-core__ring" cx="${center}" cy="${center}" r="37"/>
    <polygon class="alliance-core__hex" points="${hex}"/>
    <text class="alliance-core__value" x="${center}" y="${center + 1}">${counts.sections}</text>
    <text class="alliance-core__label" x="${center}" y="${center + 17}">SECTORS</text>
  </g>
  <g class="alliance-nodes">${nodes}</g>
</svg>`;

	return `<section class="alliance container" id="alliance" aria-label="ALLIANCE WEB">
  <div class="alliance__panel panel" data-alliance>
    <div class="alliance__copy">
      <p class="alliance__number">${counts.alliances}<span>TREATIES</span></p>
      <div class="alliance__readout" aria-live="polite">
        <span class="alliance__readout-code" data-alliance-code>${pad(first.index)}</span>
        <span class="alliance__readout-name"><strong data-alliance-name>${esc(name)}</strong><small data-alliance-en>${esc(en)}</small></span>
        <span class="alliance__readout-count"><b data-alliance-count>${first.count}</b>LISTS</span>
        <span class="alliance__readout-allies"><b>${t.allianceLabel}</b><span data-alliance-allies>${firstAllies}</span></span>
        <a class="alliance__readout-link" data-alliance-link href="${href(`/c/${first.slug}/`, lang)}">${t.allianceOpen} ${ICONS.arrow}</a>
      </div>
    </div>
    <div class="alliance__map">${svg}</div>
  </div>
</section>`;
}
