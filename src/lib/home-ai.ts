// AI home picks (ai-home-picks): the daily prompt for the hero and the Movies / TV / Anime rows, the "as you liked"
// prompt, matching the answer to TMDB titles, and the taste memory (notes + how past picks landed).
// Pure (type imports and taste.ts only) so home-ai.check.ts can run it under node.
import { kindOfTitle, sameTitle, type AiKind, type Suggestion } from './taste.ts';
import type { Title } from './server/tmdb';

export type Place = 'hero' | 'movie' | 'tv' | 'anime' | 'liked';
export type PickRecord = { key: string; name: string; place: Place; shownAt: number; outcome?: 'hit' | 'miss'; rating?: number };
export type HomeAnswer = { notes: string; taste: string; hero: Suggestion[]; movie: Suggestion[]; tv: Suggestion[]; anime: Suggestion[] };
export type HomePicks = { hero: Title[]; movie: Title[]; tv: Title[]; anime: Title[] };

export const NOTES_MAX = 1500;
export const RECORDS_MAX = 300;
export const HISTORY_MAX = 15; // hits and misses each, in a prompt
export const SUGGESTED_MAX = 80; // names already suggested, in a prompt
export const MISS_AFTER = 7 * 24 * 60 * 60 * 1000;
export const MIN_PLACE = 3; // fewer usable picks: the place falls back to TMDB
const KEEP: Record<Exclude<Place, 'liked'>, number> = { hero: 10, movie: 12, tv: 12, anime: 12 };
const ASK: Record<Exclude<Place, 'liked'>, number> = { hero: 12, movie: 14, tv: 14, anime: 14 };

const key = (t: { type: string; id: number }) => `${t.type}-${t.id}`;
const cut = (s: string, n: number) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** The memory lines every prompt shares: notes, hits, misses, already suggested. */
function memoryLines(notes: string, records: PickRecord[]): string[] {
	const newest = [...records].sort((a, b) => b.shownAt - a.shownAt);
	const hits = newest.filter((r) => r.outcome === 'hit').slice(0, HISTORY_MAX);
	const misses = newest.filter((r) => r.outcome === 'miss').slice(0, HISTORY_MAX);
	const suggested = newest.slice(0, SUGGESTED_MAX).map((r) => r.name);
	return [
		'YOUR NOTES ON THIS PERSON (from earlier days; trust their list below when they disagree)',
		cut(notes, NOTES_MAX) || 'None yet: this is the first day.',
		'',
		'HITS (your past picks they added; the rating is theirs, out of 10)',
		hits.length ? hits.map((r) => `- ${r.name}${r.rating ? ` ${r.rating}/10` : ' (added, not rated yet)'}`).join('\n') : 'None yet.',
		'',
		'MISSES (your past picks they ignored for a week: learn from them, never pick them again)',
		misses.length ? misses.map((r) => `- ${r.name}`).join('\n') : 'None yet.',
		'',
		'ALREADY SUGGESTED (do not repeat any of these)',
		suggested.length ? suggested.join('; ') : 'Nothing yet.'
	];
}

/** The daily prompt: one answer for the hero and the three rows, plus refined notes. */
export function homePrompt(input: { notes: string; profile: string; records: PickRecord[]; mood?: string; day: string }): string {
	return [
		'ROLE',
		'You are this person\'s own film and TV curator. You have watched them for a while and you get better at reading',
		'them every day. Today you fill their home page.',
		'',
		...memoryLines(input.notes, input.records),
		'',
		'THEIR LIST (their ratings out of 10 and notes; everything here is already watched or saved)',
		input.profile || 'Nothing yet.',
		'',
		'TODAY',
		`Date: ${input.day}.${input.mood?.trim() ? ` Lately they asked the AI page for: "${cut(input.mood, 200)}".` : ''}`,
		'',
		'RULES',
		'- Never suggest anything in their list or in ALREADY SUGGESTED.',
		'- Match their vibe: tone, emotional weight, pacing, themes, kinds of characters, storytelling style; not just genre.',
		'- Lean toward what their HITS have in common; steer away from what they disliked, dropped and your MISSES.',
		'- Mix well-known and lesser-known titles. No title in two places.',
		`- hero: ${ASK.hero} of your strongest, most striking picks of any kind (movie, tv or anime).`,
		`- movie: ${ASK.movie} films that are not anime. tv: ${ASK.tv} series that are not anime. anime: ${ASK.anime} anime series or films.`,
		'',
		'OUTPUT',
		'notes: rewrite your notes on this person. Keep what their ratings confirm, correct what new ratings or misses',
		`contradict, add what is new. Plain facts about their taste, at most ${NOTES_MAX} characters.`,
		'taste: 1-2 sentences to them ("You like...").',
		'Each pick: name as on TMDB (English title when there is one), year = first release year, type = movie, tv or anime,',
		'why = under 20 words naming a title from their list it feels like.'
	].join('\n');
}

