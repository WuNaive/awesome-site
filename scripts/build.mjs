import {translationSections} from './render/translation-store.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {writeAssets} from './render/assets.mjs';
import {allLists, BUILD_DATE, counts, data, sections, sourceCount} from './render/catalog.mjs';
import {BASE_PATH, OUT, ROOT, SITE_URL} from './render/config.mjs';
import {guides} from './render/editorial.mjs';
import {prefixFor} from './render/html.mjs';
import {aboutPage} from './render/pages/about.mjs';
import {allPage} from './render/pages/directory.mjs';
import {guidePage} from './render/pages/guide.mjs';
import {snapshots, docRoute, fileRoute, originalBytes} from './render/snapshots.mjs';
import {master, readingPage} from './render/pages/reading.mjs';
import {homePage} from './render/pages/home.mjs';
import {notFoundPage} from './render/pages/not-found.mjs';
import {sectionPage} from './render/pages/section.mjs';
import {buildSearchIndex} from './render/search-index.mjs';

function write(rel, content) {
	const target = path.join(OUT, rel);
	fs.mkdirSync(path.dirname(target), {recursive: true});
	fs.writeFileSync(target, content);
}

function copy(src, dest) {
	fs.mkdirSync(path.dirname(path.join(OUT, dest)), {recursive: true});
	fs.copyFileSync(path.join(ROOT, src), path.join(OUT, dest));
}

fs.rmSync(OUT, {recursive: true, force: true});


const pages = [];
function emit(lang, pagePath, html) {
	write(`${prefixFor(lang)}${pagePath}index.html`, html);
	pages.push({lang, path: pagePath});
}
function emitReader(lang, item) {
	const folder = item === master ? 'upstream' : item.detailPath.split('/')[2];
	const snap = snapshots.get(folder);
	if (!snap) return emit(lang, item.detailPath, readingPage(lang,item));
	for (const doc of snap.docs) emit(lang,docRoute(snap,doc),readingPage(lang,item,doc));
}

for (const lang of ['zh', 'en']) {
	emit(lang,'/',homePage(lang));
	emit(lang,'/all/',allPage(lang));
	emit(lang,'/about/',aboutPage(lang));
	for (const guide of guides) emit(lang, `/guides/${guide.id}/`, guidePage(lang, guide));
	emitReader(lang, master);
	sections.forEach((section, i) => {
		emit(lang, `/c/${section.slug}/`, sectionPage(lang, section, sections[i - 1], sections[i + 1]));
		for (const item of section.items) {
			if (item.detailPath !== master.detailPath) emitReader(lang,item);
		}
	});
}
for (const snap of snapshots.values()) {
	for (const file of Object.keys(snap.files)) write(fileRoute(snap,file),originalBytes(snap,file));
}

write('404.html', notFoundPage('zh'));
write('en/404.html', notFoundPage('en'));

// Search data (shared by both languages)
const searchData = allLists.map(item => {
	const snapshot = snapshots.get(item.detailPath.split('/')[2]);
	return [
		item.name,
		item.url,
		item.desc,
		item.sectionSlug,
		item.sectionZh,
		item.sectionEn,
		item.group || item.parent || '',
		item.detailPath,
		item.hasSource,
		item.resourceTerms,
		translationSections(snapshot, snapshot?.primary)
			.map(({id,title,keywords,original}) => [id,title,keywords,original || title]),
		item.chinesePath,
		item.language || null,
	];
});
write('data/lists.json', JSON.stringify(searchData));

const searchIndex = buildSearchIndex({
	lists: allLists,
	guides,
	generatedAt: BUILD_DATE,
	translatedSections: item => {
		const snapshot = snapshots.get(item.detailPath.split('/')[2]);
		return translationSections(snapshot, snapshot?.primary);
	},
});
write('data/search/manifest.json', JSON.stringify(searchIndex.manifest));
write(`data/search/${searchIndex.manifest.base}`, searchIndex.baseJson);
for (const shard of searchIndex.shardFiles) write(`data/search/${shard.path}`, shard.content);

write('data/meta.json', JSON.stringify({
	generatedAt: BUILD_DATE.toISOString(),
	source: data.source,
	stats: {...counts, upstreamReadmes: sourceCount,
		upstreamDocuments: [...snapshots.values()].reduce((total,snap) => total + snap.docs.length,0),
		upstreamChineseReadmes: [...snapshots.values()].filter(snap => snap.chinese).length},
}));

writeAssets(write, copy);
copy('src/favicon.svg', 'favicon.svg');
copy('src/apple-touch-icon.png', 'apple-touch-icon.png');
copy('src/icon-192.png', 'icon-192.png');
copy('src/icon-512.png', 'icon-512.png');
copy('src/og.png', 'og.png');

const manifest = {
	name: 'ORBIS',
	short_name: 'ORBIS',
	description: 'Awesome 原文阅读与仓库索引。',
	lang: 'zh-CN',
	id: `${BASE_PATH}/`,
	start_url: `${BASE_PATH}/`,
	scope: `${BASE_PATH}/`,
	display: 'standalone',
	background_color: '#0a0908',
	theme_color: '#0a0908',
	icons: [
		{src: `${BASE_PATH}/favicon.svg`, sizes: 'any', type: 'image/svg+xml'},
		{src: `${BASE_PATH}/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any'},
		{src: `${BASE_PATH}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any'},
		{src: `${BASE_PATH}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable'},
		{src: `${BASE_PATH}/apple-touch-icon.png`, sizes: '180x180', type: 'image/png'},
	],
};
write('site.webmanifest', JSON.stringify(manifest, null, 2));
write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/data/search/manifest.json
  Cache-Control: no-cache

/data/*
  Cache-Control: public, max-age=3600

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`);
write('.nojekyll', '');

const sitemapEntries = pages.map(page => {
	const loc = `${SITE_URL}${BASE_PATH}${prefixFor(page.lang)}${page.path}`;
	const alternates = [
		`<xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE_URL}${BASE_PATH}${page.path}"/>`,
		`<xhtml:link rel="alternate" hreflang="en" href="${SITE_URL}${BASE_PATH}/en${page.path}"/>`,
		`<xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}${BASE_PATH}${page.path}"/>`,
	].join('');
	return `<url><loc>${loc}</loc><lastmod>${BUILD_DATE.toISOString().slice(0, 10)}</lastmod>${alternates}</url>`;
});
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries.join('\n')}
</urlset>`);

write('robots.txt', `User-agent: *
Allow: /

Sitemap: ${SITE_URL}${BASE_PATH}/sitemap.xml
`);

const totalBytes = fs.readdirSync(OUT, {recursive: true})
	.map(rel => path.join(OUT, rel.toString()))
	.filter(file => fs.existsSync(file) && fs.statSync(file).isFile())
	.reduce((sum, file) => sum + fs.statSync(file).size, 0);

console.log(`✓ Built ${pages.length + 2} pages · ${counts.lists} lists · ${counts.sections} fields`);
console.log(`  output: ${path.relative(process.cwd(), OUT)} (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`);
if (SITE_URL.includes('example.com')) {
	console.warn('⚠ SITE_URL is still the placeholder. Set SITE_URL=https://your-domain.com before deploying.');
}
if (!/^https?:\/\//.test(SITE_URL)) {
	console.warn('⚠ SITE_URL should start with https:// (or http:// for local previews).');
}
