import { error } from '@sveltejs/kit';
import { person, cdnCache } from '#lib/server/tmdb.js';

export async function load({ params, setHeaders }) {
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) error(404, 'Not found');
	const p = await person(id);
	if (!p) error(404, 'Not found');
	cdnCache(setHeaders);
	return { person: p };
}
