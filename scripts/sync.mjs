// Restore missing or damaged files from the exact commits recorded in src/upstream.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {ROOT} from './render/config.mjs';

const dir = path.join(ROOT, 'src/upstream');
const blobId = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
const atomicWrite = async (file, bytes) => {
	const temp = file + '.' + randomUUID() + '.tmp';
	try { await fs.writeFile(temp,bytes); await fs.rename(temp,file); }
	finally { await fs.rm(temp,{force:true}); }
};
let restored = 0;
for (const folder of await fs.readdir(dir)) {
	const snap = JSON.parse(await fs.readFile(path.join(dir,folder,'meta.json'),'utf8'));
	const repo = new URL(snap.url);
	if (repo.origin !== 'https://github.com' || !/^\/[\w.-]+\/[\w.-]+$/.test(repo.pathname) || !/^[a-f0-9]{40}$/.test(snap.commit)) throw new Error('Invalid snapshot ' + folder);
	const base = path.join(dir,folder,'files');
	await fs.mkdir(base,{recursive:true});
	for (const [name, oid] of Object.entries(snap.files)) {
		if (!/^[a-f0-9]{40}$/.test(oid)) throw new Error('Invalid blob ID');
		const file = path.join(base,oid);
		let bytes = await fs.readFile(file).catch(error => { if (error.code !== 'ENOENT') throw error; });
		if (!bytes || blobId(bytes) !== oid) {
			const url = 'https://raw.githubusercontent.com' + repo.pathname + '/' + snap.commit + '/' + name.split('/').map(encodeURIComponent).join('/');
			const res = await fetch(url,{signal:AbortSignal.timeout(30000)});
			if (!res.ok) throw new Error('HTTP ' + res.status + ': ' + url);
			bytes = Buffer.from(await res.arrayBuffer());
			if (blobId(bytes) !== oid) throw new Error('Source hash mismatch: ' + url);
			await atomicWrite(file,bytes);
			restored++;
		}
		if (folder === 'upstream' && name === snap.primary) {
			const source = path.join(ROOT,'src/awesome.md');
			const catalog = await fs.readFile(source);
			if (!catalog.equals(bytes)) await atomicWrite(source,bytes);
		}
	}
}
console.log(`Verified pinned upstream documents. Restored ${restored} files.`);
