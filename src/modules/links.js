import {COPY} from './context.js';
import {loadLists, readingHref} from './catalog.js';

export function initRandomLinks() {
	const randomButtons = Array.from(document.querySelectorAll('[data-random]'));
	const warm = () => {
		loadLists().catch(() => {});
	};
	for (const button of randomButtons) {
		button.addEventListener('pointerenter', warm, {once: true});
		button.addEventListener('focus', warm, {once: true});
		button.addEventListener('click', () => {
			button.setAttribute('aria-busy', 'true');
			loadLists().then(items => {
				button.removeAttribute('aria-busy');
				const copies = items.filter(item => item.hasSource);
				if (!copies.length) return;
				const pick = copies[Math.floor(Math.random() * copies.length)];
				window.location.assign(readingHref(pick));
			}).catch(() => {
				button.removeAttribute('aria-busy');
				button.title = COPY.randomError;
			});
		});
	}
}
