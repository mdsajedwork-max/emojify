// AI picks: the taste profile sent to Gemini, the prompt and answer schema, and matching Gemini's answers to real
// TMDB titles. Pure (type imports only) so taste.check.ts can run it under node.
import type { Saved } from './watchlist.svelte';
import type { Title } from './server/tmdb';
import { changed } from './stamps.ts';

export type AiKind = 'movie' | 'tv' | 'anime';
export const AI_KINDS: { id: AiKind; label: string }[] = [
	{ id: 'movie', label: '🎬 Movies' },
	{ id: 'tv', label: '📺 TV' },
	{ id: 'anime', label: '🍥 Anime' }
];
/** One suggestion as Gemini returns it. */
export type Suggestion = { name: string; year?: number; type: AiKind; why: string };
export type Picked = { title: Title; why: string };

const RATED_MAX = 300; // rated, dropped and watched titles
const OTHER_MAX = 100; // watching / planning names
const NOTE_MAX = 200;
export const PICKS_MAX = 12;

const kindLabel = (s: Pick<Title, 'type' | 'kind'>) => (s.kind === 'Anime' ? 'Anime' : s.type === 'tv' ? 'TV' : 'Movie');

function line(s: Saved, withRating: boolean) {
	const rating = withRating && s.review ? ` ${s.review.rating}/10` : '';
	const note = withRating && s.review?.note ? ` "${s.review.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX)}"` : '';
	// dropped: how far they got (a series' rating covers only that; a movie's covers the whole film)
	const far = s.type === 'tv' && s.seen ? `watched ${s.seen}${s.totalSeasons ? ` of ${s.totalSeasons} seasons` : ''}` : '';
	const drop = s.status !== 'dropped' ? '' : withRating && s.review ? ` (dropped${far ? `; rated on ${far} only` : ''})` : far ? ` (${far})` : '';
	return `- ${s.name} (${s.year || '?'}, ${kindLabel(s)})${rating}${drop}${note}`;
}

/** The person's list as compact text grouped by how they felt, newest first, capped (see design Decision 4). '' if empty. */
export function profile(items: Saved[]): string {
	const newest = [...items].sort((a, b) => changed(b) - changed(a));
	const strong = newest.filter((s) => s.review || s.status === 'dropped' || s.status === 'watched').slice(0, RATED_MAX);
	const other = newest.filter((s) => !strong.includes(s) && (s.status === 'ongoing' || s.status === 'planning')).slice(0, OTHER_MAX);
	const r = (s: Saved) => s.review?.rating ?? 0;
	const groups: [string, Saved[], boolean][] = [
		['Loved (9-10)', strong.filter((s) => r(s) >= 9), true],
		['Liked (6-8)', strong.filter((s) => r(s) >= 6 && r(s) <= 8), true],
		['Meh (5)', strong.filter((s) => r(s) === 5), true],
		['Disliked (1-4)', strong.filter((s) => r(s) >= 1 && r(s) <= 4), true],
		['Dropped (stopped watching)', strong.filter((s) => !s.review && s.status === 'dropped'), false],
		['Watched, no rating', strong.filter((s) => !s.review && s.status === 'watched'), false],
		['Watching now', other.filter((s) => s.status === 'ongoing'), false],
		['Planning to watch', other.filter((s) => s.status === 'planning'), false]
	];
	return groups
		.filter(([, list]) => list.length)
		.map(([head, list, rated]) => `${head}:\n${list.map((s) => line(s, rated)).join('\n')}`)
		.join('\n\n');
}

const KIND_WORDS: Record<AiKind, string> = { movie: 'movies (not anime)', tv: 'TV shows (not anime)', anime: 'anime (series or films)' };

/** Filters carried over from search: genres (any of) and a release-year range. */
export type AiFilters = { genres: string[]; from: number; to: number };
export const NO_FILTERS: AiFilters = { genres: [], from: 0, to: 0 };

/** The filters as prompt lines ('' each when unused). */
function filterLines(f: AiFilters): string[] {
	const years = f.from && f.to ? `released ${f.from}-${f.to}` : f.from ? `released ${f.from} or later` : f.to ? `released ${f.to} or earlier` : '';
	return [
		f.genres.length ? `Only suggest titles in at least one of these genres: ${f.genres.join(', ')}.` : '',
		years ? `Only suggest titles ${years} (first release year).` : ''
	].filter(Boolean);
}

/** Inside the year range (no year known counts as outside when a range is set). */
export const inYears = (year: string, f: AiFilters) => {
	const y = Number(year);
	return (!f.from && !f.to) || (!!y && (!f.from || y >= f.from) && (!f.to || y <= f.to));
};

/** A title the person @mentioned in their request: picks should be similar to it. */
export type Mention = { type: 'movie' | 'tv'; id: number; name: string; year: string; kind?: string };

