import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile as run} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {ROOT} from './render/config.mjs';
import {parseAwesome} from './parse.mjs';

const git = promisify(run);
const dir = path.join(ROOT,'src/upstream/upstream');
const metaFile = path.join(dir,'meta.json');
const original = JSON.parse(await fs.readFile(metaFile,'utf8'));
const temp = await fs.mkdtemp(path.join(os.tmpdir(),'orbis-master-'));
const manifestTemp = metaFile + '.' + randomUUID();
try {
	await git('git',['clone','--quiet','--depth','1','--no-checkout','https://github.com/sindresorhus/awesome.git',temp],{timeout:90000});
	const command = async args => (await git('git',['-C',temp,...args],{encoding:'buffer',maxBuffer:32*1024*1024})).stdout;
	const commit = (await command(['rev-parse','HEAD'])).toString().trim();
	if (commit !== original.commit) {
		const files = {};
		for (const name of Object.keys(original.files)) {
			const spec = commit + ':' + name;
			const oid = (await command(['rev-parse',spec])).toString().trim();
			const bytes = await command(['cat-file','blob',oid]);
			if (name === original.primary) {
				const parsed = parseAwesome(bytes.toString('utf8'));
				if (parsed.skipped || !parsed.sections.some(s => s.name === 'Platforms') ||
					!parsed.sections.some(s => s.name === 'Related')) throw new Error('Unrecognised Awesome catalog layout.');
			}
			if (original.licenses.includes(name) && oid !== original.files[name]) throw new Error('Upstream licence changed. Review it before updating the snapshot.');
			await fs.writeFile(path.join(dir,'files',oid),bytes);
			files[name] = oid;
		}
		await fs.writeFile(manifestTemp,JSON.stringify({...original,commit,files},null,2)+'\n');
		await fs.rename(manifestTemp,metaFile);
	}
	console.log('Awesome revision: ' + commit);
} finally {
	await fs.rm(manifestTemp,{force:true});
	await fs.rm(temp,{force:true,recursive:true});
}
