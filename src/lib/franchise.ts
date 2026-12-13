// Device-side guide calls: Gemini runs on this device with the user's own key. The key is never sent to the app's server:
// only the Firebase ID token, the suggested titles, and the guide's text go out.
import { auth } from './firebase.svelte';
import { aiKey, hasAi } from './aikey.svelte';
import { ask, AiError } from './gemini';
import { guidePrompt, CATEGORIES, ABOUT_MAX, FEEDBACK_MAX } from './guide-prompt';
import type { Item } from './server/franchise';
import { SUMMARY_MAX } from './franchise-limits';

/** A refusal or failure from /api/franchise. `availableAt` (ms epoch) is set on cooldown refusals; `existingId` on a taken name. */
export class FranchiseError extends Error {
	constructor(
		message: string,
		public status: number,
		public availableAt?: number,
		public existingId?: string
	) {
		super(message);
	}
}

export type Found = { stored: { id: string; name: string; cover: string | null; count: number }[]; tmdb: { collectionId: number; name: string; cover: string | null }[] };
/** A title a person picked (from the title search): the starting title of a guide. */
export type StartTitle = { id: number; type: 'movie' | 'tv'; name: string; year: string };
export type Suggestion = { name: string; year?: number; type: 'movie' | 'tv' };
/** `missingNames`: the suggestions TMDB has no match for (`missing` is their count). */
/** A title as the preview returned it: signed by the server, so saving needs no lookups (guide-create-from-preview). */
export type Signed = Item & { exp: number; sig: string };
export type Preview = { found: Signed[]; start: Signed | null; missing: number; missingNames?: Suggestion[]; already: string[] };
/** A guide's claim for one refresh: its text and starting title, and the titles it has (so the AI doesn't repeat them). */
type Claimed = { name: string; about: string | null; start: { name: string; year: string; type: 'movie' | 'tv' } | null; titles: { name: string; year: string }[] };

export { ABOUT_MAX, FEEDBACK_MAX };

const SUMMARY = { type: 'OBJECT', properties: { summary: { type: 'STRING' } }, required: ['summary'] };

const SUGGESTIONS = {
	type: 'ARRAY',
	items: {
		type: 'OBJECT',
		properties: {
			name: { type: 'STRING' },
			year: { type: 'INTEGER' },
			type: { type: 'STRING', enum: ['movie', 'tv'] },
			// pushes the model through every category; the server ignores it
			category: { type: 'STRING', enum: [...CATEGORIES] }
		},
		required: ['name', 'type']
	}
};

/** The guide check's answer: the new titles plus which titles (new or kept) can be skipped. */
const CHECKED = { type: 'OBJECT', properties: { titles: SUGGESTIONS, skippable: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['titles', 'skippable'] };

/** One call to /api/franchise with the caller's Firebase ID token. Throws FranchiseError on any refusal. */
async function send<T>(method: 'GET' | 'POST', path: string, body?: object, query = ''): Promise<T> {
	const token = await auth.currentUser?.getIdToken();
	if (!token) throw new FranchiseError('Sign in first', 401);
	const r = await fetch(`/api/franchise${path}${query}`, {
		method,
		headers: { authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) },
		body: body && JSON.stringify(body)
	});
	if (r.status === 204) return undefined as T;
	const data = await r.json().catch(() => ({}));
	if (!r.ok) throw new FranchiseError(data.message ?? 'Something went wrong', r.status, data.availableAt, data.existingId);
	return data as T;
}

/** A kept title as the server's suggestion format (the server matches it again). */
export const asSuggestion = (t: { name: string; year: string; type: 'movie' | 'tv' }): Suggestion => ({ name: t.name, year: Number(t.year) || undefined, type: t.type });

/** Guides matching the text: saved ones first, then TMDB collections not saved yet. */
export const search = (q: string) => send<Found>('GET', '/search', undefined, `?q=${encodeURIComponent(q)}`);

/** Guides that already contain a title, for the duplicate check. */
export const containing = (p: StartTitle) => send<{ id: string; name: string; cover: string | null }[]>('GET', '/containing', undefined, `?type=${p.type}&id=${p.id}`);

/** The shared guide for a TMDB collection; created on first use. */
export const fromCollection = (collectionId: number) => send<{ id: string }>('POST', '', { collectionId });

/** Gemini (on this device, with the user's key): titles that belong to a guide. One request with Google Search; if
 *  that is refused (model, search tool, quota) or its answer isn't a title list, the same request once without search.
 *  A bad key or no connection isn't retried. `feedback` = a recheck: what the user says the last answer missed. */
