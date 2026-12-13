// List import: find IMDb ids on TMDB.
// POST /api/search/imdb (signed in: Bearer ID token)  { ids: ["tt1375666", ...] }  (up to 60)
//   → (Title | null)[]: the movie or show for each id, in the same order; null when TMDB doesn't know it.
import { error, json } from '@sveltejs/kit';
import { tmdb, toTitle, DAY, type Raw } from '#lib/server/tmdb.js';
import { verifyUser } from '#lib/server/admin.js';

const MAX = 60;
const ID = /^tt\d{5,10}$/;

export async function POST({ request }) {
	await verifyUser(request);
	const body: unknown = await request.json().catch(() => null);
	const ids = (body as { ids?: unknown })?.ids;
	if (!Array.isArray(ids) || ids.length > MAX || !ids.every((id) => typeof id === 'string' && ID.test(id))) error(400, `Send up to ${MAX} IMDb ids`);
	const found = await Promise.all(
		ids.map((id) =>
			tmdb<{ movie_results: Raw[]; tv_results: Raw[] }>(`/find/${id}`, { external_source: 'imdb_id' }, DAY)
				.then((r) => (r.movie_results[0] ? toTitle(r.movie_results[0], 'movie') : r.tv_results[0] ? toTitle(r.tv_results[0], 'tv') : null))
				.catch((e) => (console.error(e), null))
		)
	);
	return json(found);
}
