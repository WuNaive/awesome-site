import {href} from '../html.mjs';
import {ICONS} from '../icons.mjs';

export function header(lang, active, t, pagePath) {
	const navItem = (key, p, label, cls = '') => {
		const isActive = active === key;
		return `<a class="site-nav__link ${cls}" href="${href(p, lang)}"${isActive ? ' aria-current="page"' : ''}>${label}</a>`;
	};

	return `<a class="skip-link" href="#main">${t.skip}</a>
<header class="site-head" data-header>
  <div class="container site-head__inner">
    <a class="brand" href="${href('/', lang)}" aria-label="ORBIS">
      <span class="brand__mark">${ICONS.orbit}</span>
      <span class="brand__word">ORBIS</span>
    </a>
    <nav class="site-nav" aria-label="${lang === 'zh' ? '主导航' : 'Main'}">
      ${navItem('sections', '/#sectors', t.navSections, 'nav-fields')}
      ${navItem('all', '/all/', t.navAll)}
      ${navItem('original', '/upstream/', lang === 'zh' ? '原文' : 'Original')}
      ${navItem('about', '/about/', t.navAbout, 'hide-sm')}
    </nav>
    <div class="site-tools">
      <button class="tool-btn" type="button" data-command-trigger hidden aria-label="${lang === 'zh' ? '快速搜索' : 'Quick search'}" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k">
        ${ICONS.search}<kbd data-command-key>⌘K</kbd>
      </button>
      <a class="tool-btn" href="${href(pagePath, lang === 'zh' ? 'en' : 'zh')}" hreflang="${lang === 'zh' ? 'en' : 'zh-CN'}" data-lang-switch aria-label="${t.langSwitchLabel}">${t.langSwitch}</a>
      <button class="tool-btn theme-toggle" type="button" data-theme-toggle aria-label="${t.themeLabel}" title="${t.themeLabel}">
        ${ICONS.moon}${ICONS.sun}
      </button>
    </div>
  </div>
  <div class="progress" aria-hidden="true"><i data-progress></i></div>
</header>`;
}
