// GET /api/franchise/containing?type=movie|tv&id=… → [{ id, name, cover }]
// Guides that already contain a title, for the duplicate check. Sign-in required.
import { error, json } from '@sveltejs/kit';
import { verifyUser, failed } from '#lib/server/admin.js';
import { containing } from '#lib/server/franchise-store.js';

export async function GET({ request, url }) {
	await verifyUser(request);
	const type = url.searchParams.get('type');
	const id = Number(url.searchParams.get('id'));
	if ((type !== 'movie' && type !== 'tv') || !Number.isInteger(id) || id <= 0) error(400, 'Pick a title');
	try {
		return json(await containing(type, id));
	} catch (e) {
		console.error(e);
		failed(e, 'Could not look up guides');
	}
}
