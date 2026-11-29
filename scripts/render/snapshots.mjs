import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {ROOT} from './config.mjs';
import {detectLanguage} from './language.mjs';

const dir = path.join(ROOT, 'src/upstream');
export const snapshots = new Map();
export const bySource = new Map();

for (const folder of fs.readdirSync(dir)) {
	const meta = JSON.parse(fs.readFileSync(path.join(dir, folder, 'meta.json'), 'utf8'));
	if (!/^[\w.-]+$/.test(folder) || !/^[a-f\d]{40}$/.test(meta.commit)) throw new Error('Invalid snapshot ' + folder);
	const snap = {...meta, folder, route: folder === 'upstream' ? '/upstream/' : '/l/' + folder + '/'};
	for (const oid of new Set(Object.values(meta.files))) {
		if (!/^[a-f\d]{40}$/.test(oid)) throw new Error('Invalid source object ' + oid);
		const bytes = fs.readFileSync(path.join(dir, folder, 'files', oid));
		const hash = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
		if (hash !== oid) throw new Error(`Upstream blob mismatch in ${folder}: ${oid}`);
	}
	if (!snap.files[snap.primary] || !snap.docs.includes(snap.primary)) throw new Error('Missing README: ' + folder);
	snap.languages = Object.fromEntries(snap.docs.map(file => {
		const bytes = fs.readFileSync(path.join(dir, folder, 'files', meta.files[file]));
		return [file, detectLanguage(bytes.toString('utf8'))];
	}));
	snap.language = snap.languages[snap.primary];
	snapshots.set(folder, snap);
	bySource.set(new URL(meta.url).pathname.toLowerCase().replace(/\/$/, ''), snap);
}
export const originalBytes = (snap, file) => fs.readFileSync(path.join(dir, snap.folder, 'files', snap.files[file]));
const fileKey = file => createHash('sha256').update(file).digest('hex').slice(0, 16);
export const docRoute = (snap, file) => file === snap.primary ? snap.route : snap.route + 'doc/' + fileKey(file) + '/';
export const sourceFile = (snap, file) => snap.url + '/blob/' + snap.commit + '/' + file.split('/').map(encodeURIComponent).join('/');
export const fileRoute = (snap, file) => '/sources/' + snap.folder + '/' + snap.files[file] +
	(snap.images.includes(file) && !file.toLowerCase().endsWith('.svg') ? path.extname(file).toLowerCase() : '.txt');
