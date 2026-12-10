// Aired season counts for My List's new-season check: GET /api/seasons?ids=1,2,3 → { "1": { aired: 4, ended: false }, "2": { aired: 1, ended: true } }
// Unknown shows are left out. Up to 50 ids per request.
// One series' full season list (for editing it from My List): GET /api/seasons?id=1 → Season[]
import { error, json } from '@sveltejs/kit';
import { airedStatus, tvSeasons, cdnCache } from '#lib/server/tmdb.js';

export async function GET({ url, setHeaders }) {
	if (url.searchParams.has('id')) {
		const id = Number(url.searchParams.get('id'));
		if (!Number.isInteger(id) || id < 1) error(400, 'Bad id');
		const s = await tvSeasons(id).catch((e) => (console.error(e), error(502, 'Season lookup failed')));
		if (!s) error(404, 'Unknown show');
		cdnCache(setHeaders);
		return json(s);
	}
	const ids = [...new Set((url.searchParams.get('ids') ?? '').split(',').map(Number))].filter((n) => Number.isInteger(n) && n > 0);
	if (ids.length > 50) error(400, 'Up to 50 ids');
	try {
		const found = await Promise.all(ids.map(airedStatus));
		cdnCache(setHeaders);
		return json(Object.fromEntries(ids.flatMap((id, i) => (found[i] === null ? [] : [[id, found[i]]]))));
	} catch (e) {
		console.error(e);
		error(502, 'Season lookup failed');
	}
}
