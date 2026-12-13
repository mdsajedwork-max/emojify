// Server-only TMDB client. The token never leaves the server.
import { TMDB_READ_TOKEN } from '$app/env/private';
import { airedCount, toSeasons, type RawSeason, type Season } from '../seasons';
import { toEpisodes, type Episode, type RawEpisode } from '../episodes';

const API = 'https://api.themoviedb.org/3';
export const IMG = 'https://image.tmdb.org/t/p';

export class TmdbError extends Error {
	constructor(message: string, readonly status = 0) {
		super(message);
	}
}

async function get<T>(path: string, params: Record<string, string | number>): Promise<T> {
	const url = new URL(API + path);
	for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
	// a rate limit, a server error or a timeout is retried twice (400 ms, then 1200 ms; Retry-After up to 2 s)
	for (let attempt = 0; ; attempt++) {
		let res: Response | null = null;
		let failure: TmdbError;
		try {
			res = await fetch(url, {
				headers: { Authorization: `Bearer ${TMDB_READ_TOKEN}`, accept: 'application/json' },
				signal: AbortSignal.timeout(8000)
			});
			if (res.ok) return res.json() as Promise<T>;
			failure = new TmdbError(`TMDB ${res.status} on ${path}`, res.status);
			if (res.status !== 429 && res.status < 500) throw failure;
		} catch (e) {
			if (e instanceof TmdbError) throw e;
			failure = new TmdbError(`TMDB unreachable: ${(e as Error).message}`);
		}
		if (attempt >= 2) throw failure;
		const after = Number(res?.headers.get('retry-after')) * 1000;
		await new Promise((r) => setTimeout(r, Math.min(2000, after > 0 ? after : attempt ? 1200 : 400)));
	}
}

// Cache of TMDB promises by request. Storing the promise (not the value) also makes identical in-flight
// requests share one call. Failures are dropped so the next request retries. Callers must not mutate results.
// ponytail: per-server-instance memory; move to a shared KV store if hit rates on the host are low.
const MIN = 60_000;
const MAX_KEYS = 500;
const cache = new Map<string, { at: number; ttl: number; p: Promise<unknown> }>();

/** GET a TMDB path. Successful responses are reused for `ttl` ms (10 minutes by default). */
export function tmdb<T>(path: string, params: Record<string, string | number> = {}, ttl = 10 * MIN): Promise<T> {
	const key = `${path}?${Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&')}`;
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < hit.ttl) return hit.p as Promise<T>;

	const p = get<T>(path, params);
	cache.delete(key); // re-insert so Map order = age, oldest first
	cache.set(key, { at: Date.now(), ttl, p });
	if (cache.size > MAX_KEYS) cache.delete(cache.keys().next().value!);
	p.catch(() => cache.get(key)?.p === p && cache.delete(key));
	return p;
}

export const DAY = 24 * 60 * MIN;

export type Raw = {
	id: number;
	media_type?: string;
	title?: string;
	name?: string;
	backdrop_path: string | null;
	poster_path: string | null;
	vote_average: number;
	release_date?: string;
	first_air_date?: string;
	original_language: string;
	genre_ids: number[];
	popularity?: number;
	vote_count?: number;
};

export type Title = {
	id: number;
	type: 'movie' | 'tv';
	kind: 'Movie' | 'TV' | 'Anime' | 'Cartoon';
	name: string;
	year: string;
	rating: number;
	backdrop: string | null;
	poster: string | null;
};

export const ANIMATION = 16;
/** Anime = Japanese-original animation. */
export const ANIME = { with_genres: ANIMATION, with_original_language: 'ja' };
export const isAnime = (r: Raw) => r.genre_ids?.includes(ANIMATION) && r.original_language === 'ja';

export function toTitle(r: Raw, type = r.media_type as 'movie' | 'tv'): Title {
	const animated = r.genre_ids?.includes(ANIMATION);
	return {
		id: r.id,
		type,
		kind: animated ? (r.original_language === 'ja' ? 'Anime' : 'Cartoon') : type === 'tv' ? 'TV' : 'Movie',
		name: r.title ?? r.name ?? 'Untitled',
		year: (r.release_date ?? r.first_air_date ?? '').slice(0, 4),
		rating: Math.round(r.vote_average * 10) / 10,
		backdrop: r.backdrop_path && `${IMG}/w780${r.backdrop_path}`,
		poster: r.poster_path && `${IMG}/w342${r.poster_path}`
	};
}

/** Trending movies + TV this week (people filtered out). */
export async function trending(): Promise<Title[]> {
	const { results } = await tmdb<{ results: Raw[] }>('/trending/all/week');
	return results.filter((r) => (r.media_type === 'movie' || r.media_type === 'tv') && r.backdrop_path).map((r) => toTitle(r));
}

