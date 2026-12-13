// One AI picks run (used by the AI page and the home hero): ask Gemini with the person's list, then find each
// pick on TMDB. Throws AiError on failure.
import { aiKey, setAiKey } from './aikey.svelte';
import { list } from './list.svelte';
import { auth } from './firebase.svelte';
import { ask, testKey, AiError, type AskOptions } from './gemini';
import { SCHEMA, answerOf, inYears, profile, prompt, resolve, NO_FILTERS, type AiFilters, type AiKind, type Mention, type Picked, type Suggestion } from './taste';
import type { Title } from './server/tmdb';
import { today } from './stamps';

// every suggestion of a run is found on TMDB in one request to our server (lists[i] answers picks[i])
export async function lookup(picks: Suggestion[]): Promise<Title[][]> {
	const token = await auth.currentUser?.getIdToken();
	if (!token) throw new Error('Sign in first');
	const r = await fetch('/api/search/resolve', {
		method: 'POST',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
		body: JSON.stringify({ picks: picks.map(({ name, type, year }) => ({ name, type, year })) })
	});
	if (!r.ok) throw new Error(`search ${r.status}`);
	return r.json();
}

export async function suggest(p: string, schema: object = SCHEMA, opts?: AskOptions): Promise<unknown> {
	try {
		return await ask<unknown>(aiKey.key, aiKey.model, p, schema, opts);
	} catch (e) {
		if (!aiKey.key || !(e instanceof AiError) || e.kind !== 'model') throw e;
		// the saved model went away: pick a current one for this key and try once more
		setAiKey(aiKey.key, await testKey(aiKey.key));
		return ask<unknown>(aiKey.key, aiKey.model, p, schema, opts);
	}
}

export async function aiPicks(mood: string, kinds: AiKind[], filters: AiFilters = NO_FILTERS, mentions: Mention[] = []): Promise<{ taste: string; picks: Picked[] }> {
	const a = answerOf(await suggest(prompt(mood, kinds, profile(list.items), filters, mentions)));
	// mentioned titles count as saved, so they never come back as picks
	const saved = new Set([...list.items, ...mentions].map((s) => `${s.type}-${s.id}`));
	// resolve() treats a failed lookup as "nothing found"; here that's an error, not an empty answer to keep for the day
	let failed: unknown = null;
	const picks = await resolve(a.picks, kinds, (ps) => lookup(ps).catch((e) => ((failed = e), Promise.reject(e))), saved);
	if (failed && !picks.length) {
		console.error(failed);
		throw Object.assign(new AiError('failed'), { message: "Couldn't look up the picks. Try again in a moment." });
	}
	return { taste: a.taste, picks: picks.filter((p) => inYears(p.title.year, filters)) };
}

// The day's answers, kept on this device: the same mood, kinds, filters and list get today's kept answer with no Gemini
// call. Only successful runs are kept, and other days' entries are dropped. The AI page uses this; the home hero keeps its own.
const CACHE = (uid: string) => `emojify:ai:${uid}:`;
type Kept = { day: string; taste: string; picks: Picked[] };
export async function aiPicksToday(uid: string | null, mood: string, kinds: AiKind[], filters: AiFilters = NO_FILTERS, mentions: Mention[] = []) {
	if (!uid) return aiPicks(mood, kinds, filters, mentions);
	const sig = list.items.map((s) => `${s.type}-${s.id}:${s.status}:${s.review?.rating ?? ''}`).sort().join('|');
	const key = CACHE(uid) + hashOf(JSON.stringify([mood.trim().toLowerCase(), [...kinds].sort(), filters, sig, mentions.map((m) => `${m.type}-${m.id}`).sort()]));
	const day = today();
	const kept = readKept(key, day);
	if (kept) return kept;
	const run = await aiPicks(mood, kinds, filters, mentions);
	if (run.picks.length) keep(uid, key, { day, taste: run.taste, picks: run.picks }); // an empty run is asked again
	return run;
}
function readKept(key: string, day: string): Kept | null {
	try {
		const v = JSON.parse(localStorage.getItem(key) ?? 'null');
		return v?.day === day && Array.isArray(v.picks) && v.picks.length ? { day, taste: String(v.taste ?? ''), picks: v.picks } : null;
	} catch {
		return null;
	}
}
function keep(uid: string, key: string, v: Kept) {
	try {
		for (let i = localStorage.length - 1; i >= 0; i--) {
			const k = localStorage.key(i) ?? '';
			if (k.startsWith(CACHE(uid)) && !readKept(k, v.day)) localStorage.removeItem(k);
		}
		localStorage.setItem(key, JSON.stringify(v));
	} catch {
		// storage full or blocked: the answer just isn't kept
	}
}
/** cyrb53: a 53-bit string hash in base 36, so long requests make short keys. */
function hashOf(s: string): string {
	let h1 = 0xdeadbeef;
	let h2 = 0x41c6ce57;
	for (let i = 0; i < s.length; i++) {
		const c = s.charCodeAt(i);
		h1 = Math.imul(h1 ^ c, 2654435761);
		h2 = Math.imul(h2 ^ c, 1597334677);
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
	return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// The last AI page result, kept per signed-in user for this browser tab: it survives moving between pages and reloads,
// and is gone when the tab closes. Only a new search replaces it, so a plain visit costs no AI call.
export type Result = { mood: string; taste: string; picks: Picked[] };
const RESULT = (uid: string) => `emojify:ai-picks:${uid}`;
export function savedResult(uid: string): Result | null {
	try {
		const v = JSON.parse(sessionStorage.getItem(RESULT(uid)) ?? 'null');
		return v && Array.isArray(v.picks) ? (v as Result) : null;
	} catch {
		return null;
	}
}
export function saveResult(uid: string, r: Result) {
	try {
		sessionStorage.setItem(RESULT(uid), JSON.stringify(r));
	} catch {
		// storage full or blocked: the result just isn't kept
	}
}

// the last mood typed on the AI page, so the home hero can lean on it
const MOOD = 'emojify:mood';
export const lastMood = () => {
	try {
		return localStorage.getItem(MOOD) ?? '';
	} catch {
		return '';
	}
};
export const saveMood = (m: string) => {
	try {
		if (m.trim()) localStorage.setItem(MOOD, m.trim());
	} catch {
		// storage blocked
	}
};
