// Movies / TV / Anime pages share one shape: hero (trending), "you might like", a few rows,
// or, when a search/filter is active, a grid of matching results.
import { tmdb, toTitle, recommendations, fetchList, safe, isAnime, DAY, ANIMATION, ANIME, POPULAR, cdnCache } from './tmdb';
import type { Page, Raw, Section, Source, Title } from './tmdb';

export type Kind = 'movies' | 'tv' | 'anime';
type Type = 'movie' | 'tv';
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

type Config = {
	type: Type; // what search/discover/genres use
	trending: Source;
	rows: { title: string; src: Source }[];
	base?: Source['params']; // always-on discover filters (anime)
};

const CONFIG: Record<Kind, Config> = {
	movies: {
		type: 'movie',
		trending: { path: '/trending/movie/week', type: 'movie' },
		rows: [
			{ title: 'Now playing', src: { path: '/movie/now_playing', type: 'movie' } },
			{ title: 'Popular', src: POPULAR.movies },
			{ title: 'Top rated', src: { path: '/movie/top_rated', type: 'movie' } },
			{ title: 'Coming soon', src: { path: '/movie/upcoming', type: 'movie' } }
		]
	},
	tv: {
		type: 'tv',
		trending: { path: '/trending/tv/week', type: 'tv' },
		rows: [
			{ title: 'Airing today', src: { path: '/tv/airing_today', type: 'tv' } },
			{ title: 'Popular', src: POPULAR.tv },
			{ title: 'Top rated', src: { path: '/tv/top_rated', type: 'tv' } },
			{ title: 'On the air', src: { path: '/tv/on_the_air', type: 'tv' } }
		]
	},
	anime: {
		type: 'tv',
		base: ANIME,
		// TMDB has no anime trending list: "popular among shows that aired in the last 90 days" stands in for it.
		trending: { path: '/discover/tv', type: 'tv', params: { ...ANIME, sort_by: 'popularity.desc', 'air_date.gte': daysAgo(90) } },
		rows: [
			{ title: 'Popular', src: POPULAR.anime },
			{ title: 'Top rated', src: { path: '/discover/tv', type: 'tv', params: { ...ANIME, sort_by: 'vote_average.desc', 'vote_count.gte': 300 } } },
			{ title: 'Anime movies', src: { path: '/discover/movie', type: 'movie', params: { ...ANIME, sort_by: 'popularity.desc' } } }
		]
	}
};

const SORTS = {
	popular: 'Most popular',
	rated: 'Highest rated',
	new: 'Newest'
} as const;
export type Sort = keyof typeof SORTS;

export type Filters = { q: string; genres: number[]; sort: Sort; year: string };

export function readFilters(url: URL): Filters {
	const sort = url.searchParams.get('sort') as Sort;
	return {
		q: url.searchParams.get('q')?.trim() ?? '',
		genres: url.searchParams.getAll('genre').map(Number).filter(Boolean),
		sort: sort in SORTS ? sort : 'popular',
		year: /^\d{4}$/.test(url.searchParams.get('year') ?? '') ? url.searchParams.get('year')! : ''
	};
}
const isFiltering = (f: Filters) => !!(f.q || f.genres.length || f.year || f.sort !== 'popular');

export async function genres(kind: Kind): Promise<{ id: number; name: string }[]> {
	const { genres } = await tmdb<{ genres: { id: number; name: string }[] }>(`/genre/${CONFIG[kind].type}/list`, {}, DAY);
	// animation is implied on the anime page and excluded nowhere else, so hide it only there
	return kind === 'anime' ? genres.filter((g) => g.id !== ANIMATION) : genres;
}

/** Browse view: hero + you might like + rows. Only the hero is awaited; "you might like" and each row are promises
 *  that stream in on their own (progressive-loading spec). `safe()` never rejects: a failed row shows its error state. */
export async function browse(kind: Kind) {
	const c = CONFIG[kind];
	const rows = c.rows.map((r) => ({ title: r.title, section: safe(fetchList(r.src)) }));
	const hero = await safe(fetchList(c.trending).then((t) => t.filter((x) => x.backdrop).slice(0, 10)));
	const seed = hero.items[0];
	const forYou: Promise<Section> = seed
		? // recommendations mix in other cartoons: the anime page keeps only anime
			safe(recommendations(seed).then((r) => (kind === 'anime' ? r.filter((t) => t.kind === 'Anime') : r)))
		: Promise.resolve<Section>({ items: [], failed: true });
	return { hero, seedName: seed?.name ?? null, forYou, rows };
}

