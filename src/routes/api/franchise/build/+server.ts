// POST /api/franchise/build  { name, about, summary, start, items } (start and items signed by /preview)
//   → { id, added } | 400 (missing or unknown starting title) | 409 { existingId } (name taken) | 422 nothing matched
// Creates a guide from a preview's signed titles, without looking anything up again. Never merges.
import { error } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { build, reply } from '#lib/server/franchise-store.js';

export async function POST({ request }) {
	const uid = await verifyUser(request);
	const body = await request.json().catch(() => null);
	const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 200) : '';
	const about = typeof body?.about === 'string' ? body.about : '';
	if (!name) error(400, 'Give the guide a name');
	try {
		return reply(await build({ name, about, summary: typeof body?.summary === 'string' ? body.summary : null, start: body?.start, items: body?.items }, uid));
	} catch (e) {
		console.error(e);
		// Firestore's daily free quota is used up (RESOURCE_EXHAUSTED)
		if ((e as { code?: unknown }).code === 8) error(503, "The database is over today's limit. Try again later.");
		failed(e, 'Could not create the guide');
	}
}
