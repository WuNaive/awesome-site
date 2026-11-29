import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {ROOT} from './config.mjs';

const styles = [
	'foundation',
	'chrome',
	'home',
	'search',
	'fieldmap',
	'directory',
	'about',
	'not-found',
	'command',
	'list',
	'guide',
	'responsive',
].map(name => `styles/${name}.css`);

const moduleDir = path.join(ROOT, 'src/modules');
const scripts = ['app.js', ...fs.readdirSync(moduleDir)
	.filter(file => file.endsWith('.js'))
	.sort()
	.map(file => `modules/${file}`)];

const readSource = file => fs.readFileSync(path.join(ROOT, 'src', file), 'utf8');
const css = styles.map(readSource).join('\n');
const hash = createHash('sha256').update(css);
for (const script of scripts) hash.update(script).update(readSource(script));
export const assetDirectory = `assets/${hash.digest('hex').slice(0, 12)}`;

export function writeAssets(write, copy) {
	write(`${assetDirectory}/styles.css`, css);
	for (const script of scripts) copy(`src/${script}`, `${assetDirectory}/${script}`);
}