export async function suggest(input: {
	name: string;
	about?: string;
	start?: { name: string; year: string; type: 'movie' | 'tv' } | null;
	known?: string[];
	feedback?: string;
}): Promise<Suggestion[]> {
	return (await suggestChecked(input, false)).titles;
}
/** `suggest`, and with `skip` (the guide check) also the "Title (year)"s the AI says can be skipped: same request. */
async function suggestChecked(input: Parameters<typeof suggest>[0], skip: boolean): Promise<{ titles: Suggestion[]; skippable: string[] }> {
	const key = aiKey.key;
	if (!key) throw new FranchiseError('Add an AI key first', 0);
	const prompt = guidePrompt({ ...input, skippable: skip });
	const once = async (search: boolean) => {
		const r = await ask<unknown>(key, aiKey.model, prompt, skip ? CHECKED : SUGGESTIONS, { temperature: 0.2, search, timeoutMs: 120_000 });
		const raw = skip ? (r as { titles?: unknown })?.titles : r;
		const list = Array.isArray(raw) ? raw.filter((x): x is Suggestion => typeof x?.name === 'string' && !!x.name.trim()) : [];
		const sk = skip ? (r as { skippable?: unknown })?.skippable : [];
		const skippable = Array.isArray(sk) ? sk.filter((x): x is string => typeof x === 'string' && !!x.trim()).slice(0, 200) : [];
		// an empty answer with search gets a second try; without search it can be real (nothing new on a refresh)
		if (search && !list.length && !skippable.length) throw new AiError('failed');
		return { titles: list, skippable };
	};
	try {
		return await once(true);
	} catch (e) {
		if (e instanceof AiError && (e.kind === 'rejected' || e.kind === 'offline')) throw e;
		return once(false);
	}
}

/** Matches Gemini's suggestions on the server and writes nothing. `guideId` also reports which matches it already has. */
export const preview = (suggestions: Suggestion[], guideId?: string, start?: StartTitle | null) =>
	send<Preview>('POST', '/preview', { suggestions, guideId, start: start ? { type: start.type, id: start.id } : null });

/** Gemini writes the guide's description from its titles (on this device). The person's own words are only a hint, never shown. */
export async function describe(name: string, titles: string[]): Promise<string> {
	if (!hasAi()) throw new FranchiseError('Add an AI key first', 0);
	const prompt = `Write a short description of the guide "${name}" for someone choosing what to watch. It contains these titles: ${titles.slice(0, 80).join('; ')}. At most two plain sentences saying what it covers. No lists, no spoilers.`;
	const { summary } = await ask<{ summary: string }>(aiKey.key, aiKey.model, prompt, SUMMARY);
	return summary.trim().slice(0, SUMMARY_MAX);
}

/** Creates a guide from the preview's signed titles: the starting title and the ones still ticked. Writes only. */
export const create = (input: { name: string; about: string; start: Signed; kept: Signed[]; summary: string | null }) =>
	send<{ id: string; added: number }>('POST', '/build', { name: input.name, about: input.about, summary: input.summary, start: input.start, items: input.kept });

/** Adds the preview's ticked signed titles to an existing guide, saving the hint and the description. Writes only. */
export const addTo = (id: string, input: { about: string; kept: Signed[]; summary: string | null }) =>
	send<{ added: number }>('POST', `/${id}/add`, { about: input.about, summary: input.summary, items: input.kept });

/** Adds one title to a guide by hand, or removes one by its `type-id` key. */
export const editGuide = (id: string, op: { add: { type: 'movie' | 'tv'; id: number } } | { remove: string }) =>
	send<{ count: number }>('POST', `/${id}/edit`, op);

/** Checks one guide for new titles. Claims it, asks Gemini with the guide's saved description, merges the answer. Releases the claim if Gemini fails. */
export async function refresh(id: string, manual: boolean): Promise<{ added: number }> {
	const claimed = await send<Claimed>('POST', `/${id}/claim`, { manual });
	let checked: { titles: Suggestion[]; skippable: string[] };
	try {
		checked = await suggestChecked({
			name: claimed.name,
			about: claimed.about ?? '',
			start: claimed.start,
			known: claimed.titles.map((t) => `${t.name} (${t.year})`)
		}, true);
	} catch (e) {
		await send('POST', `/${id}/release`).catch(() => {});
		throw e;
	}
	return send<{ added: number }>('POST', `/${id}/refresh`, { suggestions: checked.titles, skippable: checked.skippable });
}
