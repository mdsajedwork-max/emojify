// "My List": the signed-in user's saved titles, live from Firestore at users/{uid}/list/{type-id}.
// Each title has one status (planning / ongoing / watched / dropped), an optional emoji review when watched,
// and any number of the user's folders (users/{uid}/folders/{id}).
// Series also track watched seasons; their status follows from them (see seasons.ts).
// Reviews live apart, at users/{uid}/reviews/{type-id}, so the owner can make them private (profiles/{uid}.reviewsPublic).
// The 4 statuses can be hidden from visitors: users/{uid}/statuses/{status} { public }.
import {
	addDoc,
	arrayRemove,
	arrayUnion,
	collection,
	deleteDoc,
	deleteField,
	doc,
	getDoc,
	getDocs,
	getDocsFromServer,
	onSnapshot,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	updateDoc,
	where,
	writeBatch,
	type Unsubscribe
} from 'firebase/firestore';
import { session } from './firebase.svelte';
import { mine } from './me.svelte';
import { db } from './db';
import type { Title } from './server/tmdb';
import { allSeasons, seasonStatus, seenText, type Status } from './seasons';
import { shown, showStatus, toggle, type Saved as SavedEpisodes } from './episodes';
import { checkSeasonsOf, episodePatch, savedEpisodes } from './season-sync';
import { statsOf, watchFields } from './watchtime';
// the pure part (state, types, helpers) lives in list.svelte.ts, so catalog pages don't load Firestore for it
import {
	entryOf,
	FOLDER_EMOJI,
	FOLDER_MAX,
	folders,
	isSaved,
	key,
	list,
	oneEmoji,
	NOTE_MAX,
	RATINGS,
	sections,
	STATUSES,
	statusInfo,
	toFolder,
	toSaved,
	type Folder,
	type Review,
	type Saved,
	type Section,
	type Sections
} from './list.svelte';
export * from './list.svelte';
// Whose list we read and write: mine, or the linked owner's (profiles/{me}.listOwner, see link.svelte.ts).
const own = () => {
	if (!following) throw new Error('Not signed in');
	return following;
};
const ref = (t: Pick<Title, 'type' | 'id'>) => doc(db, 'users', own(), 'list', key(t));
const reviewRef = (t: Pick<Title, 'type' | 'id'>) => doc(db, 'users', own(), 'reviews', key(t));
const now = () => ({ updatedAt: serverTimestamp() });
/** Time watched to save with a change (see watchtime.ts); watchedAt moves when it grows. A failed lookup clears mins,
 *  so analytics fills it in later. */
async function watchOf(t: Title, status: Status, seasons: number[] = [], one: SavedEpisodes = {}) {
	const k = key(t);
	const s = (await statsOf([k]).catch(() => ({})))[k as never];
	if (!s) return { mins: deleteField(), eps: deleteField() };
	const w = watchFields(t, status, s, seasons, one);
	return { ...w, ...(w.mins > (entryOf(t)?.mins ?? 0) && { watchedAt: serverTimestamp() }) };
}
// series: watched episodes per season, users/{owner}/episodes/{tv-id} = { s: { "<season>": [numbers] } } (see episodes.ts)
export const episodesRef = (t: Pick<Title, 'type' | 'id'>) => doc(db, 'users', own(), 'episodes', key(t));
/** Seasons counted as watched: the saved ones (watched before season tracking = all aired). */
const tickedOf = (e: Saved | undefined, total: number) => e?.seasons ?? (e?.status === 'watched' ? allSeasons(total) : []);
/** What of this series is watched so far, as seenText. */
export const seenNow = async (t: Title, total: number) => seenText(tickedOf(entryOf(t), total), await savedEpisodes(episodesRef(t)));

/** Only the review fields (stored docs also carry updatedAt). */
const toReview = (d: Record<string, unknown>): Review => ({
	rating: d.rating as number,
	...(d.note ? { note: d.note as string } : {}),
	...(typeof d.seasons === 'number' ? { seasons: d.seasons } : {})
});
/** The title fields a new list doc starts with, plus its genres when the caller has them (a title page does). */
const fresh = (t: Title) => {
	const { id, type, kind, name, year, rating, backdrop, poster } = t;
	const genres = (t as { genres?: unknown }).genres;
	return { id, type, kind, name, year, rating, backdrop, poster, folders: [], addedAt: serverTimestamp(), ...(Array.isArray(genres) && { genres }) };
};

