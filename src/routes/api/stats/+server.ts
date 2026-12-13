// Analytics facts of saved titles: GET /api/stats?ids=movie-1,tv-2 → { "tv-2": { genres, mins, seasons } } (failed ones left out)
import { error, json } from '@sveltejs/kit';
import { statsOf, cdnCache, type Stats } from '#lib/server/tmdb.js';

const MAX_IDS = 50;

export async function GET({ url, setHeaders }) {
	const ids = (url.searchParams.get('ids') ?? '').split(',').filter((x) => /^(movie|tv)-\d{1,9}$/.test(x));
	if (!ids.length || ids.length > MAX_IDS) error(400, 'Bad ids');
	const out: Record<string, Stats> = {};
	const res = await Promise.allSettled(
		ids.map(async (x) => {
			const [type, id] = x.split('-');
			const s = await statsOf(type as 'movie' | 'tv', Number(id));
			if (s) out[x] = s;
		})
	);
	if (res.every((r) => r.status === 'rejected')) error(502, 'Lookup failed');
	if (res.every((r) => r.status === 'fulfilled')) cdnCache(setHeaders);
	return json(out);
}
