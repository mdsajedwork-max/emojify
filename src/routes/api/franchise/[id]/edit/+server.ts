// POST /api/franchise/[id]/edit  { add: { type, id } } | { remove: "movie-123" } → { count } | 409 while a refresh runs
// Adds one title by hand (checked on TMDB by id) or removes one. Removed titles stay out of later refreshes.
import { error } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { ID, edit, reply } from '#lib/server/franchise-store.js';

const KEY = /^(movie|tv)-\d+$/;

export async function POST({ request, params }) {
	const uid = await verifyUser(request);
	if (!ID.test(params.id)) error(400, 'Bad guide id');
	const body = await request.json().catch(() => null);
	const a = body?.add;
	const op =
		a && (a.type === 'movie' || a.type === 'tv') && Number.isInteger(a.id) && a.id > 0
			? { add: { type: a.type as 'movie' | 'tv', id: a.id as number } }
			: typeof body?.remove === 'string' && KEY.test(body.remove)
				? { remove: body.remove as string }
				: null;
	if (!op) error(400, 'Say which title to add or remove');
	try {
		return reply(await edit(params.id, uid, op));
	} catch (e) {
		console.error(e);
		failed(e, 'Could not edit the guide');
	}
}
