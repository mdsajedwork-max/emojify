// AI picks: find many suggested titles on TMDB in one request.
// POST /api/search/resolve (signed in: Bearer ID token)  { picks: [{ name, type: "movie" | "tv" | "anime", year? }] }  (up to 60)
//   → Title[][]: one list per pick, in the same order, from the same per-kind search as /api/search?q=&type=.
// A pick whose search fails gets an empty list. `year` is accepted but not used: the browser matches years (taste.ts).
import { error, json } from '@sveltejs/kit';
import { search, type Kind } from '#lib/server/category.js';
import { verifyUser } from '#lib/server/admin.js';

const MAX = 60; // the daily home answer looks up ~50 at once
// AI kind → the kinds searched (anime can be a series or a film)
const KINDS: Record<string, Kind[]> = { movie: ['movies'], tv: ['tv'], anime: ['anime', 'movies'] };

export async function POST({ request }) {
	await verifyUser(request); // each call fans out to up to ~240 TMDB requests: signed-in users only
	const body: unknown = await request.json().catch(() => null);
	const picks = Array.isArray((body as { picks?: unknown })?.picks) ? (body as { picks: unknown[] }).picks : null;
	if (!picks || picks.length > MAX) error(400, `Send up to ${MAX} picks`);
	const valid = picks.map((p) => {
		const { name, type } = (p ?? {}) as { name?: unknown; type?: unknown };
		if (typeof name !== 'string' || !name.trim() || typeof type !== 'string' || !Object.hasOwn(KINDS, type)) error(400, 'Bad pick');
		return { name: name.trim().slice(0, 200), kinds: KINDS[type] };
	});
	const lists = await Promise.all(
		valid.map(({ name, kinds }) =>
			search(name, { types: kinds, from: 0, to: 0, genres: [] }).catch((e) => (console.error(e), []))
		)
	);
	return json(lists);
}
