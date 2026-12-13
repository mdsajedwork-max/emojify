// Time watched, saved on each list item when it changes (mins, eps, watchedAt), so analytics only sums the list it
// already has: no TMDB lookups or extra reads per visit. TMDB facts come from /api/stats (CDN-cached, one title or a
// batch of 50), asked only when an item's watched state changes, or once for items saved before this existed.
import type { Saved } from './list.svelte';

export type Stats = { genres: string[]; mins: number; seasons?: Record<string, number> };
const known = new Map<string, Stats>(); // this app open

/** TMDB facts for these `type-id` keys (failed ones left out). */
export async function statsOf(keys: string[]): Promise<Record<string, Stats>> {
	const out: Record<string, Stats> = {};
	const missing = keys.filter((k) => (known.has(k) ? ((out[k] = known.get(k)!), false) : true));
	for (let i = 0; i < missing.length; i += 50) {
		const r = await fetch(`/api/stats?ids=${missing.slice(i, i + 50).join(',')}`);
		if (!r.ok) throw new Error(`stats ${r.status}`);
		for (const [k, v] of Object.entries((await r.json()) as Record<string, Stats>)) known.set(k, (out[k] = v));
	}
	return out;
}

/** Episodes seen: ticked seasons count whole, unless their episodes were ticked one by one (`one`). */
export function episodesSeen(seasons: number[], one: Record<string, number[]>, s: Stats): number {
	let n = 0;
	for (const x of seasons) n += one[x] ? one[x].length : (s.seasons?.[x] ?? 0);
	for (const [x, eps] of Object.entries(one)) if (!seasons.includes(Number(x))) n += eps.length;
	return n;
}

/** The saved fields: minutes watched (a movie only once watched), episodes for a series, and genres. */
export function watchFields(t: Pick<Saved, 'type' | 'kind'>, status: string, s: Stats, seasons: number[] = [], one: Record<string, number[]> = {}) {
	if (t.type === 'movie') return { mins: status === 'watched' ? s.mins : 0, genres: s.genres };
	const eps = status === 'planning' ? 0 : episodesSeen(seasons, one, s);
	// ponytail: a guessed episode length when TMDB has none
	return { mins: eps * (s.mins || (t.kind === 'Anime' ? 24 : 45)), eps, genres: s.genres };
}
