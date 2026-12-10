// Episode tracking for series: which episodes count, and how episode ticks and season ticks stay in step.
// Saved per show as { "<season>": [episode numbers] }. The list doc's `seasons` stays the record of finished
// seasons. A season ticked before episode tracking has no saved list and shows all its aired episodes as watched.
// Pure (no imports), so the server, the client and episodes.check.ts all use it.

export type Episode = { n: number; name: string; date: string; runtime: number | null; overview: string; aired: boolean };
export type RawEpisode = { episode_number: number; name: string; air_date: string | null; runtime: number | null; overview: string };
export type Saved = Record<string, number[]>;
export const EPISODE_MAX = 5000; // per season (Firestore rules can't check array sizes inside a map)

/** TMDB episodes → ours. An episode has aired once its air date has passed. */
export const toEpisodes = (r: RawEpisode[] = [], today = new Date().toISOString().slice(0, 10)): Episode[] =>
	r.map((e) => ({
		n: e.episode_number,
		name: e.name,
		date: e.air_date ?? '',
		runtime: e.runtime ?? null,
		overview: e.overview ?? '',
		aired: !!e.air_date && e.air_date <= today
	}));

export const airedNums = (eps: Episode[]) => eps.filter((e) => e.aired).map((e) => e.n);

/** Watched episodes of a season: the saved ones, else every aired one if the season is ticked (older ticks). */
export const shown = (saved: number[] | undefined, seasonTicked: boolean, aired: number[]) => saved ?? (seasonTicked ? aired : []);

/** A season is finished when it has aired episodes and every one is watched. */
const seasonDone = (watched: number[], aired: number[]) => aired.length > 0 && aired.every((n) => watched.includes(n));

/** Tick or untick one episode. Unaired episodes can't be ticked. Returns the new list and whether the season is finished. */
export function toggle(current: number[], ep: number, on: boolean, aired: number[]) {
	const set = new Set(current);
	if (on && aired.includes(ep)) set.add(ep);
	if (!on) set.delete(ep);
	const eps = [...set].sort((a, b) => a - b);
	return { eps, done: seasonDone(eps, aired) };
}

/** Ticked seasons with a saved list that misses an aired episode (new episodes since). Older ticks are never stale. */
export const staleSeasons = (ticked: number[], saved: Saved, aired: Record<string, number[]>) =>
	ticked.filter((n) => saved[n] && aired[n] && !seasonDone(saved[n], aired[n]));

/** The season status (planning / ongoing / watched / dropped), made Ongoing when a numbered season is part-watched. */
export function showStatus<S extends string>(base: S | 'planning' | 'ongoing', saved: Saved): S | 'planning' | 'ongoing' {
	const started = Object.entries(saved).some(([n, eps]) => Number(n) > 0 && eps.length > 0);
	return base === 'planning' && started ? 'ongoing' : base;
}
