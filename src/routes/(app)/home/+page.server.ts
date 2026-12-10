import { trending, recommendations, fetchList, safe, POPULAR, cdnCache, type Section } from '#lib/server/tmdb.js';
import { readFilters } from '#lib/server/category.js';

// Only the hero is awaited. Every row is a promise that streams in on its own (see progressive-loading spec);
// `safe()` never rejects, so a failed row just resolves to its error state.
export async function load({ url, setHeaders }) {
	const filters = readFilters(url);
	const movies = safe(fetchList(POPULAR.movies));
	const tv = safe(fetchList(POPULAR.tv));
	const anime = safe(fetchList(POPULAR.anime));
	const hero = await safe(trending().then((t) => t.slice(0, 10)));
	// ponytail: no watch history yet, so "for you" is seeded from the #1 trending title. Swap the seed for the user's own likes later.
	const seed = hero.items[0];
	const forYou = seed ? safe(recommendations(seed)) : Promise.resolve<Section>({ items: [], failed: true });
	cdnCache(setHeaders, hero); // decided from the hero: headers go out before the rows resolve
	return { filters, hero, seedName: seed?.name ?? null, forYou, movies, tv, anime };
}