export type Page = { results: Raw[]; total_pages: number };
const withPoster = (r: Raw) => !!r.poster_path;

export type Source = { path: string; params?: Record<string, string | number>; type: 'movie' | 'tv' };
/** A list of titles (with posters) from one TMDB list endpoint. */
export const fetchList = (s: Source) => tmdb<Page>(s.path, s.params).then((p) => p.results.filter(withPoster).map((r) => toTitle(r, s.type)));

/** "Popular" for each kind, the same on Home and on the Movies / TV / Anime pages. Movies and TV leave animation out. */
export const POPULAR = {
	movies: { path: '/discover/movie', type: 'movie', params: { sort_by: 'popularity.desc', without_genres: ANIMATION } },
	tv: { path: '/discover/tv', type: 'tv', params: { sort_by: 'popularity.desc', without_genres: ANIMATION } },
	anime: { path: '/discover/tv', type: 'tv', params: { ...ANIME, sort_by: 'popularity.desc' } }
} satisfies Record<string, Source>;

export type Section = { items: Title[]; failed: boolean };
/** Each section loads on its own: one TMDB failure leaves the rest of the page working. */
export const safe = (p: Promise<Title[]>): Promise<Section> =>
	p.then((items) => ({ items, failed: false })).catch((e) => (console.error(e), { items: [], failed: true }));

/** TMDB-only responses (no user data) can be cached by Vercel's CDN, which answers from near the user instead of
 *  a round trip to the function: fresh 10 min, then served stale for up to a day while one request refreshes it.
 *  Skipped when any section failed, so an outage isn't cached. */
export function cdnCache(setHeaders: (h: Record<string, string>) => void, ...sections: { failed: boolean }[]) {
	if (!sections.some((s) => s.failed)) setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=600, stale-while-revalidate=86400' });
}

/** A title with its full release date (for sorting a franchise; '' when unknown) and TMDB vote count (for its cover). */
export type Part = Title & { date: string; votes?: number };
const dateOf = (r: Raw) => r.release_date ?? r.first_air_date ?? '';
const partOf = (r: Raw, type: 'movie' | 'tv'): Part => ({ ...toTitle(r, type), date: dateOf(r), ...(r.vote_count != null && { votes: r.vote_count }) });

/** A movie or show by name (and release / first air year, if given), with its date. Posters only, first page. */
export async function searchTitles(query: string, type: 'movie' | 'tv', year?: number): Promise<Part[]> {
	const { results } = await tmdb<Page>(`/search/${type}`, { query, ...(year && { [type === 'tv' ? 'first_air_date_year' : 'year']: year }) });
	return results.filter(withPoster).map((r) => partOf(r, type));
}

