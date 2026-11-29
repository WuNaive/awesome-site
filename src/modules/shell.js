import {doc, lang} from './context.js';

export function initShell() {
	const themeButton = document.querySelector('[data-theme-toggle]');
	const themeMeta = document.querySelector('[data-theme-color]');
	const langSwitch = document.querySelector('[data-lang-switch]');

	const syncLangSwitch = () => {
		if (!langSwitch) return;
		const url = new URL(langSwitch.href);
		url.search = window.location.search;
		url.hash = window.location.hash;
		langSwitch.href = url.href;
	};
	syncLangSwitch();
	window.addEventListener('popstate', syncLangSwitch);
	window.addEventListener('orbis:url', syncLangSwitch);
	if (langSwitch) {
		langSwitch.addEventListener('pointerdown', syncLangSwitch);
		langSwitch.addEventListener('focus', syncLangSwitch);
		langSwitch.addEventListener('click', event => {
			if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			syncLangSwitch();
			window.location.assign(langSwitch.href);
		});
	}

	const applyTheme = theme => {
		doc.setAttribute('data-theme', theme);
		if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#0a0908' : '#f4f1e8');
		if (themeButton) {
			themeButton.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
			themeButton.setAttribute('title', theme === 'dark'
				? (lang === 'zh' ? '切换到浅色模式' : 'Switch to light mode')
				: (lang === 'zh' ? '切换到深色模式' : 'Switch to dark mode'));
		}
		document.dispatchEvent(new CustomEvent('orbis:theme', {detail: {theme}}));
	};

	applyTheme(doc.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

	if (themeButton) {
		themeButton.addEventListener('click', () => {
			const next = doc.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
			const commit = () => {
				applyTheme(next);
				try {
					localStorage.setItem('orbis-theme', next);
				} catch {
					/* storage may be unavailable */
				}
			};
			const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			commit();
			if (reduced) return;
			const scan = document.createElement('div');
			scan.className = 'boot-scan';
			scan.setAttribute('aria-hidden', 'true');
			document.body.append(scan);
			scan.addEventListener('animationend', () => scan.remove(), {once: true});
			window.setTimeout(() => scan.remove(), 1400);
		});
	}

	/* ---------------- UTC mission clock ---------------- */

	const clock = document.querySelector('[data-clock]');
	if (clock) {
		const format = new Intl.DateTimeFormat('en-GB', {
			timeZone: 'UTC',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false,
		});
		const tick = () => {
			clock.textContent = `UTC ${format.format(new Date())}`;
		};
		tick();
		window.setInterval(tick, 1000);
	}

	/* ---------------- Header + reading progress ---------------- */

	const header = document.querySelector('[data-header]');
	const progress = document.querySelector('[data-progress]');
	const stage = document.querySelector('[data-masthead-stage]');
	let frame = 0;

	const paintScroll = () => {
		frame = 0;
		const top = window.scrollY || 0;
		if (header) header.dataset.scrolled = top > 8 ? 'true' : 'false';
		if (progress) {
			const max = doc.scrollHeight - window.innerHeight;
			const ratio = max > 0 ? Math.min(1, Math.max(0, top / max)) : 0;
			progress.style.transform = `scaleX(${ratio.toFixed(4)})`;
		}
		if (stage) {
			const rect = stage.getBoundingClientRect();
			const head = header ? header.offsetHeight : 0;
			const exit = Math.min(1, Math.max(0, (head - rect.top) / rect.height));
			stage.style.setProperty('--exit', exit.toFixed(3));
		}
	};

	const onScroll = () => {
		if (!frame) frame = window.requestAnimationFrame(paintScroll);
	};

	window.addEventListener('scroll', onScroll, {passive: true});
	window.addEventListener('resize', onScroll, {passive: true});
	paintScroll();

	const toTop = document.querySelector('[data-to-top]');
	if (toTop) {
		toTop.addEventListener('click', () => {
			const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			window.scrollTo({top: 0, behavior: reduced ? 'auto' : 'smooth'});
		});
	}
}
