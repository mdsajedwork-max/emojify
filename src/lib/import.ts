// Import a list from other services' export files: parse, classify matches, plan the merge, and the AI resolve
// prompt. Pure (type imports only) so import.check.ts runs it under node. The browser side is app/import.svelte.ts.
import type { Title } from './server/tmdb';
import type { Status } from './seasons';
import { sameTitle, kindOfTitle, type AiKind } from './taste.ts';

export type Source = 'imdb-ratings' | 'imdb-watchlist' | 'mal' | 'letterboxd' | 'emojify';
export const SOURCE_NAME: Record<Source, string> = {
	'imdb-ratings': 'IMDb ratings',
	'imdb-watchlist': 'IMDb watchlist',
	mal: 'MyAnimeList',
	letterboxd: 'Letterboxd-style list',
	emojify: 'Emojify export'
};
export const ROWS_MAX = 3000;

/** One line of the file. `name` is what we search (season suffix stripped), `raw` the title as written. */
export type Row = {
	n: number;
	raw: string;
	name: string;
	year?: number;
	kind: AiKind;
	status: Status;
	rating?: number; // 1-10
	season?: string; // the stripped suffix, e.g. "Season 2"
	extra?: string; // e.g. "TV, 12 eps"
	imdb?: string; // tt id: exact match
	tmdb?: Pick<Title, 'type' | 'id'>; // Emojify export: already a TMDB title
	title?: Title; // Emojify JSON export: the whole title
	skip?: string; // why it isn't imported (not a movie or show)
};

export class ImportError extends Error {}

// ---------- reading files ----------

/** RFC 4180-ish CSV: quoted fields, doubled quotes, CRLF, a leading BOM. */
export function csv(text: string): string[][] {
	const out: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let q = false;
	const s = text.replace(/^﻿/, '');
	for (let i = 0; i < s.length; i++) {
		const c = s[i];
		if (q) {
			if (c === '"' && s[i + 1] === '"') (cell += '"'), i++;
			else if (c === '"') q = false;
			else cell += c;
		} else if (c === '"') q = true;
		else if (c === ',') row.push(cell), (cell = '');
		else if (c === '\n' || c === '\r') {
			if (c === '\r' && s[i + 1] === '\n') i++;
			row.push(cell), out.push(row), (row = []), (cell = '');
		} else cell += c;
	}
	if (cell || row.length) row.push(cell), out.push(row);
	return out.filter((r) => r.some((v) => v.trim()));
}

