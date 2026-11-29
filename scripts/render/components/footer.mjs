import {href} from '../html.mjs';
import {ICONS} from '../icons.mjs';

export function footer(lang, t) {
	const home = href('/', lang);
	return `<footer class="site-foot">
  <div class="container">
    <div class="site-foot__top">
      <div class="site-foot__brand">
        <a class="site-foot__wordmark" href="${home}">${ICONS.orbit} ORBIS</a>
        <p class="site-foot__status">${t.footerStatus}</p>
      </div>
      <div class="site-foot__cols">
        <div class="site-foot__col">
          <h3>${t.footerBrowse}</h3>
          <ul>
            <li><a href="${home}#sectors">${t.navSections}</a></li>
            <li><a href="${href('/all/', lang)}">${t.navAll}</a></li>
            <li><a href="${href('/about/', lang)}">${t.footerAboutLink}</a></li>
          </ul>
        </div>
        <div class="site-foot__col">
          <h3>${t.footerResources}</h3>
          <ul>
            <li><a href="https://github.com/sindresorhus/awesome" target="_blank" rel="noopener noreferrer">${t.footerSource}</a></li>
            <li><a href="https://awesome.re" target="_blank" rel="noopener noreferrer">${t.footerAwesome}</a></li>
            <li><a href="${href('/about/#contribute', lang)}">${t.footerContrib}</a></li>
          </ul>
        </div>
        <div class="site-foot__col">
          <h3>${t.footerAbout}</h3>
          <ul>
            <li><a href="${href('/about/#license', lang)}">${t.footerLicense}</a></li>
            <li><a href="${href('/about/#deploy', lang)}">${t.footerDeploy}</a></li>
            <li><a href="https://github.com/sindresorhus/awesome/commits.atom" target="_blank" rel="noopener noreferrer">RSS</a></li>
          </ul>
        </div>
      </div>
    </div>
    <div class="site-foot__bottom">
      <p>${t.footerCredit}</p>
      <button class="to-top" type="button" data-to-top>${t.toTop}</button>
    </div>
  </div>
</footer>`;
}