/** The "as you liked" prompt: titles like one they just rated above 5. */
export function likedPrompt(input: {
	title: { name: string; year: string; kind: AiKind };
	rating: number;
	note?: string;
	notes: string;
	profile: string;
	records: PickRecord[];
}): string {
	const t = input.title;
	return [
		'ROLE',
		'You are this person\'s own film and TV curator, and you get better at reading them every day.',
		'',
		'JUST RATED',
		`"${t.name}" (${t.year || '?'}, ${t.kind}): ${input.rating}/10.${input.note?.trim() ? ` Their note: "${cut(input.note, 500)}"` : ''}`,
		'',
		...memoryLines(input.notes, input.records),
		'',
		'THEIR LIST (everything here is already watched or saved)',
		input.profile || 'Nothing yet.',
		'',
		'TASK',
		`Suggest 16 titles (movie, tv or anime) for someone who just gave "${t.name}" ${input.rating}/10: what they`,
		'probably enjoyed in it (from the rating, the note and their taste), not just the same genre. Never suggest',
		'anything in their list or ALREADY SUGGESTED. Each pick: name as on TMDB, year, type, why (under 20 words).'
	].join('\n');
}

const PICK = {
	type: 'OBJECT',
	properties: { name: { type: 'STRING' }, year: { type: 'INTEGER' }, type: { type: 'STRING', enum: ['movie', 'tv', 'anime'] }, why: { type: 'STRING' } },
	required: ['name', 'type', 'why']
};
const LIST = { type: 'ARRAY', items: PICK };
export const HOME_SCHEMA = {
	type: 'OBJECT',
	properties: { notes: { type: 'STRING' }, taste: { type: 'STRING' }, hero: LIST, movie: LIST, tv: LIST, anime: LIST },
	required: ['notes', 'taste', 'hero', 'movie', 'tv', 'anime']
};
export const LIKED_SCHEMA = { type: 'OBJECT', properties: { picks: LIST }, required: ['picks'] };

/** Gemini's daily answer, tolerating missing fields. */
export function homeAnswerOf(raw: unknown): HomeAnswer {
	const r = (raw ?? {}) as Partial<HomeAnswer>;
	const arr = (v: unknown) => (Array.isArray(v) ? v.filter((p) => p && typeof p.name === 'string' && p.name.trim()) : []);
	return {
		notes: cut(typeof r.notes === 'string' ? r.notes : '', NOTES_MAX),
		taste: typeof r.taste === 'string' ? r.taste.trim() : '',
		hero: arr(r.hero),
		movie: arr(r.movie),
		tv: arr(r.tv),
		anime: arr(r.anime)
	};
}

/** The daily answer as TMDB titles: one lookup for every place, no title twice (hero first, then movie, tv, anime),
 *  nothing already saved, each row only its kind, hero only with a backdrop. A place with < MIN_PLACE is empty. */
export async function resolveHome(answer: HomeAnswer, lookup: (picks: Suggestion[]) => Promise<Title[][]>, saved: Set<string>): Promise<HomePicks> {
	const places = ['hero', 'movie', 'tv', 'anime'] as const;
	const all = places.flatMap((p) => answer[p].slice(0, ASK[p]).map((s) => ({ place: p, s })));
	const lists = all.length ? await lookup(all.map((x) => x.s)).catch(() => [] as Title[][]) : [];
	const seen = new Set(saved);
	const out: HomePicks = { hero: [], movie: [], tv: [], anime: [] };
	all.forEach(({ place, s }, i) => {
		const fits = (t: Title) => sameTitle(s, t) && (place === 'hero' ? !!t.backdrop : kindOfTitle(t) === place);
		const t = lists[i]?.find(fits);
		if (!t || seen.has(key(t)) || out[place].length >= KEEP[place]) return;
		seen.add(key(t));
		out[place].push(t);
	});
	for (const p of places) if (out[p].length < MIN_PLACE) out[p] = [];
	return out;
}

/** Past picks with what happened to them: on the list → hit (with its rating once reviewed); shown over a week ago and
 *  never added → miss. Others stay open. */
export function outcomes(records: PickRecord[], items: { type: string; id: number; review?: { rating: number } }[], now: number): PickRecord[] {
	const onList = new Map(items.map((s) => [key(s), s]));
	return records.map((r) => {
		const s = onList.get(r.key);
		if (s) return { ...r, outcome: 'hit' as const, ...(s.review?.rating && { rating: s.review.rating }) };
		if (!r.outcome && now - r.shownAt > MISS_AFTER) return { ...r, outcome: 'miss' as const };
		return r;
	});
}

/** Adds newly shown picks (a title already recorded is not added twice), keeping the newest RECORDS_MAX. */
export function appendRecords(records: PickRecord[], titles: Title[], place: Place, now: number): PickRecord[] {
	const have = new Set(records.map((r) => r.key));
	const fresh = titles.filter((t) => !have.has(key(t))).map((t) => ({ key: key(t), name: `${t.name} (${t.year || '?'})`, place, shownAt: now }));
	return [...records, ...fresh].slice(-RECORDS_MAX);
}
