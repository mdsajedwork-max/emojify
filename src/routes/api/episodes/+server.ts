// A series' episodes by season: GET /api/episodes?id=1399&season=1&season=2 → { "1": Episode[], "2": Episode[] }
// Unknown seasons are left out. Up to 100 seasons per request (a "whole show" tick asks for all of them).
import { error, json } from '@sveltejs/kit';
import { seasonEpisodes, cdnCache } from '#lib/server/tmdb.js';

export async function GET({ url, setHeaders }) {
	const id = Number(url.searchParams.get('id'));
	const seasons = [...new Set(url.searchParams.getAll('season').map(Number))];
	if (!Number.isInteger(id) || id < 1) error(400, 'Bad id');
	if (!seasons.length || seasons.length > 100 || seasons.some((n) => !Number.isInteger(n) || n < 0)) error(400, 'Bad seasons');
	try {
		const found = await Promise.all(seasons.map((n) => seasonEpisodes(id, n)));
		cdnCache(setHeaders);
		return json(Object.fromEntries(seasons.flatMap((n, i) => (found[i] ? [[n, found[i]]] : []))));
	} catch (e) {
		console.error(e);
		error(502, 'Episode lookup failed');
	}
}
