// POST /api/franchise/[id]/refresh  { suggestions, skippable? } → { added } | 409 when the claim is no longer held
// Merges the checked suggestions into the franchise and frees the claim. Only the claim holder can complete it.
import { error } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { ID, refresh, reply } from '#lib/server/franchise-store.js';

export async function POST({ request, params }) {
	const uid = await verifyUser(request);
	if (!ID.test(params.id)) error(400, 'Bad franchise id');
	const body = await request.json().catch(() => null);
	try {
		return reply(await refresh(params.id, uid, body?.suggestions, body?.skippable));
	} catch (e) {
		console.error(e);
		failed(e, 'Could not update the franchise');
	}
}
