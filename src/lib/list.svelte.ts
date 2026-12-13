// My List, pure: the state the catalog reads (list, folders, custom statuses), the types, and helpers that need no
// Firestore. No firebase import here, so catalog pages (home, movies, tv, anime, title) don't download Firestore.
// watchlist.svelte.ts keeps the Firestore sync and the writes, and re-exports everything here, so its importers don't change.
import type { Title } from './server/tmdb';
import type { Status } from './seasons';

export type { Status };
/** seasons: how many aired seasons a series had when it was reviewed */
export type Review = { rating: number; note?: string; seasons?: number };
export type Saved = Title & {
	status: Status;
	review?: Review;
	folders: string[];
	seasons?: number[]; // series: watched season numbers
	totalSeasons?: number; // series: aired seasons at the last check
	newSeason?: boolean; // series: a season aired after it was fully watched
	newEpisodes?: boolean; // series: a finished season got more episodes
	seen?: string; // dropped series: what was watched ("S1–S2, S3 (4 eps)"), what its review covers
	ended?: boolean; // series: TMDB says it has ended or was canceled (the new-season check skips it)
	genres?: string[]; // saved when added from a page that knew them (the folder page uses these first)
	mins?: number; // minutes watched (watchtime.ts); missing = not counted yet
	eps?: number; // series: episodes seen
	watchedAt?: { toMillis(): number }; // when the time watched last grew
};
/** public: shown on my profile to others (default private) */
export type Folder = { id: string; name: string; emoji: string; public: boolean };
export const FOLDER_EMOJI = '📁'; // default, and for folders made before emojis

/** The first character if it's an emoji (incl. multi-part ones like 👨‍👩‍👧), else the default. */
export function oneEmoji(s: string): string {
	const first = [...new Intl.Segmenter().segment(s.trim())][0]?.segment ?? '';
	return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(first) ? first : FOLDER_EMOJI;
}

export const STATUSES: { id: Status; label: string }[] = [
	{ id: 'planning', label: 'Planning to watch' },
	{ id: 'ongoing', label: 'Ongoing' },
	{ id: 'watched', label: 'Watched' },
	{ id: 'dropped', label: 'Dropped' }
];
export type Section = { public: boolean };
export type Sections = Partial<Record<Status, Section>>;
/** Which statuses the owner shows visitors (missing = public). */
export const sections = $state<{ custom: Sections }>({ custom: {} });
/** A status as this list's owner set it up (my own unless `custom` is someone else's). */
export function statusInfo(id: Status, custom: Sections = sections.custom) {
	const d = STATUSES.find((s) => s.id === id) ?? STATUSES[0];
	const c = custom[id];
	return { ...d, public: c?.public !== false };
}

/** The review scale, worst to best; a review stores the 1-based position. */
export const RATINGS = ['🤮', '😖', '😴', '😕', '😐', '🙂', '😊', '😄', '🤩', '🤯'];
export const NOTE_MAX = 500;
export const FOLDER_MAX = 20;

export const list = $state<{ items: Saved[]; ready: boolean; failed: boolean }>({ items: [], ready: false, failed: false });
export const folders = $state<{ items: Folder[]; ready: boolean }>({ items: [], ready: false });

// timestamp helpers live in stamps.ts (pure, so taste.ts can use them under node); list code gets them from here
export { ms, changed } from './stamps';

export const key = (t: Pick<Title, 'type' | 'id'>) => `${t.type}-${t.id}`;

export const entryOf = (t: Pick<Title, 'type' | 'id'>) => list.items.find((s) => key(s) === key(t));

/** A poster's badge: "S2 of 5" for a series part-way through (🆕 when a season aired after finishing), and my review
 *  as its number (1–10), which the poster draws as a face. */
export function badgeOf(s: Saved): { text: string; rating?: number } | undefined {
	const done = s.seasons?.filter((n) => n > 0).length ?? 0;
	const progress = (s.status === 'ongoing' || s.status === 'dropped') && done && s.totalSeasons ? `S${done} of ${s.totalSeasons}` : '';
	const text = [(s.newSeason || s.newEpisodes) && s.status === 'ongoing' ? '🆕' : '', progress].filter(Boolean).join(' ');
	const rating = s.review?.rating;
	return text || rating ? { text, rating } : undefined;
}
export const isSaved = (t: Pick<Title, 'type' | 'id'>) => !!entryOf(t);

/** Normalise a stored list doc: titles saved before statuses existed read as planning. */
export const toSaved = (d: Record<string, unknown>): Saved => ({ ...(d as Saved), status: (d.status as Status) ?? 'planning', folders: (d.folders as string[]) ?? [] });

export const toFolder = (id: string, d: Record<string, unknown>): Folder => ({
	id,
	name: d.name as string,
	emoji: (d.emoji as string) || FOLDER_EMOJI,
	public: d.public === true
});
