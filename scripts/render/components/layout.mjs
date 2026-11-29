import {BASE_PATH, SITE_URL} from '../config.mjs';
import {assetDirectory} from '../assets.mjs';
import {absolute, asset, esc} from '../html.mjs';
import {T} from '../copy.mjs';
import {header} from './header.mjs';
import {footer} from './footer.mjs';
import {commandPalette} from './search.mjs';

function headScript() {
	return `(function(){try{var k='orbis-theme';var s=localStorage.getItem(k);if(s!=='light'&&s!=='dark'){s='dark';}document.documentElement.setAttribute('data-theme',s);}catch(e){document.documentElement.setAttribute('data-theme','dark');}try{var r='orbis-reader-size';var v=localStorage.getItem(r);if(['standard','large','xlarge'].indexOf(v)<0){v='standard';}document.documentElement.setAttribute('data-reader-size',v);}catch(e){document.documentElement.setAttribute('data-reader-size','standard');}document.documentElement.classList.add('js');})();`;
}

export function layout({lang, active, path: pagePath, title, description, body, jsonld = [], bodyAttrs = '', noindex = false}) {
	const t = T[lang];
	const canonical = absolute(pagePath, lang);
	const altZh = `${SITE_URL}${BASE_PATH}${pagePath}`;
	const altEn = `${SITE_URL}${BASE_PATH}/en${pagePath}`;
	const themeColor = '#0a0908';

	return `<!doctype html>
<html lang="${t.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<script>${headScript()}</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="zh-CN" href="${altZh}">
<link rel="alternate" hreflang="en" href="${altEn}">
<link rel="alternate" hreflang="x-default" href="${altZh}">
<meta name="theme-color" content="${themeColor}" data-theme-color>
<meta name="color-scheme" content="dark light">
<link rel="icon" href="${asset('/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${asset('/apple-touch-icon.png')}">
<link rel="manifest" href="${asset('/site.webmanifest')}">
<link rel="stylesheet" href="${asset(`/${assetDirectory}/styles.css`)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ORBIS">
<meta property="og:locale" content="${lang === 'zh' ? 'zh_CN' : 'en_US'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE_URL}${BASE_PATH}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE_URL}${BASE_PATH}/og.png">
<meta name="twitter:image:alt" content="${esc(title)}">
${jsonld.map(obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body data-lang="${lang}" data-base="${BASE_PATH}" ${bodyAttrs}>
<div class="site-bg" aria-hidden="true">
  <canvas class="site-bg__stars" data-stars></canvas>
  <div class="site-bg__grid"></div>
  <div class="site-bg__vignette"></div>
</div>
<div class="boot-scan" aria-hidden="true"></div>
${header(lang, active, t, pagePath)}
<main id="main">
${body}
</main>
${footer(lang, t)}
${commandPalette(lang)}
<script type="module" src="${asset(`/${assetDirectory}/app.js`)}"></script>
</body>
</html>`;
}
