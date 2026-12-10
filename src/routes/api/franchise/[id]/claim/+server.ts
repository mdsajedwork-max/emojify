// POST /api/franchise/[id]/claim  { manual }  → { name, titles } | 409 with availableAt when refused
// Takes the franchise for one refresh (3-minute claim). The caller then asks Gemini and calls refresh or release.
import { error } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { ID, claim, reply } from '#lib/server/franchise-store.js';

export async function POST({ request, params }) {
	const uid = await verifyUser(request);
	if (!ID.test(params.id)) error(400, 'Bad franchise id');
	const body = await request.json().catch(() => null);
	try {
		return reply(await claim(params.id, uid, body?.manual === true));
	} catch (e) {
		console.error(e);
		failed(e, 'Could not start the check');
	}
}
