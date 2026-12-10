// AI home picks on the account (ai-home-picks): users/{uid}/ai/{today, liked, memory, settings}, live. The daily
// answer is made by the first device with a Gemini key to open Home that day; "as you liked" by the device where a
// review above 5 is saved. Every device reads what's saved, so only those make Gemini calls.
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './db';
import { session } from './firebase.svelte';
import { hasAi } from './aikey.svelte';
import { list } from './list.svelte';
import { lastMood, lookup, suggest } from './aipicks';
import { profile, resolve, kindOfTitle, type Suggestion } from './taste';
import { changed, today } from './stamps';
import { HOME_SCHEMA, LIKED_SCHEMA, appendRecords, homeAnswerOf, homePrompt, likedPrompt, outcomes, resolveHome, type HomePicks, type PickRecord } from './home-ai';
import type { Title } from './server/tmdb';

export type Today = HomePicks & { day: string; taste: string };
export type Liked = { from: { key: string; name: string; rating: number; note: string }; at: number; items: Title[] };
type Memory = { notes: string; picks: PickRecord[] };

export const homeAi = $state<{ today: Today | null; liked: Liked | null; memory: Memory; likedAi: boolean; loaded: boolean; onHome: boolean }>({
	today: null,
	liked: null,
	memory: { notes: '', picks: [] },
	likedAi: true,
	loaded: false,
	onHome: false // Home is open: "as you liked" only asks then, about the newest like
});

const ref = (uid: string, d: string) => doc(db, 'users', uid, 'ai', d);
const key = (t: { type: string; id: number }) => `${t.type}-${t.id}`;
// Firestore rejects undefined: store exactly the Title fields
const slim = ({ id, type, kind, name, year, rating, backdrop, poster }: Title): Title => ({ id, type, kind, name, year, rating, backdrop: backdrop ?? null, poster: poster ?? null });
const slimAll = (p: HomePicks): HomePicks => ({ hero: p.hero.map(slim), movie: p.movie.map(slim), tv: p.tv.map(slim), anime: p.anime.map(slim) });

let started = false;
/** Starts the live docs and the "as you liked" watcher. Safe to call more than once. */
export function startHomeAi() {
	if (started) return;
	started = true;
	const cleanup = $effect.root(() => {
		$effect(() => {
			const uid = session.user?.uid;
			if (!uid) return;
			let seen = 0;
			const done = () => ++seen >= 4 && (homeAi.loaded = true);
			const subs = [
				onSnapshot(ref(uid, 'today'), (s) => ((homeAi.today = (s.data() as Today) ?? null), done()), done),
				onSnapshot(ref(uid, 'liked'), (s) => ((homeAi.liked = (s.data() as Liked) ?? null), done()), done),
				onSnapshot(ref(uid, 'memory'), (s) => ((homeAi.memory = { notes: String(s.data()?.notes ?? ''), picks: Array.isArray(s.data()?.picks) ? s.data()!.picks : [] }), done()), done),
				onSnapshot(ref(uid, 'settings'), (s) => ((homeAi.likedAi = s.data()?.likedAi !== false), done()), done)
			];
			return () => {
				subs.forEach((u) => u());
				homeAi.loaded = false;
			};
		});
		watchLiked();
	});
	// dev: a hot-swapped module must stop its listeners, or every edit stacks another set
	import.meta.hot?.dispose(() => {
		cleanup();
		started = false;
	});
}

/** Today's picks for a place, or null (missing, another day's, or too few: the TMDB row shows instead). */
export const todayPicks = (place: keyof HomePicks): Title[] | null => {
	const t = homeAi.today;
	return t?.day === today() && t[place]?.length ? t[place] : null;
};