/** Search results. Anime keeps only Japanese animation from a general TV search, so it reads up to 3 pages
 *  (pages 2-3 in parallel) to still fill a page. ponytail: 3 pages max; real paging when someone needs more. */
async function searchPages(search: (page: number) => Promise<Page>, anime: boolean): Promise<Raw[]> {
	const first = await search(1);
	if (!anime || first.results.filter(isAnime).length >= 20) return first.results;
	const more = await Promise.all([2, 3].filter((n) => n <= first.total_pages).map(search));
	return [first, ...more].flatMap((p) => p.results);
}

/** Results view for a search and/or filters. One page of up to 20. ponytail: add paging when someone scrolls past 20. */
export async function results(kind: Kind, f: Filters): Promise<Section> {
	const c = CONFIG[kind];
	const year = c.type === 'movie' ? 'primary_release_year' : 'first_air_date_year';

	if (f.q) {
		// TMDB search can't filter by genre or sort, so do that here
		const search = (page: number) => tmdb<Page>(`/search/${c.type}`, { query: f.q, page, ...(f.year && { [year]: f.year }) });
		return safe(
			searchPages(search, kind === 'anime').then((found) => {
				let r = found.filter((x) => x.poster_path);
				if (kind === 'anime') r = r.filter(isAnime);
				if (f.genres.length) r = r.filter((x) => f.genres.some((g) => x.genre_ids.includes(g)));
				if (f.sort === 'rated') r.sort((a, b) => b.vote_average - a.vote_average);
				if (f.sort === 'new') r.sort((a, b) => (b.release_date ?? b.first_air_date ?? '').localeCompare(a.release_date ?? a.first_air_date ?? ''));
				return r.map((x) => toTitle(x, c.type));
			})
		);
	}

	const dateField = c.type === 'movie' ? 'primary_release_date' : 'first_air_date';
	const sort_by = { popular: 'popularity.desc', rated: 'vote_average.desc', new: `${dateField}.desc` }[f.sort];
	const genreParam = [...(c.base ? [ANIMATION] : []), ...(f.genres.length ? [f.genres.join('|')] : [])].join(',');
	return safe(
		fetchList({
			path: `/discover/${c.type}`,
			type: c.type,
			params: {
				...c.base,
				sort_by,
				...(genreParam && { with_genres: genreParam }),
				...(f.sort === 'rated' && { 'vote_count.gte': 200 }),
				...(f.sort === 'new' && { [`${dateField}.lte`]: daysAgo(0) }),
				...(f.year && { [year]: f.year })
			}
		})
	);
}

/** Movie + TV genres merged by name. TMDB's TV list pairs some ("Action & Adventure", "Sci-Fi & Fantasy"),
 *  so those split into the movie names; TV-only ones (Kids, Reality, …) are added as-is. */
export async function allGenres(): Promise<{ name: string; ids: number[] }[]> {
	type G = { genres: { id: number; name: string }[] };
	const [m, t] = await Promise.all([tmdb<G>('/genre/movie/list', {}, DAY), tmdb<G>('/genre/tv/list', {}, DAY)]);
	const byName = new Map(m.genres.map((g) => [g.name, [g.id]]));
	for (const g of t.genres)
		for (const part of g.name.split(' & ').map((n) => (n === 'Sci-Fi' ? 'Science Fiction' : n === 'Politics' ? 'War' : n))) {
			const ids = byName.get(part) ?? byName.set(part, []).get(part)!;
			if (!ids.includes(g.id)) ids.push(g.id);
		}
	return [...byName].map(([name, ids]) => ({ name, ids })).sort((a, b) => a.name.localeCompare(b.name));
}

export type SearchFilters = { types: Kind[]; from: number; to: number; genres: string[] };

/** The search overlay: one query across the chosen kinds, then year range + genres (any of), most popular first.
 *  Movies and TV are inclusive (anime shows can match "TV"); "anime" keeps only Japanese animation. */
