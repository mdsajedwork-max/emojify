// POST /api/franchise/[id]/add  { about, summary, items } (items signed by /preview) → { added } | 409 while a refresh runs
// Adds the checked suggestions to a guide, keeping its titles. Does not touch the monthly check.
import { error } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { ID, add, reply } from '#lib/server/franchise-store.js';

export async function POST({ request, params }) {
	const uid = await verifyUser(request);
	if (!ID.test(params.id)) error(400, 'Bad guide id');
	const body = await request.json().catch(() => null);
	try {
		return reply(await add(params.id, uid, { about: typeof body?.about === 'string' ? body.about : '', summary: typeof body?.summary === 'string' ? body.summary : null, items: body?.items }));
	} catch (e) {
		console.error(e);
		// Firestore's daily free quota is used up (RESOURCE_EXHAUSTED)
		if ((e as { code?: unknown }).code === 8) error(503, "The database is over today's limit. Try again later.");
		failed(e, 'Could not add titles');
	}
}
