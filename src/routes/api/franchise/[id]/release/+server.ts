// POST /api/franchise/[id]/release → 204
// Gives the claim back when a check fails before refresh (e.g. Gemini errored). Harmless if the claim is gone.
import { error } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { ID, release } from '#lib/server/franchise-store.js';

export async function POST({ request, params }) {
	const uid = await verifyUser(request);
	if (!ID.test(params.id)) error(400, 'Bad franchise id');
	try {
		await release(params.id, uid);
		return new Response(null, { status: 204 });
	} catch (e) {
		console.error(e);
		failed(e, 'Could not release the check');
	}
}
