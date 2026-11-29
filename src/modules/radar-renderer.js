import {BREATH_MS, TAU, tempo} from './tempo.js';

/* An armillary emitter at the center of five data-bearing planetary orbits. */
export function createFieldMapRenderer(canvas, fields, {centerEl = null, terminalEl = null} = {}) {
	const context = canvas.getContext('2d');
	if (!context) return null;

	const total = fields.length;
	const step = TAU / total;
	const base = -Math.PI / 2;
	const maxCount = Math.max(1, ...fields.map(field => field.count));
	const seed = n => {
		const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	/* One tempo under every ambient pulse: armillary ring, core halo,
	   planet halos and treaty envoys all breathe together. */
	const breathAt = time => .5 - .5 * Math.cos(tempo(time));
	const ringAngleAt = time => tempo(time, 6);
	const fieldScaleAt = time => 1 + .018 * breathAt(time);

	function chartPoint(x, y, time) {
		const scale = fieldScaleAt(time);
		return {x: (x - centerX) / scale, y: (y - centerY) / scale};
	}

	/* Orbit periods are counted in breaths of the shared tempo. */
	const ORBITS = [
		{rx: .52, ry: .335, period: 6, dir: 1},
		{rx: .74, ry: .435, period: 8, dir: -1},
		{rx: .98, ry: .535, period: 10, dir: 1},
		{rx: 1.24, ry: .635, period: 12, dir: -1},
		{rx: 1.52, ry: .76, period: 16, dir: 1},
	];
	const GROUP_SIZES = ORBITS.map((_, k) => Math.floor(total / ORBITS.length) + (k >= ORBITS.length - total % ORBITS.length ? 1 : 0));
	const pad = n => String(n).padStart(2, '0');

	/* Largest sectors ride the outer orbits, small ones stay near the sun. */
	const ranked = fields.map((_, i) => i).sort((a, b) => fields[b].count - fields[a].count || a - b);
	const groups = [[], [], [], [], []];
	let cursor = 0;
	for (let k = GROUP_SIZES.length - 1; k >= 0; k--) {
		groups[k] = ranked.slice(cursor, cursor + GROUP_SIZES[k]).sort((a, b) => a - b);
		cursor += GROUP_SIZES[k];
	}

	const planets = [];
	groups.forEach((group, orbit) => {
		group.forEach((fieldIndex, j) => {
			const strength = Math.sqrt(fields[fieldIndex].count / maxCount);
			const size = 4 + strength * 8.5;
			const moonCount = strength >= .75 ? 2 : strength >= .45 ? 1 : 0;
			const angle0 = fieldIndex === 0
				? .9
				: (j / group.length) * TAU + orbit * .62 + (seed(fieldIndex * 11 + 3) - .5) * .16;
			planets.push({
				fieldIndex,
				orbit,
				strength,
				size,
				angle0,
				speed: ORBITS[orbit].dir * TAU / (BREATH_MS * ORBITS[orbit].period),
				moons: Array.from({length: moonCount}, (_, m) => ({
					radius: size + 8 + m * 6,
					phase: seed(fieldIndex * 17 + m * 7 + 5) * TAU,
					speed: (m % 2 ? -1 : 1) * TAU / (BREATH_MS * (m ? 1 : .5)),
					size: .9 + seed(fieldIndex * 23 + m * 13) * .8,
				})),
			});
		});
	});
	const planetByField = new Map(planets.map(planet => [planet.fieldIndex, planet]));
	const orbitSignals = ORBITS.map((spec, k) => Array.from({length: 3}, (_, s) => ({
		phase: seed(k * 29 + s * 7 + 2) * TAU,
		speed: (s % 2 ? -1 : 1) * TAU / (BREATH_MS * (4 + k + s)),
		red: seed(k * 31 + s * 13 + 5) > .82,
	})));
	const fitLabel = (text, max) => {
		const value = text || '';
		return value.length > max ? `${value.slice(0, max - 1)}…` : value;
	};
	const fitWidth = (text, font, maxWidth) => {
		const value = text || '';
		context.font = font;
		if (!value || context.measureText(value).width <= maxWidth) return value;
		let end = value.length;
		while (end > 1 && context.measureText(`${value.slice(0, end)}…`).width > maxWidth) end -= 1;
		return `${value.slice(0, end)}…`;
	};
	const infoPackets = ORBITS.map((spec, k) => {
		const samples = [];
		const orbitPlanets = planets.filter(planet => planet.orbit === k);
		for (const planet of orbitPlanets) {
			const field = fields[planet.fieldIndex];
			for (const sample of field.samples || []) {
				if (sample && !samples.includes(sample)) samples.push(sample);
			}
		}
		if (!samples.length && orbitPlanets.length) samples.push(fields[orbitPlanets[0].fieldIndex].name);
		return {
			samples,
			phase: seed(k * 41 + 7) * TAU,
			speed: (k % 2 ? -1 : 1) * TAU / (BREATH_MS * (5 + k)),
			red: k === 2,
		};
	});
	const belts = [
		{base: 4, count: 96, from: 1.01, to: 1.1, speed: TAU / (BREATH_MS * 32)},
		{base: 3, count: 130, from: 1.03, to: 1.15, speed: TAU / (BREATH_MS * 24)},
		{base: 1, count: 60, from: 1.04, to: 1.16, speed: -TAU / (BREATH_MS * 16)},
	].map((spec, b) => ({
		...spec,
		grains: Array.from({length: spec.count}, (_, i) => {
			const s = b * 1000 + i;
			return {
				angle: seed(s * 3 + 1) * TAU,
				distance: spec.from + seed(s * 7 + 3) * (spec.to - spec.from),
				size: .8 + seed(s * 11 + 5) * 1,
				alpha: .2 + seed(s * 13 + 7) * .34,
				phase: seed(s * 17 + 9) * TAU,
				red: seed(s * 19 + 11) > .9,
			};
		}),
	}));
	const allianceEdges = [];
	{
		const seen = new Set();
		fields.forEach((field, i) => {
			for (const ally of field.allies || []) {
				const j = ally.index;
				if (j === undefined || j === i) continue;
				const a = Math.min(i, j);
				const b = Math.max(i, j);
				const key = `${a}:${b}`;
				if (seen.has(key)) continue;
				seen.add(key);
				allianceEdges.push({a, b, seed: seed(a * 37 + b * 11 + 5)});
			}
		});
	}

	let width = 0;
	let height = 0;
	let pixelRatio = 1;
	let centerX = 0;
	let centerY = 0;
	let radius = 0;
	let screenRadius = 0;
	let coreRadius = 0;
	let railY = 0;
	let tetherX = 0;
	let tetherY = 0;
	let tetherVisible = false;
	let orbits = ORBITS.map(spec => ({...spec, rx: 0, ry: 0}));
	let mesh = null;
	let meshBleed = 0;
	let dial = null;
	const planetFaces = new Map();
	let lastHover = -1;
	let lastSelected = 0;
	let hoverAt = -1e9;
	let selectAt = -1e9;
	let manualPulse = null;
	let ripples = [];
	let lastTime = 0;

	const dark = () => document.documentElement.dataset.theme !== 'light';

	const palette = () => (dark() ? {
		line: 'rgba(242, 239, 231, .16)',
		lineStrong: 'rgba(242, 239, 231, .3)',
		tick: 'rgba(242, 239, 231, .5)',
		labelHot: '#f2efe7',
		blue: '#b9b2a2',
		red: '#e04a32',
		ice: '#d9d3c3',
		amber: '#c19b69',
		ground: '#100f0d',
		copper: '#d7bd92',
		ink: '#f2efe7',
		star: 'rgba(230, 225, 210, .45)',
		glow: '217, 211, 195',
		tagBg: 'rgba(10, 9, 8, .9)',
	} : {
		line: 'rgba(21, 19, 15, .2)',
		lineStrong: 'rgba(21, 19, 15, .36)',
		tick: 'rgba(21, 19, 15, .5)',
		labelHot: '#15130f',
		blue: '#5f5a4e',
		red: '#bf3a23',
		ice: '#2b2822',
		amber: '#84623e',
		ground: '#f3eee2',
		copper: '#694b32',
		ink: '#15130f',
		star: 'rgba(90, 84, 72, .42)',
		glow: '90, 84, 72',
		tagBg: 'rgba(251, 249, 243, .9)',
	});

	const sectorAt = angle => {
		const norm = (angle - base + TAU * 8) % TAU;
		return Math.min(total - 1, Math.floor(norm / TAU * total));
	};
	const planetPoint = (planet, time) => {
		const angle = planet.angle0 + time * planet.speed;
		const orbit = orbits[planet.orbit];
		return {
			angle,
			x: Math.cos(angle) * orbit.rx,
			y: Math.sin(angle) * orbit.ry,
		};
	};

	// Size the chart from the visible field, independently of the dial and its hit targets.
	function drawGraticule(surface, paint) {
		const pole = screenRadius * 1.35;
		const degree = Math.PI / 180;
		const gridDegrees = 5;
		const spacing = pole * gridDegrees * degree;
		const extent = Math.ceil(screenRadius / spacing) + 1;
		surface.save();
		surface.rotate(.23);
		surface.translate(0, pole);

		// A shallow band follows the primary parallel all the way across the viewport.
		const wash = surface.createRadialGradient(0, 0, pole * .80, 0, 0, pole * 1.12);
		wash.addColorStop(0, `rgba(${paint.glow}, 0)`);
		wash.addColorStop(.615, `rgba(${paint.glow}, .035)`);
		wash.addColorStop(.625, `rgba(${paint.glow}, .055)`);
		wash.addColorStop(.635, `rgba(${paint.glow}, .025)`);
		wash.addColorStop(1, `rgba(${paint.glow}, 0)`);
		surface.fillStyle = wash;
		surface.fillRect(-pole, -pole - screenRadius, pole * 2, screenRadius * 2);

		for (let i = -extent; i <= extent; i++) {
			const distance = pole + i * spacing;
			const angle = -Math.PI / 2 + i * gridDegrees * degree;
			surface.beginPath();
			surface.arc(0, 0, distance, -Math.PI, 0);
			surface.moveTo(Math.cos(angle) * (pole - screenRadius), Math.sin(angle) * (pole - screenRadius));
			surface.lineTo(Math.cos(angle) * (pole + screenRadius), Math.sin(angle) * (pole + screenRadius));
			surface.strokeStyle = i === 0 ? paint.ice : paint.blue;
			surface.lineWidth = i === 0 ? 1.1 : .8;
			surface.globalAlpha = i === 0 ? .45 : i % 2 === 0 ? .19 : .1;
			surface.stroke();
		}

		// Graduation marks follow the arc normal. Labels measure angle from the core.
		surface.font = '500 10px ui-monospace, monospace';
		surface.textAlign = 'center';
		surface.textBaseline = 'middle';
		for (let bearing = -64; bearing <= 64; bearing++) {
			if (Math.abs(bearing) * degree * pole < coreRadius * 1.22) continue;
			const major = bearing % (gridDegrees * 2) === 0;
			surface.save();
			surface.rotate(bearing * degree);
			surface.strokeStyle = paint.ice;
			surface.globalAlpha = major ? .8 : .4;
			surface.beginPath();
			surface.moveTo(0, -pole);
			surface.lineTo(0, -pole - (major ? 9 : 3));
			surface.stroke();
			if (major) {
				surface.fillStyle = paint.ice;
				surface.fillText(`${bearing > 0 ? '+' : '−'}${Math.abs(bearing)}°`, 0, -pole - 19);
			}
			surface.restore();
		}
		surface.restore();
	}

	function drawEcliptic(surface, paint) {
		const rx = radius * 1.24;
		const ry = radius * .46;
		surface.save();
		surface.rotate(-.38);

		surface.beginPath();
		surface.ellipse(0, 0, rx * 1.055, ry * 1.12, 0, 0, TAU);
		surface.strokeStyle = paint.amber;
		surface.globalAlpha = .16;
		surface.lineWidth = .8;
		surface.stroke();

		surface.beginPath();
		surface.ellipse(0, 0, rx, ry, 0, 0, TAU);
		surface.strokeStyle = paint.amber;
		surface.globalAlpha = .3;
		surface.lineWidth = 1.1;
		surface.setLineDash([9, 13]);
		surface.stroke();
		surface.setLineDash([]);

		/* degree beads along the ecliptic */
		surface.fillStyle = paint.amber;
		for (let i = 0; i < 36; i++) {
			const angle = i / 36 * TAU;
			const long = i % 3 === 0;
			const px = Math.cos(angle) * rx;
			const py = Math.sin(angle) * ry;
			surface.globalAlpha = long ? .5 : .28;
			surface.fillRect(px - (long ? 1 : .6), py - (long ? 1 : .6), long ? 2 : 1.2, long ? 2 : 1.2);
		}

		/* four hour nodes carry the coordinate ring */
		surface.font = '500 8px ui-monospace, monospace';
		surface.textAlign = 'center';
		surface.textBaseline = 'middle';
		for (let i = 0; i < 4; i++) {
			const angle = i / 4 * TAU;
			const px = Math.cos(angle) * rx;
			const py = Math.sin(angle) * ry;
			surface.save();
			surface.translate(px, py);
			surface.rotate(.38);
			surface.globalAlpha = .55;
			surface.fillStyle = paint.amber;
			surface.fillRect(-2.2, -2.2, 4.4, 4.4);
			surface.globalAlpha = .42;
			surface.fillStyle = paint.amber;
			surface.fillText(`${pad(i * 6)}h`, 0, 14);
			surface.restore();
		}
		surface.globalAlpha = 1;
		surface.restore();
	}


	function drawRipples(time, paint) {
		ripples = ripples.filter(ripple => time - ripple.start < 1900);
		for (const ripple of ripples) {
			const progress = (time - ripple.start) / 1900;
			const radius = progress * screenRadius * .72;
			const fade = 1 - progress;
			for (const [offset, alpha, lineWidth] of [[0, .3, 1.4], [-24, .16, 1], [26, .12, 1]]) {
				const r = radius + offset;
				if (r <= 0) continue;
				context.beginPath();
				context.arc(ripple.x, ripple.y, r, 0, TAU);
				context.strokeStyle = paint.amber;
				context.globalAlpha = alpha * fade;
				context.lineWidth = lineWidth;
				context.stroke();
			}
			for (let k = 0; k < 12; k++) {
				const angle = k / 12 * TAU;
				const inner = radius - 3;
				const outer = radius + 3;
				context.beginPath();
				context.moveTo(ripple.x + Math.cos(angle) * inner, ripple.y + Math.sin(angle) * inner);
				context.lineTo(ripple.x + Math.cos(angle) * outer, ripple.y + Math.sin(angle) * outer);
				context.strokeStyle = paint.ice;
				context.globalAlpha = .2 * fade;
				context.lineWidth = 1;
				context.stroke();
			}
		}
		context.globalAlpha = 1;
	}

	function buildMesh() {
		const offscreen = document.createElement('canvas');
		// The off-screen origin pans the cached plate slightly right on each breath.
		meshBleed = Math.ceil(Math.max(0, -centerX) * (fieldScaleAt(BREATH_MS / 2) - 1)) + 1;
		offscreen.width = Math.ceil((width + meshBleed) * pixelRatio);
		offscreen.height = canvas.height;
		const surface = offscreen.getContext('2d');
		const paint = palette();
		surface.setTransform(pixelRatio, 0, 0, pixelRatio, meshBleed * pixelRatio, 0);
		surface.clearRect(0, 0, width, height);

		for (let i = 0; i < 280; i++) {
			const x = seed(i + 1) * width;
			const y = seed(i + 77) * height;
			const bright = seed(i + 401);
			surface.globalAlpha = .07 + bright * .5;
			surface.fillStyle = i % 19 === 0 ? paint.amber : paint.star;
			const size = i % 13 === 0 ? 1.5 : i % 7 === 0 ? 1.1 : .7;
			surface.fillRect(x, y, size, size);
		}
		surface.globalAlpha = 1;

		surface.save();
		surface.translate(centerX, centerY);

		const nebula = surface.createRadialGradient(0, 0, coreRadius * .4, 0, 0, screenRadius * .8);
		nebula.addColorStop(0, `rgba(${paint.glow}, .055)`);
		nebula.addColorStop(.42, `rgba(${paint.glow}, .035)`);
		nebula.addColorStop(1, `rgba(${paint.glow}, 0)`);
		surface.fillStyle = nebula;
		surface.fillRect(-centerX - meshBleed, -centerY, width + meshBleed, height);

		drawGraticule(surface, paint);
		drawEcliptic(surface, paint);

		/* orbital paths and their graduations */
		for (let k = 0; k < orbits.length; k++) {
			const orbit = orbits[k];
			surface.beginPath();
			surface.ellipse(0, 0, orbit.rx, orbit.ry, 0, 0, TAU);
			surface.strokeStyle = k === orbits.length - 1 ? paint.lineStrong : paint.line;
			surface.lineWidth = k === orbits.length - 1 ? 1.35 : 1;
			surface.stroke();

			for (let i = 0; i < 36; i++) {
				const angle = i / 36 * TAU;
				const long = i % 6 === 0;
				const px = Math.cos(angle) * orbit.rx;
				const py = Math.sin(angle) * orbit.ry;
				const tx = -Math.sin(angle) * orbit.rx;
				const ty = Math.cos(angle) * orbit.ry;
				const length = Math.hypot(tx, ty) || 1;
				const nx = -ty / length;
				const ny = tx / length;
				const tick = long ? 5 : 2.4;
				surface.beginPath();
				surface.moveTo(px - nx * tick, py - ny * tick);
				surface.lineTo(px + nx * tick, py + ny * tick);
				surface.strokeStyle = long ? paint.tick : paint.lineStrong;
				surface.globalAlpha = long ? .7 : .45;
				surface.lineWidth = long ? 1.5 : 1;
				surface.stroke();
			}

			for (const vertex of [0, Math.PI / 2, Math.PI]) {
				const px = Math.cos(vertex) * orbit.rx;
				const py = Math.sin(vertex) * orbit.ry;
				surface.beginPath();
				surface.moveTo(px - 3, py);
				surface.lineTo(px + 3, py);
				surface.moveTo(px, py - 3);
				surface.lineTo(px, py + 3);
				surface.strokeStyle = paint.lineStrong;
				surface.globalAlpha = .55;
				surface.lineWidth = 1.3;
				surface.stroke();
			}
			surface.globalAlpha = 1;
		}

		/* armillary limb: a grand graduated ring beyond the outer orbit */
		const limb = orbits[orbits.length - 1];
		const limbRx = limb.rx * 1.045;
		const limbRy = limb.ry * 1.045;
		// A single direction of light runs across the engraved brass scale.
		const brass = surface.createLinearGradient(0, limbRy, limbRx, -limbRy * .25);
		brass.addColorStop(0, paint.amber);
		brass.addColorStop(.34, paint.copper);
		brass.addColorStop(.56, paint.blue);
		brass.addColorStop(.84, paint.copper);
		brass.addColorStop(1, paint.ice);
		surface.beginPath();
		surface.ellipse(0, 0, limbRx, limbRy, 0, 0, TAU);
		surface.ellipse(0, 0, limbRx * .982, limbRy * .982, 0, 0, TAU);
		surface.fillStyle = brass;
		surface.globalAlpha = .12;
		surface.fill('evenodd');
		for (const [scale, alpha, width] of [[1, .86, 1.8], [.982, .44, .85]]) {
			surface.beginPath();
			surface.ellipse(0, 0, limbRx * scale, limbRy * scale, 0, 0, TAU);
			surface.strokeStyle = brass;
			surface.globalAlpha = alpha;
			surface.lineWidth = width;
			surface.stroke();
		}
		surface.setLineDash([2, 10]);
		for (let i = 0; i < 12; i++) {
			const angle = i / 12 * TAU - Math.PI / 2;
			surface.beginPath();
			surface.moveTo(Math.cos(angle) * coreRadius * 1.1, Math.sin(angle) * coreRadius * 1.1);
			surface.lineTo(Math.cos(angle) * limbRx * .982, Math.sin(angle) * limbRy * .982);
			surface.strokeStyle = paint.blue;
			surface.globalAlpha = .13;
			surface.lineWidth = 1.1;
			surface.stroke();
		}
		surface.setLineDash([]);
		for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
			const x = Math.cos(angle) * limbRx;
			const y = Math.sin(angle) * limbRy;
			surface.save();
			surface.translate(x, y);
			surface.rotate(Math.PI / 4);
			surface.fillStyle = paint.amber;
			surface.globalAlpha = .65;
			surface.fillRect(-2.6, -2.6, 5.2, 5.2);
			surface.restore();
		}
		surface.globalAlpha = 1;

		surface.restore();
		mesh = offscreen;
	}

	function drawPulse(x, y, color, size, alpha) {
		context.globalAlpha = alpha;
		context.fillStyle = color;
		context.beginPath();
		context.arc(x, y, size, 0, TAU);
		context.fill();
		context.globalAlpha = 1;
	}

	// Curved burin cuts follow a sphere. Their spacing narrows towards its shaded limb.
	function engraveSphere(face, r, metal, ground, cuts) {
		face.save();
		face.rotate(-.48);
		face.beginPath();
		face.arc(0, 0, r, 0, TAU);
		const light = face.createRadialGradient(-r * .48, -r * .54, 0, 0, 0, r * 1.1);
		light.addColorStop(0, metal);
		light.addColorStop(.55, ground);
		light.addColorStop(1, ground);
		face.fillStyle = light;
		face.fill();
		face.clip();
		face.strokeStyle = metal;
		for (let i = 0; i <= cuts; i++) {
			const longitude = Math.PI * i / cuts;
			const x = r * Math.cos(longitude);
			face.beginPath();
			face.moveTo(0, -r);
			face.bezierCurveTo(x * 1.34, -r * .92, x * 1.34, r * .92, 0, r);
			face.lineWidth = r > 20 ? .65 + .65 * i / cuts : .75;
			face.globalAlpha = .24 + .63 * i / cuts;
			face.stroke();
		}
		face.restore();
		face.beginPath();
		face.arc(0, 0, r, 0, TAU);
		face.strokeStyle = metal;
		face.lineWidth = .85;
		face.stroke();
		face.beginPath();
		face.arc(0, 0, r - .5, Math.PI * 1.03, Math.PI * 1.59);
		face.lineWidth = 1.2;
		face.stroke();
	}

	function planetFace(planet, color, paint) {
		const key = planet.fieldIndex + color;
		if (planetFaces.has(key)) return planetFaces.get(key);
		const face = document.createElement('canvas');
		const side = Math.ceil((planet.size + 1) * 2 * pixelRatio);
		face.width = face.height = side;
		const ctx = face.getContext('2d');
		ctx.setTransform(pixelRatio, 0, 0, pixelRatio, side / 2, side / 2);
		engraveSphere(ctx, planet.size, color, paint.ground, Math.ceil(planet.size));
		planetFaces.set(key, face);
		return face;
	}

	// Cache the calibrated face at the same pixel density as the main canvas.
	function buildDial() {
		const paint = palette();
		const side = Math.ceil(coreRadius * 2.22 * pixelRatio);
		dial = document.createElement('canvas');
		dial.width = dial.height = side;
		const face = dial.getContext('2d');
		face.setTransform(pixelRatio, 0, 0, pixelRatio, side / 2, side / 2);
		// The fixed sector register stays at the same radius as its hit targets.
		const compact = coreRadius < 70;
		for (let i = 0; i < total; i++) {
			const start = base + i * step;
			// The length of each engraved arc encodes the field's list count.
			face.beginPath();
			face.arc(0, 0, coreRadius * .951, start + step * .09,
				start + step * (.09 + .8 * fields[i].count / maxCount));
			face.lineWidth = Math.max(1, coreRadius * .012);
			face.strokeStyle = paint.ice;
			face.globalAlpha = .46;
			face.stroke();
			face.strokeStyle = paint.blue;
			face.globalAlpha = .68;
			face.lineWidth = 1;
			for (let j = 0; j < (compact ? 1 : 3); j++) {
				const angle = start + j * step / 3;
				face.beginPath();
				const inner = coreRadius * (j === 0 ? .907 : .976);
				face.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
				face.lineTo(Math.cos(angle) * coreRadius, Math.sin(angle) * coreRadius);
				face.stroke();
			}
		}
	}

	/* Pointer scans the chart: the nearest celestial meridian and
	   parallel light up, with a faint snap line to their intersection. */
	function drawScanGrid(paint, pointer) {
		const {x: dx, y: dy} = pointer;
		const pole = screenRadius * 1.35;
		const degree = Math.PI / 180;
		const cosR = Math.cos(.23);
		const sinR = Math.sin(.23);
		const rx = dx * cosR + dy * sinR;
		const ry = -dx * sinR + dy * cosR;
		const gx = rx;
		const gy = ry - pole;
		const radius = Math.hypot(gx, gy);
		if (radius < 1) return;
		const bearing = Math.atan2(gy, gx);
		const gridAngle = -Math.PI / 2 + Math.round((bearing + Math.PI / 2) / (5 * degree)) * 5 * degree;
		const spacing = pole * 5 * degree;
		const parallelRadius = pole + Math.round((radius - pole) / spacing) * spacing;
		if (parallelRadius <= 0) return;
		context.save();
		context.rotate(.23);
		context.translate(0, pole);
		context.beginPath();
		context.moveTo(Math.cos(gridAngle) * (pole - screenRadius), Math.sin(gridAngle) * (pole - screenRadius));
		context.lineTo(Math.cos(gridAngle) * (pole + screenRadius), Math.sin(gridAngle) * (pole + screenRadius));
		context.strokeStyle = paint.amber;
		context.globalAlpha = .28;
		context.lineWidth = 1.2;
		context.stroke();
		context.beginPath();
		context.arc(0, 0, parallelRadius, -Math.PI, 0);
		context.strokeStyle = paint.ice;
		context.globalAlpha = .18;
		context.lineWidth = 1.1;
		context.stroke();
		const ix = Math.cos(gridAngle) * parallelRadius;
		const iy = Math.sin(gridAngle) * parallelRadius;
		context.beginPath();
		context.moveTo(gx, gy);
		context.lineTo(ix, iy);
		context.setLineDash([2, 5]);
		context.strokeStyle = paint.amber;
		context.globalAlpha = .18;
		context.lineWidth = 1;
		context.stroke();
		context.setLineDash([]);
		context.beginPath();
		context.arc(ix, iy, 2.4, 0, TAU);
		context.fillStyle = paint.amber;
		context.globalAlpha = .85;
		context.fill();
		context.restore();
		context.globalAlpha = 1;
	}

	function drawArmillaryLight(time, paint) {
		const limb = orbits[orbits.length - 1];
		const rx = limb.rx * 1.045;
		const ry = limb.ry * 1.045;
		/* one revolution every ten breaths, so the sky turns in the same tempo */
		const angle = .32 + tempo(time, 10);
		const tail = .065;
		for (let i = 0; i < 18; i++) {
			const a0 = angle - tail * (i + 1) / 18;
			const a1 = angle - tail * i / 18;
			context.beginPath();
			context.ellipse(0, 0, rx, ry, 0, a0, a1);
			context.strokeStyle = i === 0 ? paint.amber : paint.ice;
			context.globalAlpha = .38 * (1 - i / 18);
			context.lineWidth = 2;
			context.stroke();
		}
		context.beginPath();
		context.arc(Math.cos(angle) * rx, Math.sin(angle) * ry, 2.4, 0, TAU);
		context.fillStyle = paint.amber;
		context.globalAlpha = .9;
		context.fill();
		context.globalAlpha = 1;
	}

	/* The outer graduation turns with the inner dial, so both scales read together. */
	function drawLimbScale(time, paint) {
		const limb = orbits[orbits.length - 1];
		if (!limb) return;
		const angle = ringAngleAt(time);
		const breathe = .9 + .1 * breathAt(time);
		const limbRx = limb.rx * 1.045;
		const limbRy = limb.ry * 1.045;
		for (let i = 0; i < 180; i++) {
			const a = i / 180 * TAU + angle;
			const major = i % 15 === 0;
			const inner = 1 - (major ? .018 : .009);
			context.beginPath();
			context.moveTo(Math.cos(a) * limbRx * inner, Math.sin(a) * limbRy * inner);
			context.lineTo(Math.cos(a) * limbRx, Math.sin(a) * limbRy);
			context.strokeStyle = major ? paint.ink : paint.copper;
			context.globalAlpha = (major ? .84 : .46) * breathe;
			context.lineWidth = major ? 1.6 : .9;
			context.stroke();
		}
		context.globalAlpha = 1;
	}

	/* The sector span is read on the outermost limb; the inner armillary stays decorative. */
	function drawLimbRegister(time, paint, selected, hovered) {
		const limb = orbits[orbits.length - 1];
		if (!limb) return;
		const spin = ringAngleAt(time);
		const rx = limb.rx * 1.045;
		const ry = limb.ry * 1.045;
		for (const index of [hovered, selected]) {
			if (index < 0) continue;
			const active = index === selected;
			const start = base + index * step + step * .08 + spin;
			const end = base + index * step + step * .92 + spin;
			const mid = (start + end) / 2;
			const color = active ? paint.red : paint.ink;
			const lw = Math.max(1.6, rx * (active ? .0032 : .0018));
			context.save();
			context.lineCap = 'round';
			context.beginPath();
			context.ellipse(0, 0, rx, ry, 0, start, end);
			context.strokeStyle = color;
			context.globalAlpha = active ? .9 : .48;
			context.lineWidth = lw;
			if (active) {
				context.shadowBlur = Math.max(6, rx * .012);
				context.shadowColor = paint.red;
			}
			context.stroke();
			context.shadowBlur = 0;
			context.globalAlpha = active ? .55 : .3;
			context.lineWidth = 1;
			for (const a of [start, end]) {
				context.beginPath();
				context.moveTo(Math.cos(a) * rx * .982, Math.sin(a) * ry * .982);
				context.lineTo(Math.cos(a) * rx * 1.004, Math.sin(a) * ry * 1.004);
				context.stroke();
			}
			const bx = Math.cos(mid) * rx * 1.012;
			const by = Math.sin(mid) * ry * 1.012;
			context.save();
			context.translate(bx, by);
			context.rotate(Math.PI / 4);
			context.fillStyle = color;
			context.globalAlpha = active ? .95 : .55;
			const size = Math.max(1.8, rx * (active ? .0028 : .0018));
			context.fillRect(-size, -size, size * 2, size * 2);
			context.restore();
			context.restore();
		}
	}

	// Project each hoop onto the chart and split it at the two points of zero depth.
	// This lets the near half pass in front of the emitter while the far half recedes.
	const hoops = [
		{radius: .98, tilt: .10, phase: .48, turns: 7},
		{radius: .85, tilt: 1.24, phase: 2.2, turns: -5},
		{radius: .74, tilt: -.65, phase: -.82, turns: 4},
	];

	function projectHoop(hoop, time) {
		const yaw = hoop.phase + tempo(time, hoop.turns);
		const c = Math.cos(yaw), s = Math.sin(yaw);
		const tilt = Math.sin(hoop.tilt), rise = Math.cos(hoop.tilt);
		const pitch = .32;
		const cp = Math.cos(pitch), sp = Math.sin(pitch);
		return {
			r: coreRadius * hoop.radius,
			ux: c, uy: -s * sp,
			vx: -s * tilt, vy: rise * cp - c * tilt * sp,
			front: Math.atan2(rise * sp + c * tilt * cp, s * cp) - Math.PI / 2,
		};
	}

	function drawHoopHalf(ring, front, paint) {
		const {ux, uy, vx, vy, r} = ring;
		const start = ring.front + (front ? 0 : Math.PI);
		const end = start + Math.PI;
		const inner = r - Math.max(2.4, r * .048);
		context.save();
		context.transform(ux, uy, vx, vy, 0, 0);
		context.beginPath();
		context.arc(0, 0, r, start, end);
		context.arc(0, 0, inner, end, start, true);
		context.closePath();
		context.fillStyle = paint.ground;
		context.fill();
		const metal = context.createLinearGradient(-r, -r * .35, r, r * .35);
		metal.addColorStop(0, paint.amber);
		metal.addColorStop(.34, paint.copper);
		metal.addColorStop(.55, paint.blue);
		metal.addColorStop(.82, paint.ground);
		metal.addColorStop(1, paint.copper);
		context.fillStyle = metal;
		context.globalAlpha = front ? .86 : .38;
		context.fill();
		context.globalAlpha = front ? .98 : .53;
		context.lineWidth = Math.max(.85, r * .004);
		context.strokeStyle = front ? paint.copper : paint.blue;
		context.stroke();

		context.beginPath();
		const spacing = TAU / (coreRadius < 200 ? 72 : 144);
		for (let i = Math.ceil(start / spacing); i * spacing < end; i++) {
			const x = Math.cos(i * spacing), y = Math.sin(i * spacing);
			const foot = i % 4 === 0 ? inner : r - (r - inner) * .45;
			context.moveTo(x * foot, y * foot);
			context.lineTo(x * r, y * r);
		}
		context.strokeStyle = paint.ground;
		context.stroke();
		context.restore();
	}

	function drawTransmissions(time, paint) {
		const phase = time / (BREATH_MS / 4);
		const reach = Math.min(coreRadius * 3.5, orbits[2].rx);
		context.save();
		context.rotate(-.24);
		for (let wave = 0; wave < 3; wave++) {
			const age = ((phase + wave) % 3) / 3;
			const radius = coreRadius * .09 + age * reach;
			context.beginPath();
			context.ellipse(0, 0, radius, radius * .74, 0, 0, TAU);
			context.strokeStyle = paint.copper;
			context.globalAlpha = Math.sin(Math.min(age * 10, 1) * Math.PI / 2) * (1 - age) ** 1.5 * .73;
			context.lineWidth = 1 + (1 - age) * .8;
			context.stroke();
			const echo = radius * .964;
			context.beginPath();
			context.ellipse(0, 0, echo, echo * .74, 0, 0, TAU);
			context.strokeStyle = paint.amber;
			context.globalAlpha *= .46;
			context.lineWidth = .8;
			context.stroke();
		}
		context.restore();
	}

	function drawCore(time, paint, selected, hovered) {
		const side = dial.width / pixelRatio;
		context.save();
		context.rotate(ringAngleAt(time));
		context.globalAlpha = .94 + .06 * breathAt(time);
		context.drawImage(dial, -side / 2, -side / 2, side, side);
		context.restore();
		const rings = hoops.map(hoop => projectHoop(hoop, time));
		const r = coreRadius;
		const expansion = .86 + .20 * breathAt(time);
		context.save();
		context.scale(expansion, expansion);
		context.rotate(.34);
		for (const ring of rings) drawHoopHalf(ring, false, paint);

		// A polar spindle passes through a stack of induction coils.
		context.beginPath();
		context.moveTo(0, -r * 1.05);
		context.lineTo(0, r * 1.05);
		context.strokeStyle = paint.copper;
		context.lineWidth = Math.max(1.5, r * .02);
		context.stroke();
		for (const end of [-1, 1]) {
			context.fillStyle = paint.copper;
			context.fillRect(-r * .025, end * r - r * .025, r * .05, r * .05);
		}
		const charge = (1 + Math.cos(tempo(time, .25))) / 2;
		const glow = context.createRadialGradient(0, 0, 0, 0, 0, r * .31);
		glow.addColorStop(0, `rgba(${paint.glow}, ${.19 + .32 * charge})`);
		glow.addColorStop(1, `rgba(${paint.glow}, 0)`);
		context.fillStyle = glow;
		context.fillRect(-r * .31, -r * .31, r * .62, r * .62);
		context.lineWidth = Math.max(.9, r * .009);
		for (let i = -2; i <= 2; i++) {
			const coil = r * (.17 - Math.abs(i) * .027);
			context.beginPath();
			context.ellipse(0, i * r * .075, coil, coil * .33, 0, 0, TAU);
			context.fillStyle = paint.ground;
			context.fill();
			context.strokeStyle = i === 0 ? paint.ice : paint.copper;
			context.stroke();
		}
		context.beginPath();
		context.arc(0, 0, Math.max(2.2, r * (.029 + .019 * charge)), 0, TAU);
		context.fillStyle = paint.amber;
		context.fill();
		for (const ring of rings) drawHoopHalf(ring, true, paint);
		context.restore();
	}

	function drawRail(time, paint) {
		if (railY <= 0 || railY >= height) return;
		const start = 0;
		const end = width - 8;
		const y = railY;
		context.save();
		context.strokeStyle = paint.blue;
		context.beginPath();
		context.moveTo(start, y);
		context.lineTo(end, y);
		context.globalAlpha = .1;
		context.lineWidth = 7;
		context.stroke();
		context.globalAlpha = .34;
		context.lineWidth = 1.2;
		context.stroke();
		context.globalAlpha = 1;

		/* graduated survey ticks along the rail */
		context.strokeStyle = paint.blue;
		context.globalAlpha = .26;
		context.lineWidth = 1.2;
		for (let tx = 72; tx < end - 8; tx += 72) {
			const length = (tx / 72) % 2 === 0 ? 6 : 4;
			context.beginPath();
			context.moveTo(tx, y + 2);
			context.lineTo(tx, y + 2 + length);
			context.stroke();
		}
		context.globalAlpha = 1;

		/* travelling survey pulse */
		const cycle = (time * .00024) % 1;
		const x = start + (end - start) * cycle;
		const trailStart = Math.max(start, x - 18);
		context.beginPath();
		context.moveTo(trailStart, y);
		context.lineTo(x, y);
		context.strokeStyle = paint.blue;
		context.globalAlpha = .6;
		context.lineWidth = 2.8;
		context.stroke();
		context.beginPath();
		context.arc(x, y, 3.6, 0, TAU);
		context.fillStyle = paint.blue;
		context.shadowBlur = 18;
		context.shadowColor = paint.blue;
		context.fill();
		context.shadowBlur = 0;
		context.globalAlpha = 1;
		context.restore();
	}

	function drawTether(time, paint, paused) {
		if (!tetherVisible) return;
		const endX = tetherX;
		const endY = tetherY;
		const angle = Math.atan2(endY, endX);
		const startRadius = coreRadius * 1.06;
		const startX = Math.cos(angle) * startRadius;
		const startY = Math.sin(angle) * startRadius;
		const c1x = startX + (endX - startX) * .34;
		const c1y = startY + (endY - startY) * .2 - 90;
		const c2x = endX - Math.min(190, Math.abs(endX - startX) * .32);
		const c2y = endY;
		const at = t => {
			const u = 1 - t;
			return [
				u * u * u * startX + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * endX,
				u * u * u * startY + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * endY,
			];
		};

		context.save();
		context.beginPath();
		context.moveTo(startX, startY);
		context.bezierCurveTo(c1x, c1y, c2x, c2y, endX - 3, endY);
		context.strokeStyle = paint.blue;
		context.globalAlpha = .26;
		context.lineWidth = width < 600 ? 7 : 11;
		context.stroke();
		context.globalAlpha = .4;
		context.lineWidth = width < 600 ? 4 : 6;
		context.stroke();
		context.globalAlpha = .65;
		context.lineWidth = 3.6;
		context.stroke();
		context.strokeStyle = paint.amber;
		context.globalAlpha = .7;
		context.lineWidth = 1.5;
		context.stroke();

		context.save();
		context.translate(startX, startY);
		context.rotate(Math.atan2(c1y - startY, c1x - startX));
		const terminalLength = width < 600 ? 12 : 24;
		context.fillStyle = paint.tagBg;
		context.fillRect(0, -5, terminalLength, 10);
		context.fillStyle = paint.amber;
		context.globalAlpha = .85;
		for (let x = 2; x < terminalLength - 2; x += 5) {
			context.beginPath();
			context.moveTo(x, -4);
			context.lineTo(x + 3, -4);
			context.lineTo(x + 1, 4);
			context.lineTo(x - 2, 4);
			context.fill();
		}
		context.restore();

		for (const [t, length, side] of [[.32, 18, 1], [.55, 26, -1], [.76, 14, 1]]) {
			const [bx, by] = at(t);
			const [ax, ay] = at(Math.min(1, t + .012));
			const [px, py] = at(Math.max(0, t - .012));
			const tx = ax - px;
			const ty = ay - py;
			const norm = Math.hypot(tx, ty) || 1;
			const nx = -ty / norm;
			const ny = tx / norm;
			context.beginPath();
			context.arc(bx, by, 2.2, 0, TAU);
			context.fillStyle = paint.amber;
			context.globalAlpha = .7;
			context.fill();
			const x1 = bx + nx * length * side + tx / norm * 6;
			const y1 = by + ny * length * side + ty / norm * 6;
			context.beginPath();
			context.moveTo(bx, by);
			context.quadraticCurveTo(bx + nx * length * .5 * side, by + ny * length * .5 * side, x1, y1);
			context.strokeStyle = paint.blue;
			context.globalAlpha = .35;
			context.lineWidth = 1.4;
			context.stroke();
			context.beginPath();
			context.arc(x1, y1, 1.8, 0, TAU);
			context.fillStyle = paint.blue;
			context.globalAlpha = .5;
			context.fill();
		}

		context.beginPath();
		context.arc(endX - 2, endY, 3.8, 0, TAU);
		context.fillStyle = paint.amber;
		context.globalAlpha = .95;
		context.shadowBlur = 20;
		context.shadowColor = paint.amber;
		context.fill();
		context.shadowBlur = 0;
		context.globalAlpha = 1;

		const transit = (time - selectAt) / 720;
		if (!paused && transit >= 0 && transit < 1) {
			const [x, y] = at(transit);
			const [backX, backY] = at(Math.max(0, transit - .055));
			context.beginPath();
			context.moveTo(backX, backY);
			context.lineTo(x, y);
			context.strokeStyle = paint.amber;
			context.lineWidth = 4;
			context.stroke();
			drawPulse(x, y, paint.ink, 2.5, 1);
		}

		const cycle = (time * .00016) % 1;
		for (let k = 0; k < 2; k++) {
			const forward = k === 0;
			const t = forward ? cycle : 1 - cycle;
			const [x, y] = at(t);
			const [tx, ty] = at(Math.max(0, Math.min(1, t - (forward ? .04 : -.04))));
			const color = forward ? paint.blue : paint.amber;
			context.beginPath();
			context.moveTo(tx, ty);
			context.lineTo(x, y);
			context.strokeStyle = color;
			context.globalAlpha = .65;
			context.lineWidth = 2.6;
			context.stroke();
			context.save();
			context.translate(x, y);
			context.rotate(Math.PI / 4);
			context.fillStyle = color;
			context.globalAlpha = .95;
			context.fillRect(-2.6, -2.6, 5.2, 5.2);
			context.restore();
		}
		context.globalAlpha = 1;
		context.restore();
	}

	function drawTrail(planet, color, active, time) {
		const orbit = orbits[planet.orbit];
		const angle = planet.angle0 + time * planet.speed;
		const direction = Math.sign(planet.speed) || 1;
		const span = active ? .3 : .12;
		const segments = active ? 9 : 6;
		for (let s = 0; s < segments; s++) {
			const from = angle - direction * span * (s + 1) / segments;
			const to = angle - direction * span * s / segments;
			context.beginPath();
			for (let q = 0; q <= 3; q++) {
				const a = from + (to - from) * q / 3;
				const x = Math.cos(a) * orbit.rx;
				const y = Math.sin(a) * orbit.ry;
				if (q) context.lineTo(x, y);
				else context.moveTo(x, y);
			}
			context.strokeStyle = color;
			context.globalAlpha = (active ? .55 : .2) * Math.pow(1 - s / segments, 2);
			context.lineWidth = active ? 2.2 : 1.2;
			context.stroke();
		}
		context.globalAlpha = 1;
	}

	function drawPlanet(paint, planet, active, selected, time) {
		const point = planetPoint(planet, time);
		const color = selected ? paint.red : active ? paint.ink : paint.copper;

		drawTrail(planet, color, active, time);

		for (const moon of planet.moons) {
			context.beginPath();
			context.arc(point.x, point.y, moon.radius, 0, TAU);
			context.strokeStyle = active ? paint.lineStrong : paint.line;
			context.globalAlpha = active ? .55 : .28;
			context.lineWidth = .7;
			context.stroke();
			const moonAngle = moon.phase + time * moon.speed;
			context.beginPath();
			context.arc(point.x + Math.cos(moonAngle) * moon.radius, point.y + Math.sin(moonAngle) * moon.radius, moon.size, 0, TAU);
			context.fillStyle = active ? color : paint.ice;
			context.globalAlpha = active ? .9 : .5;
			context.fill();
		}
		context.globalAlpha = 1;

		const face = planetFace(planet, color, paint);
		const side = face.width / pixelRatio;
		context.drawImage(face, point.x - side / 2, point.y - side / 2, side, side);

		context.beginPath();
		context.arc(point.x, point.y, planet.size + 4.5, 0, TAU);
		context.strokeStyle = color;
		context.globalAlpha = active ? .75 : .34;
		context.lineWidth = active ? 2 : 1.3;
		context.stroke();
		context.globalAlpha = 1;

		if (!active) {
			const breath = breathAt(time);
			context.beginPath();
			context.arc(point.x, point.y, planet.size + 10 + breath * 5, 0, TAU);
			context.strokeStyle = color;
			context.globalAlpha = .04 + breath * .05;
			context.lineWidth = 1;
			context.stroke();
			context.globalAlpha = 1;
		}

		if (active) {
			const reticle = planet.size + 16;
			const spin = tempo(time, 3) * (selected ? 1 : -1);
			context.strokeStyle = color;
			context.globalAlpha = .9;
			context.lineWidth = 2;
			for (let b = 0; b < 4; b++) {
				const angle = spin + Math.PI / 4 + b * Math.PI / 2;
				context.beginPath();
				context.arc(point.x, point.y, reticle, angle - .18, angle + .18);
				context.stroke();
			}
			context.globalAlpha = .65;
			context.lineWidth = 1.6;
			for (let b = 0; b < 4; b++) {
				const angle = b * Math.PI / 2;
				context.beginPath();
				context.moveTo(point.x + Math.cos(angle) * (reticle - 4), point.y + Math.sin(angle) * (reticle - 4));
				context.lineTo(point.x + Math.cos(angle) * (reticle + 4), point.y + Math.sin(angle) * (reticle + 4));
				context.stroke();
			}
			context.globalAlpha = 1;
		}
	}

	// Place the code outside the body and keep a second line clear of the first.
	function drawPlanetLabel(paint, planet, time, active = false, selected = false) {
		const point = planetPoint(planet, time);
		const x = centerX + point.x;
		const y = centerY + point.y;
		if (x < 0 || x > width || y < 0 || y > height) return;
		const reach = Math.hypot(point.x, point.y) || 1;
		const ux = point.x / reach;
		const uy = point.y / reach;
		const field = fields[planet.fieldIndex];
		const label = `${field.code}·${field.count}`;
		const side = uy < 0 ? -1 : 1;
		const offset = planet.size + (active ? 22 : 10);
		const color = selected ? paint.red : active ? paint.ink : paint.blue;
		context.save();
		context.font = `${active ? 600 : 400} ${active ? 11 : 9}px ui-monospace, Menlo, monospace`;
		const half = context.measureText(label).width / 2;
		const labelX = Math.max(half + 3, Math.min(width - half - 3, x + ux * (offset + half))) - centerX;
		const labelY = point.y + uy * offset;
		context.beginPath();
		context.moveTo(point.x + ux * (planet.size + 4), point.y + uy * (planet.size + 4));
		context.lineTo(point.x + ux * (offset - 3), point.y + uy * (offset - 3));
		context.lineWidth = .75;
		context.strokeStyle = color;
		context.globalAlpha = active ? .75 : .35;
		context.stroke();

		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.fillStyle = color;
		context.globalAlpha = active ? 1 : .82;
		context.fillText(label, labelX, labelY);
		if (!active && width >= 700 && planet.strength >= .45) {
			context.font = '400 10px -apple-system, sans-serif';
			const name = fitWidth(field.name, context.font, 92);
			const halfName = context.measureText(name).width / 2;
			const nameX = Math.max(halfName + 3 - centerX, Math.min(width - halfName - 3 - centerX, labelX));
			context.fillText(name, nameX, labelY + side * 12);
		}
		context.restore();
	}

	function drawBelts(time, paint) {
		for (const belt of belts) {
			const orbit = orbits[belt.base];
			const spin = time * belt.speed;
			for (const grain of belt.grains) {
				const angle = grain.angle + spin;
				const x = Math.cos(angle) * orbit.rx * grain.distance;
				const y = Math.sin(angle) * orbit.ry * grain.distance;
				const twinkle = .68 + .32 * Math.sin(tempo(time, .5) + grain.phase);
				context.globalAlpha = grain.alpha * twinkle;
				context.fillStyle = grain.red ? paint.copper : paint.blue;
				context.fillRect(x, y, grain.size, grain.size);
			}
		}
		context.globalAlpha = 1;
	}

	function drawSignals(paint, time) {
		for (let k = 0; k < orbits.length; k++) {
			const orbit = orbits[k];
			for (const signal of orbitSignals[k]) {
				const angle = signal.phase + time * signal.speed;
				const direction = Math.sign(signal.speed) || 1;
				const color = signal.red ? paint.copper : paint.blue;
				const span = .09;
				for (let s = 0; s < 5; s++) {
					const from = angle - direction * span * (s + 1) / 5;
					const to = angle - direction * span * s / 5;
					context.beginPath();
					context.moveTo(Math.cos(from) * orbit.rx, Math.sin(from) * orbit.ry);
					context.lineTo(Math.cos(to) * orbit.rx, Math.sin(to) * orbit.ry);
					context.strokeStyle = color;
					context.globalAlpha = .42 * Math.pow(1 - s / 5, 1.6);
					context.lineWidth = 1.7;
					context.stroke();
				}
				const x = Math.cos(angle) * orbit.rx;
				const y = Math.sin(angle) * orbit.ry;
				context.save();
				context.translate(x, y);
				context.rotate(Math.PI / 4);
				context.fillStyle = color;
				context.globalAlpha = .9;
				context.fillRect(-1.7, -1.7, 3.4, 3.4);
				context.restore();
				context.globalAlpha = 1;
			}
		}
	}

	function drawInfoPackets(paint, time) {
		if (width < 700) return;
		context.font = '500 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
		context.textBaseline = 'middle';
		for (let k = 0; k < orbits.length; k++) {
			const orbit = orbits[k];
			const packet = infoPackets[k];
			if (!packet || !packet.samples.length) continue;
			const angle = packet.phase + time * packet.speed;
			const direction = Math.sign(packet.speed) || 1;
			const color = packet.red ? paint.copper : paint.blue;
			const span = .05;
			for (let s = 0; s < 3; s++) {
				const from = angle - direction * span * (s + 1) / 3;
				const to = angle - direction * span * s / 3;
				context.beginPath();
				context.moveTo(Math.cos(from) * orbit.rx, Math.sin(from) * orbit.ry);
				context.lineTo(Math.cos(to) * orbit.rx, Math.sin(to) * orbit.ry);
				context.strokeStyle = color;
				context.globalAlpha = .38 * (1 - s / 3);
				context.lineWidth = 1.6;
				context.stroke();
			}
			const x = Math.cos(angle) * orbit.rx;
			const y = Math.sin(angle) * orbit.ry;
			context.save();
			context.translate(x, y);
			context.rotate(Math.PI / 4);
			context.fillStyle = color;
			context.globalAlpha = .9;
			context.fillRect(-2.1, -2.1, 4.2, 4.2);
			context.restore();

			const index = Math.abs(Math.floor(time / (BREATH_MS / 2) + packet.phase * 3)) % packet.samples.length;
			const label = fitLabel(packet.samples[index], width < 600 ? 13 : 22);
			const left = x < 0;
			const labelX = x + (left ? -10 : 10);
			const labelY = y + (Math.sin(angle) < -.55 ? 10 : -7);
			context.beginPath();
			context.moveTo(x + (left ? -3 : 3), y - 1);
			context.lineTo(labelX + (left ? 2 : -2), labelY + 2);
			context.strokeStyle = color;
			context.globalAlpha = .32;
			context.lineWidth = .9;
			context.stroke();
			const textWidth = context.measureText(label).width;
			const textLeft = left ? labelX - textWidth : labelX;
			context.fillStyle = paint.tagBg;
			context.globalAlpha = .9;
			context.fillRect(textLeft - 3, labelY - 7, textWidth + 6, 14);
			context.textAlign = left ? 'right' : 'left';
			context.fillStyle = paint.ice;
			context.fillText(label, labelX, labelY);
		}
		context.globalAlpha = 1;
		context.textAlign = 'left';
	}

	function drawOrbitIndex(paint, selectedOrbit, hoveredOrbit) {
		const bottom = -coreRadius * 1.12;
		const top = -orbits[orbits.length - 1].ry - 10;
		context.save();
		context.setLineDash([2, 6]);
		context.beginPath();
		context.moveTo(0, bottom);
		context.lineTo(0, top);
		context.strokeStyle = paint.blue;
		context.globalAlpha = .3;
		context.lineWidth = 1.5;
		context.stroke();
		context.setLineDash([]);
		context.font = '400 10px -apple-system, sans-serif';
		context.textAlign = 'left';
		context.textBaseline = 'middle';
		for (let k = 0; k < orbits.length; k++) {
			const y = -orbits[k].ry;
			const active = k === selectedOrbit;
			const hover = k === hoveredOrbit && !active;
			const color = active ? paint.red : paint.blue;
			context.strokeStyle = color;
			context.globalAlpha = active || hover ? .95 : .45;
			context.lineWidth = active || hover ? 1.8 : 1.4;
			context.beginPath();
			context.moveTo(-5, y);
			context.lineTo(5, y);
			context.stroke();
			context.beginPath();
			context.arc(0, y, active || hover ? 1.8 : 1.2, 0, TAU);
			context.fillStyle = color;
			context.fill();
			context.globalAlpha = active || hover ? .98 : .5;
			context.fillText(`R${pad(k + 1)}`, 8, y);
		}
		context.globalAlpha = 1;
		context.restore();
	}

	function viewReach(angle) {
		const dx = Math.cos(angle);
		const dy = Math.sin(angle);
		let reach = Infinity;
		if (dx > 1e-4) reach = Math.min(reach, (width - centerX - 12) / dx);
		else if (dx < -1e-4) reach = Math.min(reach, (12 - centerX) / dx);
		if (dy > 1e-4) reach = Math.min(reach, (height - centerY - 12) / dy);
		else if (dy < -1e-4) reach = Math.min(reach, (12 - centerY) / dy);
		return Math.max(0, reach);
	}

	/* 经线: every sector casts a warp from the data sun through its body.
	   The selected sector's warp runs all the way to the limb and is graduated. */
	function drawWarps(time, paint, selectedIndex, hoverIndex, web) {
		const allySet = new Set((fields[selectedIndex]?.allies || []).map(ally => ally.index));
		const beltOrbit = orbits[orbits.length - 1];
		const beltRx = beltOrbit.rx * .965;
		const beltRy = beltOrbit.ry * .965;
		for (const planet of planets) {
			const i = planet.fieldIndex;
			const point = planetPoint(planet, time);
			const active = i === selectedIndex;
			const hover = i === hoverIndex && !active;
			const ally = !active && allySet.has(i);
			if (!web && !active && !hover && !ally) continue;
			const full = active || web;
			const start = coreRadius * 1.045;
			const bearing = Math.atan2(point.y, point.x);
			const dx = Math.cos(bearing);
			const dy = Math.sin(bearing);
			const planetDistance = Math.hypot(point.x, point.y);
			const beltReach = 1 / Math.hypot(dx / beltRx, dy / beltRy) + 8;
			const end = full
				? viewReach(bearing)
				: Math.max(planetDistance + planet.size + 14, start + 10, ally ? beltReach : 0);
			if (!(end > start)) continue;
			const x0 = dx * start;
			const y0 = dy * start;
			const x1 = dx * end;
			const y1 = dy * end;
			let color = paint.blue;
			let alpha = web ? .13 : .055;
			let lineWidth = 1;
			if (hover) {
				alpha = .5;
				lineWidth = 1.3;
			}
			if (ally) {
				color = paint.amber;
				alpha = .5;
				lineWidth = 1.2;
			}
			if (active) {
				color = paint.red;
				alpha = .58;
				lineWidth = 1.6;
			}
			context.beginPath();
			context.moveTo(x0, y0);
			context.lineTo(x1, y1);
			context.strokeStyle = color;
			context.globalAlpha = alpha;
			context.lineWidth = lineWidth;
			context.stroke();

			if (!active) continue;
			context.save();
			context.setLineDash([1, 9]);
			context.lineDashOffset = -((tempo(time, 1 / 16) / TAU) * 10 % 10);
			context.globalAlpha = .78;
			context.lineWidth = 1.6;
			context.strokeStyle = color;
			context.beginPath();
			context.moveTo(x0, y0);
			context.lineTo(x1, y1);
			context.stroke();
			context.restore();

			/* graduations measure the meridian outward from the sector */
			context.strokeStyle = paint.ice;
			context.globalAlpha = .5;
			context.lineWidth = 1;
			const nx = -dy;
			const ny = dx;
			for (let d = Math.max(coreRadius * 1.14, planetDistance + 16); d < end - 24; d += 48) {
				const px = dx * d;
				const py = dy * d;
				const major = Math.round(d / 48) % 2 === 0;
				context.beginPath();
				context.moveTo(px - nx * (major ? 6 : 3), py - ny * (major ? 6 : 3));
				context.lineTo(px + nx * (major ? 6 : 3), py + ny * (major ? 6 : 3));
				context.stroke();
			}

		}
		context.globalAlpha = 1;
		context.textAlign = 'left';
	}

	function chordControl(a, b, edge) {
		const mx = (a.x + b.x) / 2;
		const my = (a.y + b.y) / 2;
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const len = Math.hypot(dx, dy) || 1;
		const bow = (edge.seed - .5) * .34 * len;
		return {
			x: mx * .9 - dy / len * bow,
			y: my * .9 + dx / len * bow,
		};
	}

	function curvePoint(a, c, b, t) {
		const u = 1 - t;
		return {
			x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
			y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
		};
	}

	/* 连横: the quiet full alliance web. Woven mode unveils every treaty. */
	function drawAllianceWeb(time, paint, web, focus, hover) {
		for (const edge of allianceEdges) {
			if (edge.a === focus || edge.b === focus || edge.a === hover || edge.b === hover) continue;
			const a = planetPoint(planetByField.get(edge.a), time);
			const b = planetPoint(planetByField.get(edge.b), time);
			const c = chordControl(a, b, edge);
			context.beginPath();
			context.moveTo(a.x, a.y);
			context.quadraticCurveTo(c.x, c.y, b.x, b.y);
			context.strokeStyle = paint.blue;
			context.globalAlpha = web ? .32 : .07;
			context.lineWidth = web ? 1.25 : .9;
			context.stroke();
			if (web) {
				const m = curvePoint(a, c, b, .5);
				context.beginPath();
				context.arc(m.x, m.y, 1.7, 0, TAU);
				context.fillStyle = paint.blue;
				context.globalAlpha = .6;
				context.fill();
			}
		}
		context.globalAlpha = 1;
	}

	function drawAllianceLinks(time, paint, focus, hover) {
		for (const edge of allianceEdges) {
			let from = -1;
			let strong = false;
			if (edge.a === focus || edge.b === focus) {
				from = focus;
				strong = true;
			} else if (edge.a === hover || edge.b === hover) {
				from = hover;
				strong = false;
			} else {
				continue;
			}
			const to = edge.a === from ? edge.b : edge.a;
			const allyPlanet = planetByField.get(to);
			if (!allyPlanet) continue;
			const a = planetPoint(planetByField.get(from), time);
			const b = planetPoint(allyPlanet, time);
			const c = chordControl(a, b, edge);
			const color = strong ? paint.amber : paint.blue;
			const amber = paint.amber;

			context.save();
			context.beginPath();
			context.moveTo(a.x, a.y);
			context.quadraticCurveTo(c.x, c.y, b.x, b.y);
			context.strokeStyle = color;
			context.globalAlpha = strong ? .14 : .1;
			context.lineWidth = 8;
			context.stroke();
			context.globalAlpha = strong ? .82 : .65;
			context.lineWidth = 1.7;
			context.stroke();
			context.setLineDash([3, 10]);
			context.lineDashOffset = -((tempo(time, 1 / 16) / TAU) * 13 + edge.seed * 20) % 13;
			context.strokeStyle = amber;
			context.globalAlpha = strong ? .85 : .6;
			context.lineWidth = 1.1;
			context.stroke();
			context.restore();

			const angle = Math.atan2(b.y - a.y, b.x - a.x);
			context.beginPath();
			context.arc(b.x, b.y, allyPlanet.size + 12, 0, TAU);
			context.strokeStyle = amber;
			context.globalAlpha = .7;
			context.lineWidth = 1.2;
			context.stroke();

			if (width >= 620) {
				const label = `ALLY ${pad(to + 1)}`;
				context.font = '600 8px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
				context.textAlign = 'center';
				context.textBaseline = 'middle';
				const labelX = b.x + Math.cos(angle) * (allyPlanet.size + 34);
				const labelY = b.y + Math.sin(angle) * (allyPlanet.size + 34);
				const labelWidth = context.measureText(label).width;
				context.fillStyle = paint.tagBg;
				context.globalAlpha = .88;
				context.fillRect(labelX - labelWidth / 2 - 4, labelY - 6, labelWidth + 8, 12);
				context.fillStyle = amber;
				context.globalAlpha = .95;
				context.fillText(label, labelX, labelY);
			}

			/* treaty envoy travelling from the focused sector to its ally */
			const progress = (tempo(time, strong ? 3 : 4) / TAU + edge.seed) % 1;
			const head = curvePoint(a, c, b, progress);
			const tail = curvePoint(a, c, b, Math.max(0, progress - .06));
			context.beginPath();
			context.moveTo(tail.x, tail.y);
			context.lineTo(head.x, head.y);
			context.strokeStyle = amber;
			context.globalAlpha = .7;
			context.lineWidth = 2.4;
			context.stroke();
			context.save();
			context.translate(head.x, head.y);
			context.rotate(Math.PI / 4);
			context.fillStyle = amber;
			context.globalAlpha = .95;
			context.shadowBlur = 10;
			context.shadowColor = amber;
			context.fillRect(-2.4, -2.4, 4.8, 4.8);
			context.restore();
			context.globalAlpha = 1;
		}
		context.textAlign = 'left';
	}

	/* 连横: treaties live as short arcs on the outer belt, never as
	   chords across the system. Meridians carry each sector to the belt. */
	function drawTreatyBelt(time, paint, selectedIndex, hoverIndex, web) {
		const orbit = orbits[orbits.length - 1];
		if (!orbit) return;
		const rx = orbit.rx * .965;
		const ry = orbit.ry * .965;
		const focus = new Set();
		if (selectedIndex >= 0) focus.add(selectedIndex);
		if (hoverIndex >= 0) focus.add(hoverIndex);
		for (const edge of allianceEdges) {
			const active = focus.has(edge.a) || focus.has(edge.b);
			if (!web && !active) continue;
			const selectedEdge = edge.a === selectedIndex || edge.b === selectedIndex;
			const pa = planetPoint(planetByField.get(edge.a), time);
			const pb = planetPoint(planetByField.get(edge.b), time);
			const startAngle = Math.atan2(pa.y / ry, pa.x / rx);
			const endAngle = Math.atan2(pb.y / ry, pb.x / rx);
			const delta = ((endAngle - startAngle + Math.PI) % TAU + TAU) % TAU - Math.PI;
			if (Math.abs(delta) < .04) continue;
			context.beginPath();
			context.ellipse(0, 0, rx, ry, 0, startAngle, startAngle + delta, delta < 0);
			context.strokeStyle = active ? paint.amber : paint.blue;
			context.globalAlpha = active ? (selectedEdge ? .85 : .5) : .18;
			context.lineWidth = active ? (selectedEdge ? 1.8 : 1.3) : 1;
			context.stroke();
			if (!active) continue;

			/* the arc meets the sector's meridian at a small brass tick */
			for (const angle of [startAngle, endAngle]) {
				const x = Math.cos(angle) * rx;
				const y = Math.sin(angle) * ry;
				const nx0 = x / (rx * rx || 1);
				const ny0 = y / (ry * ry || 1);
				const norm = Math.hypot(nx0, ny0) || 1;
				const nx = nx0 / norm;
				const ny = ny0 / norm;
				context.beginPath();
				context.moveTo(x - nx * 5, y - ny * 5);
				context.lineTo(x + nx * 5, y + ny * 5);
				context.strokeStyle = paint.amber;
				context.globalAlpha = .8;
				context.lineWidth = 1.2;
				context.stroke();
			}

			/* one envoy travelling the length of the treaty */
			const progress = (tempo(time) / TAU + edge.seed) % 1;
			const angle = startAngle + delta * progress;
			const breath = breathAt(time);
			context.beginPath();
			context.arc(Math.cos(angle) * rx, Math.sin(angle) * ry, 1.5 + breath * .9, 0, TAU);
			context.fillStyle = paint.amber;
			context.globalAlpha = .9;
			context.fill();
		}
		context.globalAlpha = 1;
	}

	function drawAllyMarks(time, paint, focusIndex) {
		const field = fields[focusIndex];
		if (!field) return;
		for (const ally of field.allies) {
			const planet = planetByField.get(ally.index);
			if (!planet) continue;
			const point = planetPoint(planet, time);
			context.beginPath();
			context.arc(point.x, point.y, planet.size + 7, 0, TAU);
			context.strokeStyle = paint.amber;
			context.globalAlpha = .55;
			context.lineWidth = 1;
			context.stroke();
		}
		context.globalAlpha = 1;
	}


	function draw({time = 0, camera = 0, selected = 0, hovered = -1, focused = false, paused = false, web = false, pointer = null} = {}) {
		if (!mesh) return;
		const paint = palette();
		const selectedIndex = selected >= 0 ? selected : 0;
		const hoverIndex = hovered >= 0 ? hovered : -1;
		lastTime = time;
		if (hovered !== lastHover) {
			lastHover = hovered;
			hoverAt = time;
		}
		if (selected !== lastSelected) {
			lastSelected = selected;
			selectAt = time;
		}

		context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
		context.clearRect(0, 0, width, height);
		context.save();
		context.translate(centerX, centerY);
		const scale = fieldScaleAt(time);
		context.scale(scale, scale);
		context.drawImage(mesh, -centerX - meshBleed, -centerY, mesh.width / pixelRatio, height);
		context.save();

		/* fade the deep field, not the system */
		context.globalCompositeOperation = 'destination-out';
		const fade = context.createRadialGradient(0, 0, screenRadius * .58, 0, 0, screenRadius * 1.04);
		fade.addColorStop(0, 'rgba(0,0,0,0)');
		fade.addColorStop(.88, 'rgba(0,0,0,.08)');
		fade.addColorStop(1, 'rgba(0,0,0,.85)');
		context.fillStyle = fade;
		context.fillRect(-centerX - meshBleed, -centerY, width + meshBleed, height);
		context.globalCompositeOperation = 'source-over';

		const hoveredPlanet = planetByField.get(hoverIndex);
		const selectedPlanet = planetByField.get(selectedIndex);
		const limb = orbits[orbits.length - 1];
		const limbRx = limb.rx * 1.045;
		const limbRy = limb.ry * 1.045;
		const breath = breathAt(time);
		context.beginPath();
		context.ellipse(0, 0, limbRx, limbRy, 0, 0, TAU);
		context.strokeStyle = paint.ice;
		context.globalAlpha = .05 + breath * .12;
		context.lineWidth = 2.5;
		context.stroke();
		context.globalAlpha = 1;

		const coreLight = context.createRadialGradient(0, 0, coreRadius * .5, 0, 0, coreRadius * (3 + .5 * breath));
		coreLight.addColorStop(0, `rgba(${paint.glow}, ${.035 + breath * .035})`);
		coreLight.addColorStop(.52, `rgba(${paint.glow}, ${.025 + breath * .02})`);
		coreLight.addColorStop(1, `rgba(${paint.glow}, 0)`);
		context.fillStyle = coreLight;
		context.fillRect(-centerX - meshBleed, -centerY, width + meshBleed, height);

		drawTransmissions(time, paint);
		drawArmillaryLight(time, paint);
		if (pointer) drawScanGrid(paint, chartPoint(pointer.x, pointer.y, time));
		drawLimbScale(time, paint);
		drawLimbRegister(time, paint, selectedIndex, hoverIndex);

		const activeOrbit = hoveredPlanet?.orbit ?? selectedPlanet?.orbit ?? -1;
		if (activeOrbit >= 0) {
			const orbit = orbits[activeOrbit];
			context.save();
			context.beginPath();
			context.ellipse(0, 0, orbit.rx, orbit.ry, 0, 0, TAU);
			context.setLineDash([7, 7]);
			context.strokeStyle = hoveredPlanet ? paint.blue : paint.red;
			context.globalAlpha = .45;
			context.lineWidth = 1.35;
			context.stroke();
			context.setLineDash([]);
			context.restore();
			context.globalAlpha = 1;
		}

		drawBelts(time, paint);
		if (!focused) drawSignals(paint, time);
		if (web && !focused) drawInfoPackets(paint, time);
		drawWarps(time, paint, selectedIndex, hoverIndex, web);
		drawTreatyBelt(time, paint, selectedIndex, hoverIndex, web);
		drawRipples(time, paint);
		if (web && !focused) drawOrbitIndex(paint, selectedPlanet?.orbit ?? -1, hoveredPlanet?.orbit ?? -1);

		for (const planet of planets) {
			if (planet.fieldIndex === selectedIndex || planet.fieldIndex === hoverIndex) continue;
			drawPlanet(paint, planet, false, false, time);
		}
		for (const planet of planets) {
			const isSelected = planet.fieldIndex === selectedIndex;
			const isHovered = planet.fieldIndex === hoverIndex;
			if (isSelected || isHovered) drawPlanet(paint, planet, true, isSelected, time);
		}

		drawAllyMarks(time, paint, hoverIndex >= 0 ? hoverIndex : selectedIndex);

		if (web && !focused) {
			for (const planet of planets) {
				if (planet.fieldIndex !== selectedIndex && planet.fieldIndex !== hoverIndex) {
					drawPlanetLabel(paint, planet, time);
				}
			}
		}
		if (hoveredPlanet && hoverIndex !== selectedIndex) drawPlanetLabel(paint, hoveredPlanet, time, true);
		if (selectedPlanet) drawPlanetLabel(paint, selectedPlanet, time, true, true);

		/* interaction discharges */
		const discharge = (index, elapsed, strong) => {
			const planet = planetByField.get(index);
			if (!planet) return;
			const point = planetPoint(planet, time);
			const color = strong ? paint.red : paint.blue;
			const fadeOut = Math.max(0, 1 - elapsed / 900);
			const progress = Math.min(1, elapsed / 420);
			const ringRadius = planet.size + 3 + progress * (strong ? 36 : 22);
			context.beginPath();
			context.arc(point.x, point.y, ringRadius, 0, TAU);
			context.strokeStyle = color;
			context.globalAlpha = fadeOut * .6;
			context.lineWidth = 1;
			context.stroke();
			context.beginPath();
			context.arc(point.x, point.y, 2, 0, TAU);
			context.fillStyle = color;
			context.globalAlpha = fadeOut;
			context.fill();
			context.globalAlpha = 1;
		};

		const selectedElapsed = time - selectAt;
		if (selectedElapsed >= 0 && selectedElapsed < 900) discharge(selected, selectedElapsed, true);
		const hoverElapsed = time - hoverAt;
		if (hovered >= 0 && hovered !== selected && hoverElapsed >= 0 && hoverElapsed < 800) discharge(hovered, hoverElapsed, false);
		if (manualPulse) {
			const elapsed = time - manualPulse.start;
			if (elapsed >= 0 && elapsed < 900) discharge(manualPulse.index, elapsed, true);
			else manualPulse = null;
		}

		context.restore();
		drawCore(time, paint, selectedIndex, hoverIndex);
		context.restore();
	}

	function pulse(index, x = null, y = null) {
		if (index !== undefined) manualPulse = {index, start: lastTime};
		if (typeof x === 'number' && typeof y === 'number') {
			ripples.push({...chartPoint(x, y, lastTime), start: lastTime});
			if (ripples.length > 5) ripples.shift();
		}
	}

	function resize() {
		width = canvas.clientWidth;
		height = canvas.clientHeight;
		if (!width || !height) return;
		pixelRatio = Math.min(devicePixelRatio || 1, 2);
		canvas.width = Math.round(width * pixelRatio);
		canvas.height = Math.round(height * pixelRatio);

		const rect = canvas.getBoundingClientRect();
		const core = centerEl?.getBoundingClientRect();
		if (core && core.width) {
			centerX = core.left + core.width / 2 - rect.left;
			centerY = core.top + core.height / 2 - rect.top;
			coreRadius = core.width / 2;
		} else {
			centerX = width * .25;
			centerY = height / 2;
			coreRadius = Math.min(width, height) * .12;
		}
		radius = Math.max(width * .58, height * .86, coreRadius * 2.1);
		screenRadius = Math.hypot(Math.max(centerX, width - centerX), Math.max(centerY, height - centerY));
		railY = centerY + coreRadius;

		const terminal = terminalEl?.getBoundingClientRect();
		if (terminal && terminal.width) {
			tetherX = terminal.left - rect.left - centerX;
			tetherY = terminal.top + terminal.height / 2 - rect.top - centerY;
			tetherVisible = true;
		} else {
			tetherVisible = false;
		}

		planetFaces.clear();
		// Plate dimensions extend beyond the viewport. Clip in canvas space so the
		// sky, engravings and planet hit targets all use the same coordinates.
		const portrait = height > width;
		// Frame the outer scale against the right edge, independently of the cropped hub.
		const rimX = width * (portrait ? 1.09 : .944);
		const plateWidth = (rimX - centerX) / (ORBITS[ORBITS.length - 1].rx * 1.045);
		const plateHeight = portrait ? Math.max(height * .72, coreRadius * 2.2) : Math.max(height * 1.14, coreRadius * 2.65);
		orbits = ORBITS.map(spec => ({...spec, rx: spec.rx * plateWidth, ry: spec.ry * plateHeight}));

		buildMesh();
		buildDial();
	}

	function fieldAt(x, y, time = lastTime) {
		const {x: dx, y: dy} = chartPoint(x, y, time);
		const radial = Math.hypot(dx, dy);
		// The foreground ring owns its visible stroke, even inside a planet hit target.
		if (radial >= coreRadius * .865 && radial <= coreRadius * 1.035) {
			return sectorAt(Math.atan2(dy, dx));
		}
		let best = -1;
		let bestDistance = Infinity;
		for (const planet of planets) {
			const point = planetPoint(planet, time);
			const distance = Math.hypot(dx - point.x, dy - point.y);
			if (distance < bestDistance && distance <= Math.max(26, planet.size + 20)) {
				bestDistance = distance;
				best = planet.fieldIndex;
			}
		}
		if (best >= 0) return best;
		if (radial >= coreRadius * .62 && radial <= coreRadius * 1.12) {
			return sectorAt(Math.atan2(dy, dx));
		}
		return -1;
	}

	function coordOf(index) {
		const planet = planetByField.get(index);
		if (!planet) return null;
		const angle = planet.angle0 + lastTime * planet.speed;
		const ra = ((((angle + Math.PI / 2) % TAU) + TAU) % TAU) / TAU * 24;
		const hours = Math.floor(ra);
		const minutes = Math.floor((ra - hours) * 60);
		const dec = [66, 51, 36, 21, 6][planet.orbit] ?? 0;
		return {
			ra: `${pad(hours)}h ${pad(minutes)}m`,
			dec: `${dec >= 0 ? '+' : '−'}${pad(Math.abs(dec))}°`,
		};
	}

	return {draw, resize, fieldAt, pulse, orbitOf: index => planetByField.get(index).orbit + 1, coordOf};
}