const decode = (s: string) =>
	s.replace(/&(amp|lt|gt|quot|apos|#\d+);/g, (m, e: string) =>
		e[0] === '#' ? String.fromCharCode(Number(e.slice(1))) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[e]
	);
/** A child tag's text in MyAnimeList's flat XML (plain or CDATA). */
const tag = (block: string, name: string) => {
	const m = block.match(new RegExp(`<${name}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))</${name}>`));
	return m ? (m[1] ?? decode(m[2] ?? '')).trim() : '';
};

const year = (v: string | undefined) => {
	const y = Number(String(v ?? '').slice(0, 4));
	return y > 1800 && y < 3000 ? y : undefined;
};
const rating10 = (v: number) => (Number.isFinite(v) && v > 0 ? Math.min(10, Math.max(1, Math.round(v))) : undefined);

// ---------- season suffixes ----------

const SEASON = /\s*[:\-–]?\s*((?:the\s+)?final\s+season(?:\s+part\s+\d+)?|season\s+\d+(?:\s+part\s+\d+)?|\d+(?:st|nd|rd|th)\s+season|part\s+\d+|cour\s+\d+|s\d{1,2})$/i;
const ROMAN = /\s+(II|III|IV|V|VI)$/;
/** "Shingeki no Kyojin Season 2" -> base "Shingeki no Kyojin", season "Season 2". Roman numerals only for anime
 *  ("Mob Psycho 100 III"), so films like "Rocky II" keep their name. */
export function stripSeason(name: string, kind: AiKind): { base: string; season?: string } {
	const m = name.match(SEASON) ?? (kind === 'anime' ? name.match(ROMAN) : null);
	if (!m || m.index === undefined || m.index === 0) return { base: name.trim() };
	return { base: name.slice(0, m.index).trim(), season: m[1].trim() };
}

// ---------- per source ----------

const IMDB_KIND: Record<string, AiKind> = { movie: 'movie', tvmovie: 'movie', tvseries: 'tv', tvminiseries: 'tv' };
const MAL_STATUS: Record<string, Status> = {
	completed: 'watched', watching: 'ongoing', 'on-hold': 'ongoing', dropped: 'dropped', 'plan to watch': 'planning',
	'1': 'ongoing', '2': 'watched', '3': 'ongoing', '4': 'dropped', '6': 'planning'
};
const EMOJIFY_STATUS: Record<string, Status> = { 'planning to watch': 'planning', ongoing: 'ongoing', watched: 'watched', dropped: 'dropped' };

function fromImdb(rows: string[][], ratings: boolean): Row[] {
	const h = rows[0].map((x) => x.trim().toLowerCase());
	const col = (r: string[], name: string) => r[h.indexOf(name)] ?? '';
	return rows.slice(1).map((r, i) => {
		const type = col(r, 'title type').toLowerCase().replace(/[\s-]/g, '');
		const kind = IMDB_KIND[type];
		const raw = col(r, 'title').trim();
		const rating = ratings ? rating10(Number(col(r, 'your rating'))) : undefined;
		return {
			n: i + 1,
			raw,
			name: raw,
			year: year(col(r, 'year')),
			kind: kind ?? 'movie',
			status: rating ? 'watched' : 'planning',
			rating,
			imdb: col(r, 'const').trim(),
			...(kind ? {} : { skip: 'Not a movie or show' })
		};
	});
}

function fromLetterboxd(rows: string[][], watchlist: boolean): Row[] {
	const h = rows[0].map((x) => x.trim().toLowerCase());
	const col = (r: string[], name: string) => r[h.indexOf(name)] ?? '';
	return rows.slice(1).map((r, i) => {
		const raw = col(r, 'name').trim();
		const rating = rating10(Number(col(r, 'rating')) * 2);
		return { n: i + 1, raw, name: raw, year: year(col(r, 'year')), kind: 'movie', status: watchlist && !rating ? 'planning' : 'watched', rating };
	});
}

function fromEmojifyCsv(rows: string[][]): Row[] {
	const h = rows[0].map((x) => x.trim().toLowerCase());
	const col = (r: string[], name: string) => r[h.indexOf(name)] ?? '';
	return rows.slice(1).map((r, i) => {
		const raw = col(r, 'name').trim();
		const link = col(r, 'tmdb link').match(/themoviedb\.org\/(movie|tv)\/(\d+)/);
		const kind: AiKind = col(r, 'kind') === 'Anime' ? 'anime' : link?.[1] === 'tv' ? 'tv' : 'movie';
		return {
			n: i + 1,
			raw,
			name: raw,
			year: year(col(r, 'year')),
			kind,
			status: EMOJIFY_STATUS[col(r, 'status').toLowerCase()] ?? 'planning',
			rating: rating10(Number(col(r, 'my rating (1-10)'))),
			...(link && { tmdb: { type: link[1] as 'movie' | 'tv', id: Number(link[2]) } })
		};
	});
}

function fromEmojifyJson(data: { items?: unknown }): Row[] {
	if (!Array.isArray(data.items)) throw new ImportError('This JSON is not an Emojify export.');
	return data.items.map((d: Record<string, unknown>, i) => {
		const t = d as unknown as Title & { status?: Status; review?: { rating?: number } };
		const ok = (t.type === 'movie' || t.type === 'tv') && Number.isInteger(t.id) && typeof t.name === 'string';
		const { id, type, kind, name, year: y, rating, backdrop, poster } = t;
		return {
			n: i + 1,
			raw: String(t.name ?? ''),
			name: String(t.name ?? ''),
			year: year(String(y ?? '')),
			kind: t.kind === 'Anime' ? 'anime' : t.type === 'tv' ? 'tv' : 'movie',
			status: (['planning', 'ongoing', 'watched', 'dropped'] as Status[]).includes(t.status!) ? t.status! : 'planning',
			rating: rating10(Number(t.review?.rating)),
			...(ok ? { tmdb: { type, id }, title: { id, type, kind, name, year: y, rating, backdrop, poster } } : { skip: 'Not a movie or show' })
		};
	});
}

function fromMal(xml: string): Row[] {
	const blocks = xml.match(/<anime>[\s\S]*?<\/anime>/g) ?? [];
	return blocks.map((b, i) => {
		const raw = tag(b, 'series_title');
		const { base, season } = stripSeason(raw, 'anime');
		const type = tag(b, 'series_type');
		const eps = Number(tag(b, 'series_episodes'));
		return {
			n: i + 1,
			raw,
			name: base,
			season,
			kind: 'anime',
			status: MAL_STATUS[tag(b, 'my_status').toLowerCase()] ?? 'planning',
			rating: rating10(Number(tag(b, 'my_score'))),
			extra: [type, eps ? `${eps} eps` : ''].filter(Boolean).join(', ') || undefined
		};
	});
}

const FORMATS = 'an IMDb ratings or watchlist CSV, a MyAnimeList XML export, a Letterboxd-style CSV (Name, Year, Rating) or an Emojify export';

/** Read an export file into rows. Throws ImportError with a message for the person. */
export function parseFile(text: string, fileName = ''): { source: Source; rows: Row[] } {
	const t = text.trim();
	let out: { source: Source; rows: Row[] } | null = null;
	if (t.startsWith('{')) {
		let data: unknown;
		try {
			data = JSON.parse(t);
		} catch {
			throw new ImportError(`Couldn't read this file. Use ${FORMATS}.`);
		}
		out = { source: 'emojify', rows: fromEmojifyJson(data as { items?: unknown }) };
	} else if (/<myanimelist[\s>]/i.test(t)) {
		out = { source: 'mal', rows: fromMal(t) };
	} else {
		const rows = csv(t);
		const h = (rows[0] ?? []).map((x) => x.trim().toLowerCase());
		if (h.includes('const') && h.includes('title type')) {
			const ratings = h.includes('your rating');
			out = { source: ratings ? 'imdb-ratings' : 'imdb-watchlist', rows: fromImdb(rows, ratings) };
		} else if (h.includes('tmdb link') && h.includes('name')) out = { source: 'emojify', rows: fromEmojifyCsv(rows) };
		else if (h.includes('name') && h.includes('year')) out = { source: 'letterboxd', rows: fromLetterboxd(rows, /watchlist/i.test(fileName)) };
	}
	if (!out) throw new ImportError(`Couldn't read this file. Use ${FORMATS}.`);
	out.rows = out.rows.filter((r) => r.raw);
	if (!out.rows.length) throw new ImportError('This file has no titles in it.');
	if (out.rows.length > ROWS_MAX) throw new ImportError(`This file has ${out.rows.length} titles. Import up to ${ROWS_MAX} at once.`);
	return out;
}

// ---------- matching ----------

/** The TMDB results that can be this row: the same TMDB id (Emojify export), else the same name and year,
 *  preferring the row's kind (anime / movie / tv) when some results have it. */
export function candidatesFor(r: Row, found: Title[]): Title[] {
	if (r.tmdb) return found.filter((t) => t.type === r.tmdb!.type && t.id === r.tmdb!.id).slice(0, 1);
	const same = found.filter((t) => sameTitle({ name: r.name, year: r.year, type: r.kind, why: '' }, t));
	const kind = same.filter((t) => kindOfTitle(t) === r.kind || (r.kind === 'anime' && t.kind === 'Anime'));
	const unique = (ts: Title[]) => ts.filter((t, i) => ts.findIndex((x) => x.type === t.type && x.id === t.id) === i);
	return unique(kind.length ? kind : same).slice(0, 5);
}

// ---------- the preview ----------

export type State = 'ready' | 'ambiguous' | 'notFound' | 'seasons' | 'existing' | 'locked' | 'skipped';
/** AI's suggestion for an unresolved entry; green = sure and checked against TMDB. */
export type Suggestion = { title: Title | null; green: boolean; why: string };
/** One line of the preview: a row, or several rows that point to the same TMDB series. */
export type Entry = {
	id: string;
	rows: Row[];
	state: State;
	candidates: Title[]; // the TMDB titles this could be (ambiguous / not found after a search)
	title?: Title; // the match (or the person's pick)
	status: Status;
	rating?: number;
	choice?: 'keep' | 'take' | 'skip';
	resolved: boolean;
	ai?: Suggestion;
};
export type Mine = { type: 'movie' | 'tv'; id: number; reviewed: boolean };

export const key = (t: Pick<Title, 'type' | 'id'>) => `${t.type}-${t.id}`;
const RANK: Record<Status, number> = { planning: 0, ongoing: 1, dropped: 2, watched: 3 };

/** Several rows on one series: Watched only if all are, same status if all agree, else Ongoing; highest rating. */
function combine(rows: Row[]): { status: Status; rating?: number } {
	const statuses = new Set(rows.map((r) => r.status));
	const status: Status = statuses.size === 1 ? rows[0].status : 'ongoing';
	const ratings = rows.map((r) => r.rating ?? 0);
	return { status, rating: rating10(Math.max(...ratings)) };
}

/** An entry with a title: locked if I reviewed it here, a keep/take question if it's in my list unreviewed. */
export function settle(e: Entry, mine: Map<string, Mine>): Entry {
	if (!e.title || e.choice === 'skip') return e;
	const m = mine.get(key(e.title));
	if (m?.reviewed) return { ...e, state: 'locked', resolved: true, choice: 'keep' };
	if (m) return { ...e, state: 'existing', resolved: e.choice === 'keep' || e.choice === 'take' };
	return { ...e, state: e.state === 'seasons' ? 'seasons' : 'ready', resolved: e.state !== 'seasons' || e.resolved };
}

/** Rows plus each row's candidates -> preview entries. One clear match: ready; several: ambiguous; none: not found.
 *  Rows on the same series become one seasons entry to confirm; the same movie twice merges (highest rating). */
export function classify(rows: Row[], cands: Title[][], mine: Map<string, Mine>): Entry[] {
	const out: Entry[] = [];
	const byKey = new Map<string, Entry>();
	rows.forEach((r, i) => {
		const base = { id: `r${r.n}`, rows: [r], status: r.status, rating: r.rating, candidates: cands[i] ?? [] };
		if (r.skip) return out.push({ ...base, state: 'skipped', resolved: true, choice: 'skip' });
		const c = cands[i] ?? [];
		if (c.length !== 1) return out.push({ ...base, state: c.length ? 'ambiguous' : 'notFound', resolved: false });
		const t = c[0];
		const k = key(t);
		const same = byKey.get(k);
		if (!same) {
			const e: Entry = { ...base, title: t, state: 'ready', resolved: true };
			byKey.set(k, e);
			return out.push(e);
		}
		same.rows.push(r);
		if (t.type === 'tv') Object.assign(same, combine(same.rows), { state: 'seasons', resolved: false });
		else Object.assign(same, { status: RANK[r.status] > RANK[same.status] ? r.status : same.status, rating: rating10(Math.max(same.rating ?? 0, r.rating ?? 0)) });
	});
	return out.map((e) => settle(e, mine));
}

/** Can the merge run: nothing left that needs the person. */
export const leftToResolve = (entries: Entry[]) => entries.filter((e) => !e.resolved).length;

export type Write = { title: Title; status: Status; rating?: number; replace: boolean };
/** What the merge writes. Locked (reviewed here) and kept titles are never written; ratings stay only on Watched
 *  and Dropped; one title picked twice keeps the further status and the higher rating. */
export function mergePlan(entries: Entry[], mine: Map<string, Mine>) {
	const writes = new Map<string, Write>();
	let kept = 0;
	let skipped = 0;
	for (const e of entries) {
		if (e.choice === 'skip' || !e.title) {
			skipped++;
			continue;
		}
		const m = mine.get(key(e.title));
		if (m?.reviewed || (m && e.choice !== 'take')) {
			kept++;
			continue;
		}
		const k = key(e.title);
		const prev = writes.get(k);
		const status = prev && RANK[prev.status] > RANK[e.status] ? prev.status : e.status;
		const best = Math.max(prev?.rating ?? 0, e.rating ?? 0);
		const rating = status === 'watched' || status === 'dropped' ? rating10(best) : undefined;
		writes.set(k, { title: e.title, status, rating, replace: !!m });
	}
	return { writes: [...writes.values()], added: [...writes.values()].filter((w) => !w.replace).length, kept, skipped };
}

// ---------- AI resolve ----------

export const AI_BATCH = 30;
export const AI_SCHEMA = {
	type: 'ARRAY',
	items: {
		type: 'OBJECT',
		properties: {
			row: { type: 'INTEGER' },
			pick: { type: 'INTEGER' },
			search: { type: 'STRING' },
			year: { type: 'INTEGER' },
			sure: { type: 'BOOLEAN' },
			why: { type: 'STRING' }
		},
		required: ['row', 'pick', 'sure', 'why']
	}
};
export type AiAnswer = { row: number; pick: number; search?: string; year?: number; sure: boolean; why: string };

/** The prompt for one batch of unresolved entries (numbered from 1), each with its TMDB candidates. */
export function aiPrompt(entries: Entry[]): string {
	const lines = entries.map((e, i) => {
		const r = e.rows[0];
		const cands = e.candidates.map((t, j) => `    ${j + 1}. ${t.name} (${t.year || '?'}, ${t.kind})`).join('\n');
		const what = [r.year, r.extra, r.season].filter(Boolean).join(', ');
		return `${i + 1}. "${r.raw}"${what ? ` (${what})` : ''}, ${r.kind}\n${cands || '    no TMDB results'}`;
	});
	return [
		'You help import a watch list into an app that uses TMDB titles. Each numbered row is a title from another',
		"service's export (MyAnimeList titles are often Japanese romaji; seasons are separate entries there but one show",
		'on TMDB). Under each row are the TMDB results found for it.',
		'For each row answer: row = its number; pick = the number of the TMDB result that is the same show or film',
		'(for a later season, the show itself), or -1 if none is; when pick is -1, search = the name to search TMDB with',
		'(the official English title) and year = its first release year; sure = true only when you are certain; why =',
		'a few words. Never guess a pick: use -1 with a search instead.',
		'',
		...lines
	].join('\n');
}

/** The AI's answers, cleaned: one per row number within range, picks outside the candidates become -1. */
export function aiAnswers(raw: unknown, entries: Entry[]): AiAnswer[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<number>();
	return raw.flatMap((a: Partial<AiAnswer>) => {
		const row = Number(a?.row);
		if (!Number.isInteger(row) || row < 1 || row > entries.length || seen.has(row)) return [];
		seen.add(row);
		const n = entries[row - 1].candidates.length;
		const pick = Number.isInteger(a.pick) && a.pick! >= 1 && a.pick! <= n ? a.pick! : -1;
		const search = typeof a.search === 'string' && a.search.trim() ? a.search.trim().slice(0, 200) : undefined;
		return [{ row, pick, search, year: year(String(a.year ?? '')), sure: a.sure === true, why: String(a.why ?? '').slice(0, 200) }];
	});
}
