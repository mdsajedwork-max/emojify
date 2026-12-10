// POST /api/franchise  { collectionId } → { id }
// Creates the shared franchise for a TMDB collection the first time it is asked for (idempotent). Sign-in required.
import { error, json } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { seedCollection } from '#lib/server/franchise-store.js';

export async function POST({ request }) {
	await verifyUser(request);
	const body = await request.json().catch(() => null);
	const collectionId = Number(body?.collectionId);
	if (!Number.isInteger(collectionId) || collectionId <= 0) error(400, 'Pick a collection');
	try {
		return json({ id: await seedCollection(collectionId) });
	} catch (e) {
		if ((e as { status?: number }).status) throw e;
		console.error(e);
		failed(e, 'Could not load the franchise');
	}
}
