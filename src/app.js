import {page} from './modules/context.js';
import {initStars} from './modules/stars.js';
import {initShell} from './modules/shell.js';
import {initSpotlight} from './modules/spotlight.js';
import {initCounters} from './modules/counters.js';
import {initCommandPalette} from './modules/command.js';
import {initRandomLinks} from './modules/links.js';
import {initHomeSearch} from './modules/home-search.js';
import {initDirectory} from './modules/directory.js';
import {initField} from './modules/field.js';
import {initFinder} from './modules/finder.js';
import {initReader} from './modules/reader.js';

initStars();
initShell();
initSpotlight();
initCounters();
initCommandPalette();
initRandomLinks();
initReader();
initFinder();

if (page === 'directory') initDirectory();
if (page === 'section') initField();
if (document.querySelector('[data-radar]')) {
	initHomeSearch();
	import('./modules/radar.js').then(({initRadar}) => initRadar());
}
