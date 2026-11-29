/* Count-up telemetry. Server-rendered values stay in place without JS. */
export function initCounters() {
	const nodes = Array.from(document.querySelectorAll('[data-count]'));
	if (!nodes.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

	const run = node => {
		const target = Number(node.dataset.count) || 0;
		const start = performance.now();
		const duration = 900;
		const frame = now => {
			const progress = Math.min(1, (now - start) / duration);
			const eased = 1 - (1 - progress) ** 3;
			node.textContent = String(Math.round(target * eased));
			if (progress < 1) requestAnimationFrame(frame);
			else node.textContent = String(target);
		};
		requestAnimationFrame(frame);
	};

	if (!('IntersectionObserver' in window)) {
		nodes.forEach(run);
		return;
	}
	const observer = new IntersectionObserver(entries => {
		for (const entry of entries) {
			if (!entry.isIntersecting) continue;
			run(entry.target);
			observer.unobserve(entry.target);
		}
	}, {threshold: .4});
	nodes.forEach(node => observer.observe(node));
}
