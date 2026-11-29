import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = path.dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));
export const OUT = path.join(ROOT, 'dist');
export const SITE_URL = (process.env.SITE_URL || 'https://orbis.example.com').replace(/\/+$/, '');
export let BASE_PATH = (process.env.BASE_PATH || '').trim().replace(/\/+$/, '');
if (BASE_PATH && !BASE_PATH.startsWith('/')) BASE_PATH = `/${BASE_PATH}`;
