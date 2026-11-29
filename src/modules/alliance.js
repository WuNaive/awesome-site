export function initAlliance() {
	const root = document.querySelector('[data-alliance]');
	if (!root) return;
	const nodes = Array.from(root.querySelectorAll('[data-node]'));
	const edges = Array.from(root.querySelectorAll('[data-edge]'));
	const warps = Array.from(root.querySelectorAll('[data-warp]'));
	if (!nodes.length) return;

	const codeEl = root.querySelector('[data-alliance-code]');
	const nameEl = root.querySelector('[data-alliance-name]');
	const enEl = root.querySelector('[data-alliance-en]');
	const countEl = root.querySelector('[data-alliance-count]');
	const alliesEl = root.querySelector('[data-alliance-allies]');
	const linkEl = root.querySelector('[data-alliance-link]');
	let current = -1;

	const select = index => {
		if (index === current) return;
		current = index;
		const node = nodes[index];
		const allies = new Set();
		for (const edge of edges) {
			const a = Number(edge.dataset.a);
			const b = Number(edge.dataset.b);
			const incident = a === index || b === index;
			edge.classList.toggle('is-hot', incident);
			if (incident) allies.add(a === index ? b : a);
		}
		nodes.forEach((item, i) => {
			item.classList.toggle('is-selected', i === index);
			item.classList.toggle('is-ally', allies.has(i));
		});
		warps.forEach((warp, i) => warp.classList.toggle('is-hot', i === index));
		if (!node) return;
		codeEl.textContent = node.dataset.code;
		nameEl.textContent = node.dataset.name;
		enEl.textContent = node.dataset.en;
		countEl.textContent = node.dataset.count;
		alliesEl.textContent = node.dataset.allies;
		linkEl.href = node.getAttribute('href');
	};

	for (const [index, node] of nodes.entries()) {
		node.addEventListener('pointerenter', () => select(index));
		node.addEventListener('focus', () => select(index));
	}
	select(0);
}
