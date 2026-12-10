// POST /api/franchise/preview  { suggestions, guideId?, start? } → { found, start, missing, already }
// Matches suggestions on TMDB and reports them. Writes nothing. `already` lists the matches the guide (if given) has.
import { error } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { ID, preview, reply } from '#lib/server/franchise-store.js';
import { TmdbError } from '#lib/server/tmdb.js';

export async function POST({ request }) {
	await verifyUser(request);
	const body = await request.json().catch(() => null);
	const guideId = typeof body?.guideId === 'string' ? body.guideId : undefined;
	if (guideId !== undefined && !ID.test(guideId)) error(400, 'Bad guide id');
	try {
		const s = body?.start;
		const start = s && (s.type === 'movie' || s.type === 'tv') && Number.isInteger(s.id) && s.id > 0 ? { type: s.type as 'movie' | 'tv', id: s.id as number } : null;
		return reply(await preview(body?.suggestions, guideId, start));
	} catch (e) {
		console.error(e);
		// Firestore's daily free quota is used up (RESOURCE_EXHAUSTED)
		if ((e as { code?: unknown }).code === 8) error(503, "The database is over today's limit. Try again later.");
		if (e instanceof TmdbError) error(503, 'TMDB is busy, try again');
		failed(e, 'Could not check the suggestions');
	}
}