// Follow the signed-in user's list and folders; restart when the user changes.
let stops: Unsubscribe[] = [];
let following: string | null | undefined = null; // undefined: waiting for my profile
// The list docs and the reviews arrive from two listeners; list.items is both merged.
let docs: Saved[] = [];
let reviews = new Map<string, Review>();
const merge = () => (list.items = docs.map((s) => ({ ...s, review: reviews.get(key(s)) ?? s.review })));

/** The whole list, fresh from the server (not the local cache, which can be partial), for the download. */
export async function exportList() {
	const o = own();
	const [l, r, f] = await Promise.all([
		getDocsFromServer(query(collection(db, 'users', o, 'list'), orderBy('addedAt', 'desc'))),
		getDocsFromServer(collection(db, 'users', o, 'reviews')),
		getDocsFromServer(query(collection(db, 'users', o, 'folders'), orderBy('createdAt')))
	]);
	const rev = new Map(r.docs.map((d) => [d.id, toReview(d.data())]));
	const items = l.docs.map((d) => toSaved(d.data())).map((s) => ({ ...s, review: rev.get(key(s)) ?? s.review }));
	return { items, folders: f.docs.map((d) => toFolder(d.id, d.data())) };
}

// Reviews used to be stored on the list doc, where they were always public. Move them to the reviews collection,
// where the privacy choice applies. Runs on the owner's next app open. ponytail: 250 per snapshot (a batch holds 500 writes).
const moving = new Set<string>();
function moveOldReviews(uid: string) {
	const old = docs.filter((s) => s.review && !moving.has(key(s))).slice(0, 250);
	if (!old.length) return;
	const b = writeBatch(db);
	for (const s of old) {
		moving.add(key(s));
		b.set(doc(db, 'users', uid, 'reviews', key(s)), reviews.get(key(s)) ?? s.review!);
		b.update(doc(db, 'users', uid, 'list', key(s)), { review: deleteField() });
	}
	b.commit().catch((e) => {
		console.error(e);
		old.forEach((s) => moving.delete(key(s)));
	});
}

// Titles saved before statuses existed have no status field. Visitors read a list one status at a time (so hidden
// ones can be refused), which would miss them: give them "planning" for real. ponytail: 450 per snapshot.
let filling = false;
function fillStatus(uid: string, ids: string[]) {
	if (!ids.length || filling) return;
	filling = true;
	const b = writeBatch(db);
	ids.slice(0, 450).forEach((id) => b.update(doc(db, 'users', uid, 'list', id), { status: 'planning' }));
	b.commit()
		.catch((e) => console.error(e))
		.finally(() => (filling = false));
}

// The public saved-count as we last read or wrote it; a chain, so syncs run one at a time.
let known: Promise<unknown> | null = null;

/** Set profiles/{uid}.count to the real list length (also repairs drifted or missing counts). */
function syncCount(uid: string, count: number) {
	const target = following;
	const profile = doc(db, 'profiles', uid);
	known = (known ?? getDoc(profile).then((d) => d.get('count')))
		.then(async (c) => {
			if (c === count || following !== target) return c;
			await setDoc(profile, { count, updatedAt: serverTimestamp() }, { merge: true });
			return count;
		})
		.catch((e) => {
			console.error(e);
			return undefined; // unknown: the next snapshot retries
		});
}
const cleanup = $effect.root(() => {
	$effect(() => {
		const uid = session.user?.uid ?? null;
		const p = mine.profile;
		// a linked account shares its owner's list; wait for my profile to know which
		const target = !uid ? null : p?.uid === uid ? (p.listOwner ?? uid) : undefined;
		if (target === following) return;
		stops.forEach((s) => s());
		stops = [];
		following = target;
		known = null;
		docs = [];
		reviews = new Map();
		moving.clear();
		Object.assign(list, { items: [], ready: false, failed: false });
		Object.assign(folders, { items: [], ready: false });
		sections.custom = {};
		filling = false;
		if (!uid || !target) return;
		stops.push(
			onSnapshot(
				query(collection(db, 'users', target, 'list'), orderBy('addedAt', 'desc')),
				// metadata changes too, so we hear when a pending save reaches the server
				{ includeMetadataChanges: true },
				(snap) => {
					docs = snap.docs.map((d) => toSaved(d.data()));
					merge();
					list.ready = true;
					// only trust confirmed server state, never cached or optimistic lists
					if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
						syncCount(uid, snap.size); // my own profile shows the shared list's size
						moveOldReviews(target);
						fillStatus(target, snap.docs.filter((d) => d.get('status') === undefined).map((d) => d.id));
					}
				},
				(e) => (console.error(e), Object.assign(list, { failed: true, ready: true }))
			),
			onSnapshot(
				collection(db, 'users', target, 'reviews'),
				(snap) => {
					reviews = new Map(snap.docs.map((d) => [d.id, toReview(d.data())]));
					merge();
				},
				(e) => console.error(e)
			),
			onSnapshot(
				query(collection(db, 'users', target, 'folders'), orderBy('createdAt')),
				(snap) =>
					Object.assign(folders, {
						items: snap.docs.map((d) => toFolder(d.id, d.data())),
						ready: true
					}),
				(e) => (console.error(e), (folders.ready = true))
			),
			onSnapshot(
				collection(db, 'users', target, 'statuses'),
				(snap) => (sections.custom = Object.fromEntries(snap.docs.map((d) => [d.id, d.data() as Section]))),
				(e) => console.error(e)
			)
		);
	});
});
// dev: a hot-swapped module must stop its listeners, or every edit stacks another set
import.meta.hot?.dispose(() => {
	cleanup();
	stops.forEach((s) => s());
});

