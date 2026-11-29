import {tempo} from './tempo.js';

/* Deep-space star field. Slow drift, pointer parallax, theme aware. */
export function initStars() {
	const canvas = document.querySelector('[data-stars]');
	if (!canvas) return;
	const context = canvas.getContext('2d');
	if (!context) return;

	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	const still = document.body.dataset.page === 'list';
	let width = 0;
	let height = 0;
	let pixelRatio = 1;
	let stars = [];
	let frame = 0;
	let lastFrame = 0;
	let time = 0;
	let pointerX = 0;
	let pointerY = 0;
	let targetX = 0;
	let targetY = 0;
	let visible = true;

	const seed = n => {
		const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
		return x - Math.floor(x);
	};

	const build = () => {
		const count = Math.round(Math.min(240, Math.max(90, (width * height) / 11000)));
		stars = Array.from({length: count}, (_, i) => ({
			x: seed(i + 1),
			y: seed(i + 47.3),
			r: .35 + seed(i + 91.7) * 1.15,
			a: .16 + seed(i + 13.1) * .6,
			drift: .05 + seed(i + 71.7) * .2,
			phase: seed(i + 5.3) * Math.PI * 2,
			hue: seed(i + 33.9) > .92 ? 'red' : seed(i + 55.1) > .8 ? 'blue' : 'plain',
		}));
	};

	const draw = () => {
		const dark = document.documentElement.dataset.theme !== 'light';
		context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
		context.clearRect(0, 0, width, height);
		for (const star of stars) {
			const twinkle = .68 + Math.sin(tempo(time) + star.phase) * .32;
			const x = star.x * width + pointerX * star.r * 9;
			const y = ((star.y * height + time * .004 * star.drift) % height + height) % height + pointerY * star.r * 9;
			const alpha = star.a * twinkle * (dark ? 1 : .5);
			if (star.hue === 'blue') context.fillStyle = dark ? `rgba(217, 211, 195, ${alpha})` : `rgba(95, 90, 78, ${alpha})`;
			else if (star.hue === 'red') context.fillStyle = dark ? `rgba(215, 189, 146, ${alpha})` : `rgba(105, 75, 50, ${alpha})`;
			else context.fillStyle = dark ? `rgba(242, 239, 231, ${alpha})` : `rgba(21, 19, 15, ${alpha})`;
			context.beginPath();
			context.arc(x, y, star.r, 0, Math.PI * 2);
			context.fill();
			if (star.r > 1.2 && dark) {
				context.globalAlpha = alpha * .18;
				context.beginPath();
				context.arc(x, y, star.r * 3.2, 0, Math.PI * 2);
				context.fill();
				context.globalAlpha = 1;
			}
		}
	};

	const animate = now => {
		if (!lastFrame || now - lastFrame >= 33) {
			time += lastFrame ? Math.min(now - lastFrame, 80) : 16;
			lastFrame = now;
			pointerX += (targetX - pointerX) * .05;
			pointerY += (targetY - pointerY) * .05;
			draw();
		}
		frame = requestAnimationFrame(animate);
	};

	const sync = () => {
		const run = !still && visible && !document.hidden && !motion.matches;
		if (run && !frame) frame = requestAnimationFrame(animate);
		if (!run && frame) {
			cancelAnimationFrame(frame);
			frame = 0;
			lastFrame = 0;
		}
		if (!run) draw();
	};

	const resize = () => {
		width = window.innerWidth;
		height = window.innerHeight;
		pixelRatio = Math.min(devicePixelRatio || 1, 2);
		canvas.width = Math.round(width * pixelRatio);
		canvas.height = Math.round(height * pixelRatio);
		build();
		draw();
	};

	window.addEventListener('resize', resize, {passive: true});
	window.addEventListener('pointermove', event => {
		if (event.pointerType === 'touch') return;
		targetX = event.clientX / width - .5;
		targetY = event.clientY / height - .5;
	}, {passive: true});
	window.addEventListener('pointerleave', () => {
		targetX = 0;
		targetY = 0;
	}, {passive: true});
	document.addEventListener('visibilitychange', sync);
	motion.addEventListener('change', sync);
	if ('IntersectionObserver' in window) {
		new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			sync();
		}).observe(canvas);
	}
	new MutationObserver(sync).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
	resize();
	sync();
}
