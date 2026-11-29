import {base} from './context.js';
import {matchTermShards, mergeTermMatches, parseSearchRow, searchBase, searchTokens, bucketForPrefix} from './search-core.js';

const manifestPath = `${base}/data/search/manifest.json`;

let indexPromise = null;
let manifest = null;
let items = [];
let shardCache = new Map();

const fetchJson = async url => {
	const response = await fetch(url, {credentials: 'same-origin'});
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	return response.json();
};

export function loadSearchIndex() {
	if (!indexPromise) {
		indexPromise = fetchJson(manifestPath)
			.then(async data => {
				if (!data || data.schemaVersion !== 1 || !data.base) throw new Error('Unsupported search manifest');
				const readRelease = async release => {
					const body = await fetchJson(`${base}/data/search/${release.base}`);
					if (body.releaseId !== release.releaseId) throw new Error('Search release mismatch');
					return body;
				};
				let body;
				try {
					body = await readRelease(data);
				} catch {
					const fresh = await fetchJson(`${manifestPath}?v=${Date.now()}`);
					body = await readRelease(fresh);
					data = fresh;
				}
				manifest = data;
				items = (body.rows || []).map(parseSearchRow);
				return {manifest: data, items};
			})
			.catch(error => {
				indexPromise = null;
				throw error;
			});
	}
	return indexPromise;
}

export const getManifest = () => manifest;
export const getItems = () => items;

export function resetSearchIndex() {
	indexPromise = null;
	manifest = null;
	items = [];
	shardCache = new Map();
}

export function resetTermShards() {
	shardCache = new Map();
}

async function loadTermShards(tokens) {
	if (!manifest) throw new Error('Index not loaded');
	const buckets = [...new Set(tokens.map(token => bucketForPrefix(token.slice(0, 2))))];
	await Promise.all(buckets.map(async bucket => {
		if (shardCache.has(bucket)) return;
		const body = await fetchJson(`${base}/data/search/${manifest.terms.dir}${bucket}.json`);
		if (body.schemaVersion !== manifest.terms.version) throw new Error('Search shard version mismatch');
		shardCache.set(bucket, body.tokens || []);
	}));
	return shardCache;
}

export async function searchAll(query, {section = 'all', lang = 'zh'} = {}) {
	const loaded = await loadSearchIndex();
	const result = searchBase(loaded.items, query, {section, lang});
	if (!result.query) return {...result, termStatus: 'skipped'};
	const tokens = searchTokens(result.query);
	if (!tokens.length) return {...result, termStatus: 'skipped'};
	try {
		const shards = await loadTermShards(tokens);
		const terms = matchTermShards(loaded.items, tokens, shards)
			.filter(item => section === 'all' || item.sectionSlug === section);
		return {...(terms.length ? mergeTermMatches(result, terms) : result), termStatus: 'ready'};
	} catch {
		return {...result, termStatus: 'error'};
	}
}