/**
 * Save the title with this status (adds it if new). Watched and Dropped keep or take a review; other statuses clear it.
 * Series pass `total` (aired seasons): Watched ticks every season, Planning clears them, Dropped keeps them.
 * Ongoing can't be chosen; it follows from the seasons (setSeasons).
 */
export async function setStatus(t: Title, status: Status, review?: Review, total?: number) {
	if (status === 'ongoing') throw new Error('Tick the seasons you watched instead');
	if (review) checkReview(review);
	const series = t.type === 'tv' && total ? total : 0;
	// a series review covers the seasons watched: all of them, or (dropped) the ones finished so far
	if (review && series) review = { ...review, seasons: status === 'dropped' ? tickedOf(entryOf(t), series).filter((n) => n > 0).length : series };
	const seen = series && status === 'dropped' ? await seenNow(t, series) : null;
	const seasons = !series ? {} : status === 'watched' ? { seasons: allSeasons(series), totalSeasons: series } : status === 'planning' ? { seasons: [] } : {};
	// a season tick covers its episodes: Watched ticks every aired episode of the newly ticked seasons, Planning clears them
	const patch = series && status === 'watched' ? await episodePatch(t, tickedOf(entryOf(t), series), allSeasons(series)) : null;
	// dropped keeps what was watched, so its time stays as it is
	const watch = status === 'dropped' ? {} : await watchOf(t, status, status === 'watched' && series ? allSeasons(series) : []);
	const b = writeBatch(db);
	if (patch && Object.keys(patch).length) b.set(episodesRef(t), { s: patch, ...now() }, { merge: true });
	if (series && status === 'planning' && isSaved(t)) b.delete(episodesRef(t));
	if (!isSaved(t)) {
		// the public saved-count follows from the list listener (syncCount)
		b.set(ref(t), { ...fresh(t), status, ...seasons, ...(seen !== null && { seen }), ...watch, ...now() });
		if (review) b.set(reviewRef(t), { ...review, ...now() });
	} else if (status !== 'watched' && status !== 'dropped') {
		// other statuses drop the review (deleteField also clears an old-style one)
		b.update(ref(t), { status, ...seasons, review: deleteField(), seen: deleteField(), ...watch, ...now() });
		b.delete(reviewRef(t));
	} else {
		// watched / dropped keep an existing review unless a new one is given
		b.update(ref(t), { status, ...seasons, ...(series && { newSeason: deleteField() }), seen: seen ?? deleteField(), ...watch, ...now() });
		if (review) b.set(reviewRef(t), { ...review, ...now() });
	}
	await b.commit();
}

/**
 * Tick a series' watched seasons (out of `total` aired); the status follows (none: planning, some: ongoing,
 * all: watched; dropped stays dropped unless `undrop`). A review is kept while some seasons are watched.
 */