/** A movie's box office, vote count, collection and backdrop (for guide covers and collection expansion). Cached a day. */
export async function movieInfo(id: number): Promise<{ revenue: number; votes: number; collectionId: number | null; backdrop: string | null } | null> {
	try {
		const r = await tmdb<Raw & { revenue?: number; belongs_to_collection?: { id: number } | null }>(`/movie/${id}`, {}, DAY);
		return {
			revenue: r.revenue ?? 0,
			votes: r.vote_count ?? 0,
			collectionId: r.belongs_to_collection?.id ?? null,
			backdrop: r.backdrop_path && `${IMG}/w780${r.backdrop_path}`
		};
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
}

/** One movie or show by its TMDB id, with its date. Null if TMDB has no such title. Cached a day. */
export async function titleById(type: 'movie' | 'tv', id: number): Promise<Part | null> {
	try {
		const r = await tmdb<Raw>(`/${type}/${id}`, {}, DAY);
		return partOf(r, type);
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
}

/** A TMDB collection (a franchise such as Star Wars): its movies with posters, in TMDB's order. Null if it doesn't exist. */
export type Collection = { id: number; name: string; backdrop: string | null; parts: Part[] };
export async function collection(id: number): Promise<Collection | null> {
	try {
		const c = await tmdb<{ id: number; name: string; backdrop_path: string | null; parts: Raw[] }>(`/collection/${id}`, {}, DAY);
		return {
			id: c.id,
			name: c.name,
			backdrop: c.backdrop_path && `${IMG}/w780${c.backdrop_path}`,
			parts: c.parts.filter(withPoster).map((r) => partOf(r, 'movie'))
		};
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
}

/** Collections matching a name (TMDB's first page). */
export async function searchCollections(query: string): Promise<{ id: number; name: string; backdrop: string | null }[]> {
	const { results } = await tmdb<{ results: { id: number; name: string; backdrop_path: string | null }[] }>('/search/collection', { query }, DAY);
	return results.map((c) => ({ id: c.id, name: c.name, backdrop: c.backdrop_path && `${IMG}/w780${c.backdrop_path}` }));
}

/** Titles TMDB recommends for a given title. */
export async function recommendations(seed: Pick<Title, 'id' | 'type'>): Promise<Title[]> {
	const { results } = await tmdb<Page>(`/${seed.type}/${seed.id}/recommendations`);
	return results.filter(withPoster).map((r) => toTitle(r, (r.media_type as 'movie' | 'tv') ?? seed.type));
}

export type Details = {
	id: number;
	type: 'movie' | 'tv';
	kind: Title['kind'];
	name: string;
	tagline: string;
	overview: string;
	year: string;
	date: string;
	rating: number;
	votes: number;
	runtime: string; // "2h 15m" or "3 seasons · 24 eps"
	genres: string[];
	seasons: Season[]; // series only, incl. specials (n 0)
	ended: boolean; // series only: TMDB says it has ended or was canceled
	backdrop: string | null;
	poster: string | null;
	trailer: string | null; // YouTube key
	cast: { id: number; name: string; role: string; photo: string | null }[];
	more: Title[];
};

/** Full details for one title, or null when TMDB doesn't know it. */
export async function details(type: 'movie' | 'tv', id: number): Promise<Details | null> {
	type R = Raw & {
		tagline?: string;
		overview: string;
		vote_count: number;
		runtime?: number;
		number_of_seasons?: number;
		number_of_episodes?: number;
		seasons?: RawSeason[];
		status?: string;
		genres: { id: number; name: string }[];
		credits: { cast: { id: number; name: string; character: string; profile_path: string | null }[] };
		videos: { results: { key: string; site: string; type: string; official: boolean }[] };
		recommendations: { results: Raw[] };
	};
	let r: R;
	try {
		r = await tmdb<R>(`/${type}/${id}`, { append_to_response: 'credits,videos,recommendations' });
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
	const base = toTitle({ ...r, genre_ids: r.genres.map((g) => g.id) }, type);
	const mins = r.runtime ?? 0;
	const yt = r.videos.results.filter((v) => v.site === 'YouTube');
	const trailer = yt.find((v) => v.type === 'Trailer' && v.official) ?? yt.find((v) => v.type === 'Trailer') ?? yt[0];
	return {
		...base,
		backdrop: r.backdrop_path && `${IMG}/w1280${r.backdrop_path}`,
		poster: r.poster_path && `${IMG}/w500${r.poster_path}`,
		tagline: r.tagline ?? '',
		overview: r.overview,
		date: r.release_date ?? r.first_air_date ?? '',
		votes: r.vote_count,
		runtime:
			type === 'movie'
				? mins ? `${Math.floor(mins / 60)}h ${mins % 60}m` : ''
				: r.number_of_seasons
					? `${r.number_of_seasons} season${r.number_of_seasons > 1 ? 's' : ''} · ${r.number_of_episodes} eps`
					: '',
		genres: r.genres.map((g) => g.name),
		seasons: type === 'tv' ? toSeasons(r.seasons) : [],
		ended: type === 'tv' && ENDED.includes(r.status ?? ''),
		trailer: trailer?.key ?? null,
		// TMDB lists an actor once per role: merge them, since the page keys cast by person id
		cast: [
			...r.credits.cast
				.reduce((m, c) => {
					const had = m.get(c.id);
					if (had) had.role = [had.role, c.character].filter(Boolean).join(' / ');
					else m.set(c.id, { id: c.id, name: c.name, role: c.character, photo: c.profile_path && `${IMG}/w185${c.profile_path}` });
					return m;
				}, new Map<number, Details['cast'][number]>())
				.values()
		].slice(0, 15),
		more: [
			...new Map(
				r.recommendations.results
					.filter((x) => x.poster_path)
					.map((x) => toTitle(x, (x.media_type as 'movie' | 'tv') ?? type))
					.map((t) => [t.type + t.id, t])
			).values()
		]
	};
}

/** TMDB's series record (cached): the parts the season lookups read. null if TMDB doesn't know it. */
async function tvRecord(id: number): Promise<{ seasons?: RawSeason[]; status?: string } | null> {
	try {
		return await tmdb<{ seasons?: RawSeason[]; status?: string }>(`/tv/${id}`, {}, 60 * MIN);
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
}

/** TMDB marks a series over with one of these statuses. */
const ENDED = ['Ended', 'Canceled'];

/** How many seasons of a series have aired (specials excluded), and whether it has ended; null if TMDB doesn't know it. */
export async function airedStatus(id: number): Promise<{ aired: number; ended: boolean } | null> {
	const r = await tvRecord(id);
	return r && { aired: airedCount(toSeasons(r.seasons)), ended: ENDED.includes(r.status ?? '') };
}

/** A series' seasons (incl. specials, n 0); null if TMDB doesn't know it. */
export async function tvSeasons(id: number): Promise<Season[] | null> {
	const r = await tvRecord(id);
	return r && toSeasons(r.seasons);
}

/** One season's episodes; null if TMDB doesn't know the show or season. */
export async function seasonEpisodes(id: number, n: number): Promise<Episode[] | null> {
	try {
		return toEpisodes((await tmdb<{ episodes?: RawEpisode[] }>(`/tv/${id}/season/${n}`, {}, 60 * MIN)).episodes);
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
}

export type Person = {
	id: number;
	name: string;
	photo: string | null;
	dept: string; // "Acting", "Directing", …
	bio: string;
	born: string; // YYYY-MM-DD or ''
	died: string;
	place: string;
	knownFor: Title[]; // most-voted, up to 20
	titles: Title[]; // everything they're credited on (cast or crew), newest first
};

// talk shows and news are mostly "Self" appearances, not their work
const TALK_NEWS = [10767, 10763];

/** A person with all their credits, or null when TMDB doesn't know them. */
export async function person(id: number): Promise<Person | null> {
	type Credit = Raw & { vote_count?: number };
	type R = {
		id: number;
		name: string;
		profile_path: string | null;
		known_for_department: string | null;
		biography: string;
		birthday: string | null;
		deathday: string | null;
		place_of_birth: string | null;
		combined_credits: { cast: Credit[]; crew: Credit[] };
	};
	let r: R;
	try {
		r = await tmdb<R>(`/person/${id}`, { append_to_response: 'combined_credits' });
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
	// one entry per title, even when they're credited several times (e.g. actor + producer)
	const byTitle = new Map<string, Credit>();
	for (const c of [...r.combined_credits.cast, ...r.combined_credits.crew]) {
		if ((c.media_type !== 'movie' && c.media_type !== 'tv') || !c.poster_path || c.genre_ids?.some((g) => TALK_NEWS.includes(g))) continue;
		const key = `${c.media_type}-${c.id}`;
		if (!byTitle.has(key)) byTitle.set(key, c);
	}
	const credits = [...byTitle.values()];
	const date = (c: Credit) => c.release_date || c.first_air_date || '';
	return {
		id: r.id,
		name: r.name,
		photo: r.profile_path && `${IMG}/w342${r.profile_path}`,
		dept: r.known_for_department ?? '',
		bio: r.biography,
		born: r.birthday ?? '',
		died: r.deathday ?? '',
		place: r.place_of_birth ?? '',
		knownFor: [...credits].sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0)).slice(0, 20).map((c) => toTitle(c)),
		// undated (announced) titles go last
		titles: [...credits].sort((a, b) => (date(b) || '0').localeCompare(date(a) || '0')).map((c) => toTitle(c))
	};
}

// TV lumps genres together ("Action & Adventure"); split them so movie and TV chips match
const SPLIT: Record<string, string[]> = {
	'Action & Adventure': ['Action', 'Adventure'],
	'Sci-Fi & Fantasy': ['Science Fiction', 'Fantasy'],
	'War & Politics': ['War']
};
const splitGenres = (names: string[]) => [...new Set(names.flatMap((n) => SPLIT[n] ?? [n]))];

/** One title's genre names (TV's combined ones split), or [] when TMDB doesn't know it. */
export async function genresOf(type: 'movie' | 'tv', id: number): Promise<string[]> {
	try {
		const r = await tmdb<{ genres?: { name: string }[] }>(`/${type}/${id}`, {}, DAY);
		return splitGenres((r.genres ?? []).map((g) => g.name));
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return [];
		throw e;
	}
}

/** What My List analytics needs of one title: genres, minutes (a movie's runtime, a series' usual episode length),
 *  and a series' episodes per season. Same TMDB call (and day cache) as genresOf. */
export type Stats = { genres: string[]; mins: number; seasons?: Record<string, number> };
export async function statsOf(type: 'movie' | 'tv', id: number): Promise<Stats | null> {
	type R = {
		genres?: { name: string }[];
		runtime?: number;
		episode_run_time?: number[];
		last_episode_to_air?: { runtime?: number | null } | null;
		seasons?: { season_number: number; episode_count: number }[];
	};
	let r: R;
	try {
		r = await tmdb<R>(`/${type}/${id}`, {}, DAY);
	} catch (e) {
		if (e instanceof TmdbError && e.status === 404) return null;
		throw e;
	}
	const genres = splitGenres((r.genres ?? []).map((g) => g.name));
	if (type === 'movie') return { genres, mins: r.runtime ?? 0 };
	const runs = r.episode_run_time ?? [];
	const mins = runs.length ? Math.round(runs.reduce((a, b) => a + b, 0) / runs.length) : (r.last_episode_to_air?.runtime ?? 0);
	// season 0 is specials: not counted
	const seasons = Object.fromEntries((r.seasons ?? []).filter((s) => s.season_number > 0).map((s) => [s.season_number, s.episode_count]));
	return { genres, mins, seasons };
}
