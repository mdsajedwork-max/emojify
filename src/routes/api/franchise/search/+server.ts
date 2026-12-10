// GET /api/franchise/search?q=…  → { stored: [{id,name,cover,count}], tmdb: [{collectionId,name,cover}] }
// Sign-in required. Stored franchises first; TMDB collections not stored yet are offered to be created.
import { error, json } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { search } from '#lib/server/franchise-store.js';

export async function GET({ request, url }) {
	await verifyUser(request);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	try {
		return json(await search(q), { headers: { 'cache-control': 'private, max-age=30' } });
	} catch (e) {
		console.error(e);
		failed(e, 'Search failed');
	}
}
