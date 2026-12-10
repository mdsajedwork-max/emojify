// Franchise data, pure: merging titles into a franchise, and matching AI suggestions to TMDB titles. No Firestore or
// TMDB calls here (the search is passed in), so franchise.check.ts can run it under node.
import { sameTitle } from '../taste.ts';
import type { Part } from './tmdb.ts';

/** A title in a franchise. TMDB-sourced ones are never removed. `user` is the starting title a person picked; `ai` came
 *  from a suggestion. Non-TMDB ones record who added them in `by`. */
export type Item = Part & { from: 'tmdb' | 'ai' | 'user'; by?: string; revenue?: number };
/** What the AI suggests: a name, an optional year, movie or series. Checked against TMDB before it is kept. */
export type Candidate = { name: string; year?: number; type: 'movie' | 'tv' };

export const CANDIDATES_MAX = 250;
export const NAME_MAX = 200;
export const CAP_NEW = 50; // titles one unattended refresh may add
export const CAP_REVIEWED = 150; // titles one build or add may add (a person ticked each one)
export const CAP_TOTAL = 300; // titles one franchise may hold

export const key = (t: { type: string; id: number }) => `${t.type}-${t.id}`;
/** Every title's `type-id`, for the duplicate lookup (`keys` on a guide). */
export const keysOf = (items: { type: string; id: number }[]) => items.map(key);
/** Release date, oldest first; undated titles last. */
export const byDate = (a: { date: string }, b: { date: string }) => (a.date || '￿').localeCompare(b.date || '￿');

/** Keeps well-formed suggestions only, at most CANDIDATES_MAX. */
export function parse(raw: unknown): Candidate[] {
	if (!Array.isArray(raw)) return [];
	const out: Candidate[] = [];
	for (const r of raw) {
		if (out.length >= CANDIDATES_MAX) break;
		const c = r as Partial<Candidate> | null;
		if (!c || typeof c.name !== 'string') continue;
		const name = c.name.trim().slice(0, NAME_MAX);
		if (!name || (c.type !== 'movie' && c.type !== 'tv')) continue;
		const year = Number(c.year);
		out.push({ name, type: c.type, ...(Number.isInteger(year) && year > 1800 && { year }) });
	}
	return out;
}

/**
 * Adds incoming titles to a franchise, sorted by date. Existing titles are kept as they are; a title already present is
 * skipped; at most `capNew` new titles and CAP_TOTAL titles in all. TMDB titles are added before AI ones, so the caps
 * drop AI titles first. New AI titles record `by: uid`.
 */
export function merge(existing: Item[], incoming: Item[], uid: string, capNew = CAP_NEW): { items: Item[]; added: number } {
	const have = new Set(existing.map(key));
	const fresh: Item[] = [];
	for (const t of incoming) {
		if (have.has(key(t))) continue;
		have.add(key(t));
		fresh.push(t.from === 'tmdb' ? t : { ...t, by: uid });
	}
	fresh.sort((a, b) => Number(a.from === 'ai') - Number(b.from === 'ai'));
	const room = Math.min(capNew, Math.max(0, CAP_TOTAL - existing.length));
	const added = fresh.slice(0, room);
	return { items: [...existing, ...added].sort(byDate), added: added.length };
}

export type Search = (name: string, type: 'movie' | 'tv', year?: number) => Promise<Part[]>;

/**
 * Each suggestion matched to the TMDB title it names (same name, year within 1, with a poster), in the order given,
 * without duplicates. A suggestion with a year is searched with it first, then without. `missing` = the suggestions
 * with no match (once each). 6 run at a time.
 */
export async function matchAll(raw: unknown, search: Search): Promise<{ found: Item[]; missing: Candidate[] }> {
	const valid = parse(raw);
	const find = (c: Candidate, year?: number) =>
		search(c.name, c.type, year).then((results) => results.find((t) => sameTitle({ ...c, why: '' }, t)));
	const hits: (Part | undefined)[] = [];
	for (let i = 0; i < valid.length; i += 6) {
		const batch = await Promise.all(
			valid.slice(i, i + 6).map((c) =>
				(c.year ? find(c, c.year) : Promise.resolve(undefined))
					.then((t) => t ?? find(c))
					.catch(() => undefined)
			)
		);
		hits.push(...batch);
	}
	const seen = new Set<string>();
	const found: Item[] = [];
	const missing: Candidate[] = [];
	hits.forEach((t, i) => {
		const k = t ? key(t) : `?${valid[i].type}|${valid[i].name.toLowerCase()}|${valid[i].year ?? ''}`;
		if (seen.has(k)) return;
		seen.add(k);
		if (t) found.push({ ...t, from: 'ai' });
		else missing.push(valid[i]);
	});
	return { found, missing };
}

export async function match(raw: unknown, search: Search): Promise<Item[]> {
	return (await matchAll(raw, search)).found;
}

/** The guide's cover title: the highest box-office movie with a backdrop, else the most-voted title with one, else null. */
export function pickCover(items: Item[]): Item | null {
	const lit = items.filter((t) => t.backdrop);
	const best = (score: (t: Item) => number) =>
		lit.reduce<Item | null>((b, t) => (score(t) > 0 && (!b || score(t) > score(b)) ? t : b), null);
	return best((t) => t.revenue ?? 0) ?? best((t) => t.votes ?? 0);
}