export async function setSeasons(t: Title, seasons: number[], total: number, undrop = false) {
	const [saved, patch] = await Promise.all([savedEpisodes(episodesRef(t)), episodePatch(t, tickedOf(entryOf(t), total), seasons)]);
	const after = { ...saved };
	for (const [n, v] of Object.entries(patch)) Array.isArray(v) ? (after[n] = v) : delete after[n];
	return saveProgress(t, seasons, total, after, patch, undrop);
}

/**
 * One episode on or off. Its season follows (every aired episode watched = season watched; any unticked = not),
 * then the status. `saved` is the show's saved episodes as last read; `aired` is this season's aired episodes.
 * Returns true when this finished the show (offer the review).
 */
export async function setEpisode(t: Title, season: number, ep: number, on: boolean, saved: SavedEpisodes, aired: number[], total: number) {
	const e = entryOf(t);
	const before = tickedOf(e, total);
	const { eps, done } = toggle(shown(saved[season], before.includes(season), aired), ep, on, aired);
	const seasons = done ? [...new Set([...before, season])] : before.filter((n) => n !== season);
	const status = await saveProgress(t, seasons, total, { ...saved, [season]: eps }, { [season]: eps }, false, done);
	return status === 'watched' && e?.status !== 'watched';
}

/** Mark finished seasons that got new episodes as unwatched again, tagged "New episodes". */
export const reopenSeasons = (t: Title, stale: number[], saved: SavedEpisodes, total: number) =>
	saveProgress(t, tickedOf(entryOf(t), total).filter((n) => !stale.includes(n)), total, saved, {}, false, false, true);

/** Series progress in one batch: seasons, the status that follows (seasons + part-watched episodes), episode lists. */
async function saveProgress(
	t: Title,
	seasons: number[],
	total: number,
	episodes: SavedEpisodes, // the show's episode lists after this change
	patch: Record<string, unknown>, // what to write to the episodes doc
	undrop = false,
	finished = false, // a season was just finished: clear "New episodes"
	reopened = false
) {
	const e = entryOf(t);
	const status = showStatus(seasonStatus(seasons, total, undrop ? undefined : e?.status), episodes);
	const fields = {
		status,
		seasons: [...new Set(seasons)].sort((a, b) => a - b),
		totalSeasons: total,
		...(reopened && { newEpisodes: true }),
		...(status === 'dropped' && { seen: seenText(seasons, episodes) }),
		...(await watchOf(t, status, seasons, episodes)),
		...now()
	};
	const b = writeBatch(db);
	if (!e) b.set(ref(t), { ...fresh(t), ...fields });
	else
		b.update(ref(t), {
			...fields,
			...(status === 'watched' && { newSeason: deleteField() }),
			...((status === 'watched' || finished) && !reopened && { newEpisodes: deleteField() }),
			...(status === 'planning' && { review: deleteField() }),
			...(status !== 'dropped' && { seen: deleteField() })
		});
	if (e && status === 'planning') b.delete(reviewRef(t)); // nothing watched: no review
	if (Object.keys(patch).length) b.set(episodesRef(t), { s: patch, ...now() }, { merge: true });
	await b.commit();
	return status;
}

/** My List's new-season check, once per app open (see season-sync.ts). */
export const checkSeasons = async () => checkSeasonsOf(own(), list.items, ref);

function checkReview(r: Review) {
	if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > RATINGS.length) throw new Error('Pick one emoji');
	if ((r.note?.length ?? 0) > NOTE_MAX) throw new Error(`Notes can be up to ${NOTE_MAX} characters`);
	if (r.note === '') delete r.note;
}

/** A series TMDB shows as running again: it goes back into the new-season check. Not a change the user made. */
export const clearEnded = (t: Title) => updateDoc(ref(t), { ended: deleteField() });

export async function remove(t: Title) {
	const b = writeBatch(db);
	b.delete(ref(t));
	b.delete(reviewRef(t));
	if (t.type === 'tv') b.delete(episodesRef(t));
	await b.commit();
}

/**
 * List import (import.ts mergePlan): add titles 250 per batch, with a review doc for a rated Watched / Dropped title.
 * `replace`: a title already in My List without a review takes the imported status. Series get no season ticks:
 * Watched counts every aired season (the new-season check fills them in), Ongoing waits for the person's ticks.
 */
