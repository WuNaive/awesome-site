#!/usr/bin/env node
/**
 * Live smoke check for the deployed site.
 * Usage: node scripts/check-live.mjs https://wunaive.github.io/awesome-site/
 */
const base = (process.argv[2] || 'https://wunaive.github.io/awesome-site/').replace(/\/?$/, '/');
const basePath = new URL(base).pathname.replace(/\/$/, '');
const url = path => new URL(path.replace(/^\//, ''), base).href;
const failures = [];

const fetchText = async (path, expected = 200) => {
	const target = url(path);
	const response = await fetch(target, {redirect: 'follow'});
	const body = await response.text();
	if (response.status !== expected) failures.push(`${path}: HTTP ${response.status}, expected ${expected}`);
	return {response, body, target};
};

const expect = (condition, message) => {
	if (!condition) failures.push(message);
};

const home = await fetchText('');
expect(home.body.includes('ORBIS'), 'home: missing ORBIS');
expect(home.body.includes('og:title'), 'home: missing og:title');
expect(home.body.includes(`${basePath}/assets/`), 'home: asset paths do not include the deployment base');
expect(home.body.includes(`<link rel="canonical" href="${base}"`), 'home: canonical does not match the deployment base');

const all = await fetchText('all/');
expect(all.body.includes('data-dir-search'), 'index: missing directory search');
expect(all.body.includes('data-readable-zh'), 'index: missing Chinese coverage filter');

const manifest = await fetchText('data/search/manifest.json');
try {
	const body = JSON.parse(manifest.body);
	expect(body.schemaVersion === 1, 'search manifest: schemaVersion is not 1');
	expect(/^[a-f0-9]{12}$/.test(body.releaseId), 'search manifest: releaseId is not a 12-char hash');
	const baseIndex = await fetchText(`data/search/${body.base}`);
	const payload = JSON.parse(baseIndex.body);
	expect(payload.releaseId === body.releaseId, 'search base: releaseId does not match manifest');
	expect(payload.rows.length >= 600, 'search base: fewer rows than expected');
} catch (error) {
	failures.push(`search manifest: ${error.message}`);
}

const node = await fetchText('l/sindresorhus-awesome-nodejs/');
expect(node.body.includes('本站译文'), 'Node.js page: missing site translation badge');
expect(node.body.includes('section-title--zh'), 'Node.js page: missing translated headings');

const mac = await fetchText('l/jaywcjlove-awesome-mac/');
expect(mac.body.includes('本站译文'), 'Awesome Mac page: missing site translation badge');

const css = await fetchText('l/allthingssmitty-css-protips/');
expect(css.body.includes('本站译文'), 'CSS Protips page: missing site translation badge');

const guide = await fetchText('guides/nodejs-logging/');
expect(guide.body.includes('试运行样例'), 'guide: missing trial-sample label');

const missing = await fetchText('this-page-does-not-exist/', 404);
expect(missing.body.includes('找不到这个页面'), '404 page: wrong body');

const sitemap = await fetchText('sitemap.xml');
expect(sitemap.body.includes(`<loc>${base}`), 'sitemap: URLs do not include the deployment base');

if (failures.length) {
	console.log(`${failures.length} failure(s):`);
	for (const failure of failures) console.log('  ✗ ' + failure);
	process.exit(1);
}
console.log(`✓ Live smoke check passed: ${base}`);
