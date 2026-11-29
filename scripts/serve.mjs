#!/usr/bin/env node
/**
 * Minimal static preview server for dist/.
 * Clean URLs, correct content types, no dependencies.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const PORT = Number(process.env.PORT) || 4173;
let BASE = (process.env.BASE_PATH || '').trim().replace(/\/+$/, '');
if (BASE && !BASE.startsWith('/')) BASE = `/${BASE}`;

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.webp': 'image/webp',
	'.ico': 'image/x-icon',
	'.xml': 'application/xml; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8',
	'.webmanifest': 'application/manifest+json; charset=utf-8',
};

if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
	console.error('dist/ is empty. Run `npm run build` first.');
	process.exit(1);
}

const send = (res, status, file) => {
	const ext = path.extname(file);
	res.writeHead(status, {
		'content-type': TYPES[ext] || 'application/octet-stream',
		'cache-control': 'no-store',
		'x-content-type-options': 'nosniff',
	});
	fs.createReadStream(file).pipe(res);
};

const server = http.createServer((req, res) => {
	const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
	let pathname;
	try {
		pathname = decodeURIComponent(url.pathname);
	} catch {
		res.writeHead(400).end('Bad request');
		return;
	}

	if (BASE) {
		if (pathname === BASE) pathname = '/';
		else if (pathname.startsWith(`${BASE}/`)) pathname = pathname.slice(BASE.length);
		else pathname = '/__not_found__';
	}

	const safe = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
	let file = path.join(ROOT, safe);

	if (!file.startsWith(ROOT)) {
		res.writeHead(403).end('Forbidden');
		return;
	}

	if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
		file = path.join(file, 'index.html');
	} else if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) {
		file = `${file}.html`;
	} else if (!fs.existsSync(file) && fs.existsSync(path.join(file, 'index.html'))) {
		file = path.join(file, 'index.html');
	}

	if (fs.existsSync(file) && fs.statSync(file).isFile()) {
		send(res, 200, file);
		return;
	}

	const notFound = path.join(ROOT, '404.html');
	if (fs.existsSync(notFound)) send(res, 404, notFound);
	else res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'}).end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
	console.log(`ORBIS preview → http://127.0.0.1:${PORT}${BASE}/`);
});
