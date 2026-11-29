import {createFieldMapRenderer} from './radar-renderer.js';

export function initRadar() {
	const canvas = document.querySelector('[data-radar]');
	if (!canvas) return;
	const stage = document.querySelector('[data-masthead-stage]');
	if (!stage) return;
	let fields = [];
	try {
		fields = JSON.parse(canvas.dataset.fields || '[]');
	} catch {
		return;
	}
	if (!fields.length) return;

	const core = document.querySelector('.masthead__o');
	const anchor = document.querySelector('[data-probe-anchor]');
	const renderer = createFieldMapRenderer(canvas, fields, {centerEl: core, terminalEl: anchor});
	if (!renderer) return;

	const panel = document.querySelector('[data-signal-panel]');
	const panelCode = panel?.querySelector('[data-probe-code]');
	const panelName = panel?.querySelector('[data-probe-name]');
	const panelSamples = panel?.querySelector('[data-probe-samples]');
	const panelCount = panel?.querySelector('[data-probe-count]');
	const panelAllies = panel?.querySelector('[data-probe-ally-list]');
	const panelLink = panel?.querySelector('[data-probe-link]');
	const hintEl = stage.querySelector('[data-radar-hint]');
	const station = stage.querySelector('.sector-station');
	const lock = station.querySelector('[data-sector-lock]');
	const lockCode = station.querySelector('[data-lock-code]');
	const lockName = station.querySelector('[data-lock-name]');
	const lockCount = station.querySelector('[data-lock-count]');
	const lockSamples = station.querySelector('[data-lock-samples]');
	const lockAllies = station.querySelector('[data-lock-allies]');
	const lockCoord = station.querySelector('[data-lock-coord]');
	const copyButton = station.querySelector('[data-lock-copy]');
	const copyState = station.querySelector('[data-lock-copy-state]');
	const motionButton = document.querySelector('[data-radar-motion]');
	const motionLabel = document.querySelector('[data-radar-motion-label]');
	const focusButton = document.querySelector('[data-radar-focus]');
	const focusLabel = document.querySelector('[data-radar-focus-label]');
	const webButton = document.querySelector('[data-radar-web]');
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	let paused = motion.matches;
	let focused = false;
	let woven = false;
	let selected = 0;
	let hovered = -1;
	let visible = true;
	let frame = 0;
	let lastFrame = 0;
	let time = 0;
	let pointer = 0;
	let camera = 0;
	let hintTimer = 0;
	let copyTimer = 0;
	let probePoint = null;
	let coordAt = -1e9;
	let allyHover = -1;
	let engaged = false;

	const draw = () => renderer.draw({time, camera, selected, hovered: hovered >= 0 ? hovered : allyHover, focused, paused, web: woven, pointer: probePoint ? {x: probePoint.x, y: probePoint.y} : null});

	const setAllyHover = index => {
		if (allyHover === index) return;
		allyHover = index;
		draw();
	};

	const resize = () => {
		renderer.resize();
		draw();
	};

	const fillAllyLinks = (container, field, withName) => {
		if (!container) return;
		container.replaceChildren();
		field.allies.forEach((ally, i) => {
			if (i) {
				const dot = document.createElement('i');
				dot.setAttribute('aria-hidden', 'true');
				dot.textContent = '·';
				container.append(dot);
			}
			const link = document.createElement('a');
			link.href = ally.href;
			link.textContent = withName ? `${ally.code} ${ally.name}` : ally.code;
			link.title = `${ally.code} ${ally.name}`;
			link.addEventListener('pointerenter', () => setAllyHover(ally.index));
			link.addEventListener('pointerleave', () => {
				if (allyHover === ally.index) setAllyHover(-1);
			});
			link.addEventListener('focus', () => setAllyHover(ally.index));
			link.addEventListener('blur', () => {
				if (allyHover === ally.index) setAllyHover(-1);
			});
			container.append(link);
		});
	};

	const updateCoord = () => {
		if (!lockCoord) return;
		const coord = renderer.coordOf(selected);
		if (coord) lockCoord.textContent = `RA ${coord.ra} / DEC ${coord.dec}`;
	};

	const updateReadout = index => {
		const field = fields[index];
		if (!field) return;
		lock.href = field.href;
		lockCode.textContent = field.code;
		lockName.textContent = field.name;
		lockCount.textContent = field.count;
		lockSamples.textContent = `R${String(renderer.orbitOf(index)).padStart(2, '0')} / ${field.samples.join(' · ')}`;
		fillAllyLinks(lockAllies, field, false);
		fillAllyLinks(panelAllies, field, false);
		updateCoord();
		if (panel) {
			if (panelCode) panelCode.textContent = field.code;
			if (panelName) panelName.textContent = field.name;
			if (panelSamples) {
				panelSamples.replaceChildren();
				for (const sample of field.samples) {
					const item = document.createElement('li');
					item.textContent = sample;
					panelSamples.append(item);
				}
			}
			if (panelCount) panelCount.textContent = field.count;
			if (panelLink) panelLink.href = field.href;
		}
	};

	const selectField = index => {
		if (index < 0 || index >= fields.length) return;
		selected = index;
		allyHover = -1;
		window.clearTimeout(copyTimer);
		copyButton?.classList.remove('is-copied');
		if (copyState) copyState.textContent = '';
		updateReadout(index);
		draw();
	};

	const stepper = stage.querySelector('[data-sector-step]');
	stepper.hidden = false;
	for (const button of stepper.querySelectorAll('button')) {
		button.addEventListener('click', () => {
			engaged = true;
			selectField((selected + Number(button.dataset.step) + fields.length) % fields.length);
		});
	}
	motionButton.hidden = false;
	focusButton.hidden = false;
	webButton.hidden = false;
	selectField(0);

	function animate(now) {
		if (!lastFrame || now - lastFrame >= 30) {
			camera += (pointer - camera) * .05;
			time += lastFrame ? Math.min(now - lastFrame, 60) : 16;
			lastFrame = now;
			if (probePoint) updateHover(false);
			if (now - coordAt > 900) {
				coordAt = now;
				updateCoord();
			}
			draw();
		}
		frame = requestAnimationFrame(animate);
	}

	function sync() {
		const run = visible && !document.hidden && !paused;
		if (run && !frame) frame = requestAnimationFrame(animate);
		if (!run && frame) {
			cancelAnimationFrame(frame);
			frame = 0;
			lastFrame = 0;
		}
		if (!run) draw();
	}

	const setMotion = value => {
		paused = value;
		stage.classList.toggle('is-paused', paused);
		const label = paused ? motionButton.dataset.resume : motionButton.dataset.pause;
		motionButton.setAttribute('aria-pressed', String(paused));
		motionButton.setAttribute('aria-label', label);
		motionButton.title = label;
		motionLabel.textContent = label;
		sync();
	};

	motionButton.addEventListener('click', () => setMotion(!paused));

	const setFocused = value => {
		if (focused === value) return;
		focused = value;
		stage.classList.toggle('is-focus', focused);
		if (panel) panel.inert = focused;
		const label = focused ? focusButton.dataset.exit : focusButton.dataset.expand;
		focusButton.setAttribute('aria-pressed', String(focused));
		focusButton.setAttribute('aria-label', label);
		focusButton.title = label;
		focusLabel.textContent = label;
		draw();
	};

	focusButton.addEventListener('click', () => setFocused(!focused));

	webButton.addEventListener('click', () => {
		woven = !woven;
		const label = woven ? webButton.dataset.webOff : webButton.dataset.webOn;
		webButton.setAttribute('aria-pressed', String(woven));
		webButton.setAttribute('aria-label', label);
		webButton.title = label;
		stage.classList.toggle('is-web', woven);
		draw();
	});

	const copyFieldLink = async () => {
		if (!copyButton) return;
		const text = new URL(lock.href, window.location.href).href;
		let copied = false;
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(text);
				copied = true;
			}
		} catch {
			copied = false;
		}
		if (!copied) {
			try {
				const area = document.createElement('textarea');
				area.value = text;
				area.setAttribute('readonly', '');
				area.style.cssText = 'position:fixed;top:-1000px;opacity:0';
				document.body.append(area);
				area.focus();
				area.select();
				copied = document.execCommand('copy');
				area.remove();
			} catch {
				copied = false;
			}
		}
		if (!copied) return;
		copyButton.classList.add('is-copied');
		if (copyState) copyState.textContent = copyButton.dataset.copiedLabel || 'COPIED';
		window.clearTimeout(copyTimer);
		copyTimer = window.setTimeout(() => {
			copyButton.classList.remove('is-copied');
			if (copyState) copyState.textContent = '';
		}, 1600);
	};

	copyButton?.addEventListener('click', copyFieldLink);

	const heroInView = () => {
		const rect = stage.getBoundingClientRect();
		return rect.bottom > 160 && rect.top < window.innerHeight - 80;
	};

	const isTyping = target => target instanceof HTMLElement
		&& (target.matches('input, textarea, select') || target.isContentEditable);

	const isInteractive = target => target instanceof Element
		&& !!target.closest('a, button, input, select, textarea, summary, [contenteditable], [role="button"], [role="link"]');

	document.addEventListener('keydown', event => {
		if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
		if (document.querySelector('dialog[open]')) return;
		if (isTyping(event.target)) return;
		if (event.key === 'Escape' && focused) {
			setFocused(false);
			return;
		}
		if (!heroInView()) return;
		if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
			event.preventDefault();
			engaged = true;
			const step = event.key === 'ArrowRight' ? 1 : -1;
			const next = (selected + step + fields.length) % fields.length;
			selectField(next);
			renderer.pulse(next);
			draw();
		} else if (event.key === 'Enter' && engaged && !isInteractive(event.target)) {
			event.preventDefault();
			window.location.assign(fields[selected].href);
		}
	});

	if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
	if ('IntersectionObserver' in window) {
		new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			sync();
		}).observe(canvas);
	}
	if (!('ResizeObserver' in window)) window.addEventListener('resize', resize, {passive: true});
	document.addEventListener('visibilitychange', sync);
	motion.addEventListener('change', event => setMotion(event.matches));
	document.addEventListener('orbis:theme', resize);
	document.fonts?.ready.then(resize).catch(() => {});

	function showHint(index, x, y, width, height) {
		const field = fields[index];
		const text = `${field.code} · ${field.name} / ${field.count}${index === selected ? ' · OPEN' : ''}`;
		if (hintEl.textContent !== text) hintEl.textContent = text;
		hintEl.hidden = false;
		hintEl.classList.toggle('is-locked', index === selected);
		hintEl.style.left = `${Math.max(6, Math.min(x + 17, width - hintEl.offsetWidth - 6))}px`;
		hintEl.style.top = `${Math.max(6, Math.min(y + 17, height - hintEl.offsetHeight - 6))}px`;
	}

	function updateHover(moved) {
		const {x, y, width, height} = probePoint;
		const index = renderer.fieldAt(x, y, time);
		const changed = index !== hovered;
		if (!moved && !changed) return false;
		hovered = index;
		canvas.classList.toggle('is-selectable', index >= 0);
		if (index >= 0) showHint(index, x, y, width, height);
		else hintEl.hidden = true;
		return changed;
	}

	canvas.addEventListener('pointermove', event => {
		if (event.pointerType === 'touch') return;
		const rect = canvas.getBoundingClientRect();
		probePoint = {x: event.clientX - rect.left, y: event.clientY - rect.top, width: rect.width, height: rect.height};
		pointer = (probePoint.x / rect.width - .5) * .5;
		window.clearTimeout(hintTimer);
		if (updateHover(true) || paused) draw();
	});

	canvas.addEventListener('pointerleave', () => {
		window.clearTimeout(hintTimer);
		hovered = -1;
		probePoint = null;
		canvas.classList.remove('is-selectable');
		pointer = 0;
		hintEl.hidden = true;
		draw();
	});

	canvas.addEventListener('click', event => {
		const rect = canvas.getBoundingClientRect();
		const x = event.clientX - rect.left;
		const y = event.clientY - rect.top;
		const index = renderer.fieldAt(x, y);
		if (index >= 0) {
			const open = index === selected;
			engaged = true;
			renderer.pulse(index, x, y);
			selectField(index);
			showHint(index, x, y, rect.width, rect.height);
			window.clearTimeout(hintTimer);
			if (!probePoint) hintTimer = window.setTimeout(() => {
				hintEl.hidden = true;
			}, 1800);
			if (open) window.location.assign(fields[index].href);
			return;
		}
		renderer.pulse(undefined, x, y);
		draw();
	});

	resize();
	setMotion(paused);
}
