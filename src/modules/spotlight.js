/* Pointer-tracked spotlight coordinates for cards and panels. */
export function initSpotlight() {
	const selector = '.sector, .record, .signal, .cta-panel';
	document.addEventListener('pointermove', event => {
		const target = event.target instanceof Element ? event.target.closest(selector) : null;
		if (!target) return;
		const rect = target.getBoundingClientRect();
		target.style.setProperty('--mx', `${event.clientX - rect.left}px`);
		target.style.setProperty('--my', `${event.clientY - rect.top}px`);
	}, {passive: true});
}