// The last attempt, kept across reloads: a failed answer (often a busy free-tier key) is retried at most once an hour,
// not on every Home visit. ponytail: per device; two devices can each try once an hour.
const TRIED = 'emojify:home-ai-tried';
const RETRY = 60 * 60_000;
const triedAt = () => Number(globalThis.localStorage?.getItem(TRIED)) || 0;
/** Makes today's answer if none is saved, this device has a key and the list is loaded. */
export async function ensureToday() {
	const uid = session.user?.uid;
	const day = today();
	if (!uid || !hasAi() || !list.ready || !homeAi.loaded || homeAi.today?.day === day || Date.now() - triedAt() < RETRY) return;
	localStorage.setItem(TRIED, String(Date.now()));
	try {
		const now = Date.now();
		const records = outcomes(homeAi.memory.picks, list.items, now);
		const prompt = homePrompt({ notes: homeAi.memory.notes, profile: profile(list.items), records, mood: lastMood(), day });
		const answer = homeAnswerOf(await suggest(prompt, HOME_SCHEMA, { temperature: 0.8, timeoutMs: 90_000 }));
		const picks = slimAll(await resolveHome(answer, lookup, new Set(list.items.map(key))));
		if (!picks.hero.length && !picks.movie.length && !picks.tv.length && !picks.anime.length) throw new Error('no usable picks');
		const kept = (['hero', 'movie', 'tv', 'anime'] as const).reduce((r, p) => appendRecords(r, picks[p], p, now), records);
		await setDoc(ref(uid, 'today'), { day, taste: answer.taste, ...picks });
		await setDoc(ref(uid, 'memory'), { notes: answer.notes || homeAi.memory.notes, picks: kept });
	} catch (e) {
		console.error('AI home picks, using TMDB rows', e);
	}
}

/** The newest title rated above 5 (any status): what "as you liked" is about. */
export const newestLiked = () =>
	list.items.filter((s) => (s.review?.rating ?? 0) > 5).sort((a, b) => changed(b) - changed(a))[0] ?? null;

const WAIT = 2_000;
// "as you liked": asks the AI only while Home is open, about the newest review above 5 saved after this watcher started
// (and not the one already answered). Liking 20 titles elsewhere costs one call: for the last one, when you're back
// on Home (after 2 s there, so passing through doesn't ask). Off with the setting or without a key on this device.
function watchLiked() {
	const since = Date.now();
	let timer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const s = newestLiked();
		const ok = homeAi.onHome && homeAi.loaded && homeAi.likedAi && hasAi() && !!s && changed(s) > since;
		const sig = s ? { key: key(s), name: s.name, rating: s.review!.rating, note: s.review?.note ?? '' } : null;
		const f = homeAi.liked?.from;
		clearTimeout(timer);
		if (!ok || !sig || (f && f.key === sig.key && f.rating === sig.rating && f.note === sig.note)) return;
		timer = setTimeout(() => void askLiked(s!, sig), WAIT);
	});
}

async function askLiked(s: NonNullable<ReturnType<typeof newestLiked>>, from: Liked['from']) {
	const uid = session.user?.uid;
	if (!uid) return;
	try {
		const now = Date.now();
		const records = outcomes(homeAi.memory.picks, list.items, now);
		const prompt = likedPrompt({
			title: { name: s.name, year: s.year, kind: kindOfTitle(s) },
			rating: from.rating,
			note: from.note,
			notes: homeAi.memory.notes,
			profile: profile(list.items),
			records
		});
		const raw = (await suggest(prompt, LIKED_SCHEMA, { temperature: 0.8 })) as { picks?: Suggestion[] };
		const picked = await resolve(Array.isArray(raw?.picks) ? raw.picks : [], ['movie', 'tv', 'anime'], lookup, new Set(list.items.map(key)));
		const items = picked.map((p) => slim(p.title));
		if (items.length < 3) throw new Error('too few picks');
		await setDoc(ref(uid, 'liked'), { from, at: now, items });
		await setDoc(ref(uid, 'memory'), { notes: homeAi.memory.notes, picks: appendRecords(records, items, 'liked', now) });
	} catch (e) {
		console.error('AI "as you liked", using TMDB similar', e);
	}
}

/** The "AI for As you liked" setting, on the account. */
export const setLikedAi = (on: boolean) => {
	const uid = session.user?.uid;
	if (!uid) return Promise.reject(new Error('Sign in first'));
	return setDoc(ref(uid, 'settings'), { likedAi: on }, { merge: true });
};
