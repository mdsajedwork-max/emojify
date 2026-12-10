// Live search for the search overlay:
// GET /api/search?q=…&type=movies&type=tv&type=anime&from=1990&to=2010&genre=Romance&genre=Horror
// No type = all three. No q with browse=1: the most popular titles matching the filters.
// GET /api/search?genres returns the genre names to filter by.
import { error, json } from '@sveltejs/kit';
import { allGenres, discover, search, type Kind } from '#lib/server/category.js';
import { cdnCache } from '#lib/server/tmdb.js';

const KINDS: Kind[] = ['movies', 'tv', 'anime'];
const year = (v: string | null) => (v && /^\d{4}$/.test(v) ? Number(v) : 0);

export async function GET({ url, setHeaders }) {
	const p = url.searchParams;
	cdnCache(setHeaders); // errors below throw, and thrown responses don't get these headers
	try {
		if (p.has('genres')) return json((await allGenres()).map((g) => g.name));
		const q = (p.get('q') ?? '').trim().slice(0, 100);
		const filters = {
			types: p.getAll('type').filter((t): t is Kind => KINDS.includes(t as Kind)),
			from: year(p.get('from')),
			to: year(p.get('to')),
			genres: p.getAll('genre').slice(0, 30)
		};
		if (q) return json(await search(q, filters));
		return json(p.get('browse') === '1' ? await discover(filters) : []);
	} catch (e) {
		console.error(e);
		error(502, 'Search failed');
	}
}