export function prompt(mood: string, kinds: AiKind[], taste: string, filters: AiFilters = NO_FILTERS, mentions: Mention[] = []): string {
	const named = mentions.map((m) => `${m.name} (${m.year || 'year unknown'}, ${m.kind === 'Anime' ? 'anime ' : ''}${m.type === 'tv' ? 'series' : 'film'}, TMDB ${m.type} ${m.id})`);
	return [
		'You are a sharp, honest film and TV curator for one person. Recommend titles they have NOT seen that match',
		'both their mood right now and their personal taste.',
		'',
		`Their mood right now: "${mood.trim() || 'anything good'}"`,
		`Only suggest: ${kinds.map((k) => KIND_WORDS[k]).join(', ')}.`,
		...filterLines(filters),
		...(named.length
			? [
					'',
					`In their request they mentioned these exact titles: ${named.join('; ')}.`,
					'Suggest titles similar to them (tone, themes, style), shaped by the rest of the request and their taste.',
					'NEVER suggest the mentioned titles themselves.'
				]
			: []),
		'',
		'Their list, with their own ratings out of 10 and notes. Everything listed is already watched or already saved:',
		taste || 'Nothing yet: go by the mood alone.',
		'',
		'First, read the list closely and work out their taste beyond genre: the tone they enjoy (warm, bleak, playful,',
		'tense), emotional weight, pacing, the themes and kinds of characters they respond to, storytelling style',
		'(episodic, slow-burn, twisty), and for anime the art and direction style. Treat high ratings and their notes as',
		'what they expect from a title; treat low ratings, "Disliked" and "Dropped" as things to steer away from.',
		'Write this as `taste`: 2-3 plain sentences addressed to them ("You like...").',
		'',
		'Then suggest 20 titles that match that vibe and those expectations, not just the same genre. Rules:',
		'- NEVER suggest anything listed above, and nothing they have obviously finished already.',
		'- Prefer titles they are unlikely to have seen over the most famous obvious picks; mix well-known and lesser-known.',
		'- A sequel or later season of something they loved is fine only if it is not listed above.',
		'- Fit the mood first, then their taste; skip anything that resembles what they disliked or dropped.',
		'For each pick: name = the title as listed on TMDB (English title when there is one), year = first release year,',
		'type = movie, tv or anime, why = under 20 words naming one or two titles from their list it feels like and how',
		'(e.g. "Same quiet melancholy as Frieren, with Mononoke\'s nature-vs-people themes").'
	].join('\n');
}

/** Gemini's answer format (OpenAPI subset): a short read of their taste, then the picks. */
export const SCHEMA = {
	type: 'OBJECT',
	properties: {
		taste: { type: 'STRING' },
		picks: {
			type: 'ARRAY',
			items: {
				type: 'OBJECT',
				properties: {
					name: { type: 'STRING' },
					year: { type: 'INTEGER' },
					type: { type: 'STRING', enum: ['movie', 'tv', 'anime'] },
					why: { type: 'STRING' }
				},
				required: ['name', 'type', 'why']
			}
		}
	},
	required: ['taste', 'picks']
};
export type Answer = { taste: string; picks: Suggestion[] };

/** Gemini's answer, tolerating a bare list or missing fields. */
export function answerOf(raw: unknown): Answer {
	if (Array.isArray(raw)) return { taste: '', picks: raw };
	const r = (raw ?? {}) as Partial<Answer>;
	return { taste: typeof r.taste === 'string' ? r.taste.trim() : '', picks: Array.isArray(r.picks) ? r.picks : [] };
}

/** Which kind a TMDB title counts as for the Movies / TV / Anime choice. */
export const kindOfTitle = (t: Pick<Title, 'type' | 'kind'>): AiKind => (t.kind === 'Anime' ? 'anime' : t.type);

export const norm = (s: string) =>
	s
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();

/** Same title: equal names, or one is the other plus more words ("Dune" ~ "Dune: Part One"); year within 1 if both known. */
export function sameTitle(p: Suggestion, t: Title): boolean {
	const a = norm(p.name);
	const b = norm(t.name);
	if (!a || !(a === b || b.startsWith(a + ' ') || a.startsWith(b + ' '))) return false;
	const y = Number(t.year);
	return !p.year || !y || Math.abs(p.year - y) <= 1;
}

/** The most picks one lookup request carries (the server's limit too). */
export const LOOKUP_MAX = 30;

/**
 * Gemini's picks → real TMDB titles of the chosen kinds, not saved, no duplicates, in Gemini's order (max 12).
 * `lookup` finds all the picks in one go: lists[i] holds the results for picks[i]. A failed lookup finds nothing.
 */
export async function resolve(
	picks: Suggestion[],
	kinds: AiKind[],
	lookup: (picks: Suggestion[]) => Promise<Title[][]>,
	saved: Set<string>
): Promise<Picked[]> {
	const valid = picks.filter((p) => p && typeof p.name === 'string' && p.name.trim() && AI_KINDS.some((k) => k.id === p.type)).slice(0, LOOKUP_MAX);
	const lists = valid.length ? await lookup(valid).catch(() => [] as Title[][]) : [];
	const found = valid.map((p, i) => lists[i]?.find((t) => sameTitle(p, t) && kinds.includes(kindOfTitle(t))));
	const out: Picked[] = [];
	const seen = new Set(saved);
	valid.forEach((p, i) => {
		const t = found[i];
		const key = t && `${t.type}-${t.id}`;
		if (!t || !key || seen.has(key) || out.length >= PICKS_MAX) return;
		seen.add(key);
		out.push({ title: t, why: String(p.why ?? '').trim() });
	});
	return out;
}

/** Prerequisites still to watch: drops the ones on the list as watched (by TMDB match, else by same name). */
export function notWatched<T extends { name: string; title?: { type: string; id: number } }>(
	before: T[],
	items: { type: string; id: number; name: string; status?: string }[]
): T[] {
	const watched = items.filter((s) => s.status === 'watched');
	const keys = new Set(watched.map((s) => `${s.type}-${s.id}`));
	const names = new Set(watched.map((s) => norm(s.name)));
	return before.filter((b) => (b.title ? !keys.has(`${b.title.type}-${b.title.id}`) : !names.has(norm(b.name))));
}
