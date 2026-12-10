import { error } from '@sveltejs/kit';
import { details, cdnCache } from '#lib/server/tmdb.js';

export async function load({ params, setHeaders }) {
	const id = Number(params.id);
	if ((params.type !== 'movie' && params.type !== 'tv') || !Number.isInteger(id) || id <= 0) error(404, 'Not found');
	const title = await details(params.type, id);
	if (!title) error(404, 'Not found');
	cdnCache(setHeaders);
	return { title };
}
