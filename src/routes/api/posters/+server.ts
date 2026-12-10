// Poster URLs for the login backdrop: GET /api/posters → string[] (trending this week)
import { json } from '@sveltejs/kit';
import { trending, cdnCache } from '#lib/server/tmdb.js';

export async function GET({ setHeaders }) {
	const posters = (await trending()).map((t) => t.poster).filter((p): p is string => !!p);
	cdnCache(setHeaders, { failed: false });
	return json(posters);
}
