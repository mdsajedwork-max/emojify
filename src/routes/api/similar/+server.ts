// Titles similar to one: GET /api/similar?type=movie&id=123 → Title[]
import { error, json } from '@sveltejs/kit';
import { recommendations, cdnCache } from '#lib/server/tmdb.js';

export async function GET({ url, setHeaders }) {
	const type = url.searchParams.get('type');
	const id = Number(url.searchParams.get('id'));
	if ((type !== 'movie' && type !== 'tv') || !Number.isInteger(id) || id < 1) error(400, 'Bad title');
	try {
		const items = await recommendations({ type, id });
		cdnCache(setHeaders);
		return json(items);
	} catch (e) {
		console.error(e);
		error(502, 'Lookup failed');
	}
}