export async function search(q: string, f: SearchFilters): Promise<Title[]> {
	const kinds: Kind[] = f.types.length ? f.types : ['movies', 'tv', 'anime'];
	const want = f.genres.length ? new Set((await allGenres()).filter((g) => f.genres.includes(g.name)).flatMap((g) => g.ids)) : null;
	const lists = await Promise.all(
		kinds.map(async (k) => {
			const type = CONFIG[k].type;
			const found = await searchPages((page) => tmdb<Page>(`/search/${type}`, { query: q, page }), k === 'anime');
			return (k === 'anime' ? found.filter(isAnime) : found).map((r) => ({ r, type }));
		})
	);
	const seen = new Set<string>();
	return lists
		.flat()
		.filter(({ r, type }) => {
			const key = `${type}-${r.id}`;
			if (seen.has(key) || !r.poster_path) return false;
			seen.add(key);
			const y = Number((r.release_date ?? r.first_air_date ?? '').slice(0, 4));
			if ((f.from || f.to) && !y) return false;
			if (f.from && y < f.from) return false;
			if (f.to && y > f.to) return false;
			return !want || r.genre_ids.some((g) => want.has(g));
		})
		.sort((a, b) => (b.r.popularity ?? 0) - (a.r.popularity ?? 0))
		.slice(0, 40)
		.map(({ r, type }) => toTitle(r, type));
}

/** Search with no name: the most popular titles that match the filters (TMDB discover), up to 40.
 *  Genres are "any of"; anime keeps only Japanese animation, so its genres are checked after fetching. */
export async function discover(f: SearchFilters): Promise<Title[]> {
	const kinds: Kind[] = f.types.length ? f.types : ['movies', 'tv', 'anime'];
	const ids = f.genres.length ? (await allGenres()).filter((g) => f.genres.includes(g.name)).flatMap((g) => g.ids) : [];
	const want = new Set(ids);
	const lists = await Promise.all(
		kinds.map(async (k) => {
			const type = CONFIG[k].type;
			const date = type === 'movie' ? 'primary_release_date' : 'first_air_date';
			const params: Record<string, string | number> = {
				sort_by: 'popularity.desc',
				'vote_count.gte': 10, // skips near-empty entries that sort high on popularity alone
				...(f.from && { [`${date}.gte`]: `${f.from}-01-01` }),
				...(f.to && { [`${date}.lte`]: `${f.to}-12-31` }),
				...(k === 'anime' ? ANIME : ids.length ? { with_genres: ids.join('|') } : {})
			};
			// ponytail: anime with genres reads 3 pages and filters; a genre TMDB tags rarely can come back thin
			const pages = k === 'anime' && ids.length ? [1, 2, 3] : [1, 2];
			const found = (await Promise.all(pages.map((page) => tmdb<Page>(`/discover/${type}`, { ...params, page })))).flatMap((p) => p.results);
			return (k === 'anime' && ids.length ? found.filter((r) => r.genre_ids.some((g) => want.has(g))) : found).map((r) => ({ r, type }));
		})
	);
	const seen = new Set<string>();
	return lists
		.flat()
		.filter(({ r, type }) => {
			const key = `${type}-${r.id}`;
			if (seen.has(key) || !r.poster_path) return false;
			seen.add(key);
			return true;
		})
		.sort((a, b) => (b.r.popularity ?? 0) - (a.r.popularity ?? 0))
		.slice(0, 40)
		.map(({ r, type }) => toTitle(r, type));
}

export async function loadCategory(kind: Kind, url: URL, setHeaders: (h: Record<string, string>) => void) {
	const filters = readFilters(url);
	const [genreList, view] = await Promise.all([
		genres(kind).catch(() => []),
		isFiltering(filters) ? results(kind, filters).then((r) => ({ mode: 'results' as const, ...r })) : browse(kind).then((b) => ({ mode: 'browse' as const, ...b }))
	]);
	// browse: decided from the hero and genres, because the rows stream after the headers are sent
	cdnCache(setHeaders, { failed: !genreList.length }, ...(view.mode === 'results' ? [view] : [view.hero]));
	return { kind, filters, genres: genreList, sorts: SORTS, view };
}