export async function importTitles(items: { title: Title; status: Status; rating?: number; replace: boolean }[]) {
	for (let i = 0; i < items.length; i += 250) {
		const b = writeBatch(db);
		for (const { title: t, status, rating, replace } of items.slice(i, i + 250)) {
			const clear = { seasons: deleteField(), totalSeasons: deleteField(), seen: deleteField(), newSeason: deleteField(), newEpisodes: deleteField(), mins: deleteField(), eps: deleteField() };
			if (replace && isSaved(t)) b.update(ref(t), { status, ...clear, ...now() });
			else b.set(ref(t), { ...fresh(t), status, ...now() });
			if (rating && (status === 'watched' || status === 'dropped')) b.set(reviewRef(t), { rating, ...now() });
		}
		await b.commit();
	}
}

/** Put the title in or out of a folder; an unsaved title is saved as planning first. */
export async function toggleFolder(t: Title, folderId: string) {
	if (!isSaved(t)) await setStatus(t, 'planning');
	const inIt = entryOf(t)?.folders.includes(folderId);
	await updateDoc(ref(t), { folders: inIt ? arrayRemove(folderId) : arrayUnion(folderId), ...now() });
	return !inIt;
}

const cleanName = (name: string) => {
	const n = name.trim();
	if (n.length < 1 || n.length > 40) throw new Error('Names are 1–40 characters');
	return n;
};

/** Show or hide a status's titles from people who visit my profile. */
export const setSection = (id: Status, pub: boolean) => setDoc(doc(db, 'users', own(), 'statuses', id), { public: pub });

/**
 * Someone else's list: one query per status, because the rules refuse the statuses its owner hid (those are left
 * out and marked not public). Newest first.
 */
export async function readVisible(uid: string) {
	const ids = STATUSES.map((s) => s.id);
	const denied = (e: unknown) => {
		if ((e as { code?: string }).code === 'permission-denied') return null;
		throw e;
	};
	const [lists, infos] = await Promise.all([
		Promise.all(ids.map((s) => getDocs(query(collection(db, 'users', uid, 'list'), where('status', '==', s))).catch(denied))),
		Promise.all(ids.map((s) => getDoc(doc(db, 'users', uid, 'statuses', s)).then((d) => d.data() as Section | undefined, () => undefined)))
	]);
	const custom: Sections = {};
	ids.forEach((s, i) => {
		const c = infos[i];
		if (c) custom[s] = c;
		if (!lists[i]) custom[s] = { ...statusInfo(s, custom), public: false };
	});
	const docs = lists
		.flatMap((l) => l?.docs ?? [])
		.sort((a, b) => (b.get('addedAt')?.toMillis() ?? 0) - (a.get('addedAt')?.toMillis() ?? 0));
	return { docs, custom };
}

export async function createFolder(name: string, emoji = FOLDER_EMOJI, pub = false) {
	if (folders.items.length >= FOLDER_MAX) throw new Error(`You can have up to ${FOLDER_MAX} folders`);
	const d = await addDoc(collection(db, 'users', own(), 'folders'), { name: cleanName(name), emoji: oneEmoji(emoji), public: pub, createdAt: serverTimestamp() });
	return d.id;
}

/** Rename, change the emoji, and show or hide it on my profile. */
export const renameFolder = (id: string, name: string, emoji: string, pub: boolean) =>
	updateDoc(doc(db, 'users', own(), 'folders', id), { name: cleanName(name), emoji: oneEmoji(emoji), public: pub });

/** Delete the folder; its titles stay in My List. ponytail: one batch, fine under 500 member titles. */
export async function deleteFolder(id: string) {
	const uid = own();
	const b = writeBatch(db);
	b.delete(doc(db, 'users', uid, 'folders', id));
	for (const s of list.items) if (s.folders.includes(id)) b.update(doc(db, 'users', uid, 'list', key(s)), { folders: arrayRemove(id) });
	await b.commit();
}

/** Analytics' one-time fill for items saved before time was tracked: writes mins/eps/genres (not updatedAt, so the
 *  list order and dates stay). ponytail: 250 per batch. */
export async function saveWatch(items: { t: Saved; fields: Record<string, unknown> }[]) {
	for (let i = 0; i < items.length; i += 250) {
		const b = writeBatch(db);
		for (const { t, fields } of items.slice(i, i + 250)) b.update(ref(t), fields);
		await b.commit();
	}
}
