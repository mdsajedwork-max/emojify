// Shared guides (franchises/{id}), read and written only on the server (add-franchise-guide, add-guide-ai-builder).
// Every change is a transaction, so the claim and cooldown checks can't race. Expected refusals are returned as values
// (Refusal), so the endpoint can answer with the right status, and the time or the existing guide it points to.
import { error, json } from '@sveltejs/kit';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb } from './admin';
import { collection, movieInfo, searchCollections, searchTitles, titleById, type Collection, type Part } from './tmdb';
import { CAP_REVIEWED, key, keysOf, match, matchAll, merge, pickCover, type Item } from './franchise';
import { norm } from '../taste.ts';
import { sign, verify, secretFrom } from './preview-sig';
import { memo, forget, MIN } from '../memo';
import { FIREBASE_SERVICE_ACCOUNT } from '$app/env/private';
import { CLAIM_MS, MANUAL_MS, AUTO_MS, SUMMARY_MAX } from '../franchise-limits.ts';

export const ABOUT_MAX = 500;

export type Doc = {
	name: string;
	nameKey: string;
	words: string[];
	cover: string | null;
	collectionIds: number[];
	source: 'tmdb' | 'ai';
	items: Item[];
	keys: string[];
	count: number;
	about: string | null; // what the guide should include: a hint for every later refresh, never shown
	aboutBy: string | null;
	summary: string | null; // the description Gemini wrote from the guide's titles: shown on its page
	startedFrom: string | null; // the starting title's key, e.g. "movie-1891"
	checkedAt: Timestamp | null;
	claim: { uid: string; at: Timestamp } | null;
	skip?: string[]; // keys the last AI check called skippable (not needed for the main story)
	removed?: string[]; // keys a person removed by hand: a refresh doesn't add them back (adding one by hand clears it)
};
export type Refusal = { status: number; message: string; availableAt?: number; existingId?: string };
export type Start = { name: string; year: string; type: 'movie' | 'tv' };
export type Claimed = { name: string; about: string | null; start: Start | null; titles: { name: string; year: string; type: 'movie' | 'tv' }[] };

const db = () => adminDb();
export const docRef = (id: string) => db().collection('franchises').doc(id);
const stamp = () => FieldValue.serverTimestamp();

/** Name words and every prefix of each, so typing "sta" finds "Star Wars" with an array-contains query. */
export function prefixes(name: string): string[] {
	const out = new Set<string>();
	for (const w of norm(name).split(' ').filter(Boolean)) for (let i = 1; i <= Math.min(w.length, 30); i++) out.add(w.slice(0, i));
	return [...out];
}

/** f over xs, 6 at a time (TMDB's rate limit). */
async function inBatches<T, R>(xs: T[], f: (x: T) => Promise<R>): Promise<R[]> {
	const out: R[] = [];
	for (let i = 0; i < xs.length; i += 6) out.push(...(await Promise.all(xs.slice(i, i + 6).map(f))));
	return out;
}

type Info = Map<string, { revenue: number; votes: number; collectionId: number | null }>;
/** Box office, votes and collection of every movie that has no revenue stored yet. Cached by tmdb(). */
async function infoOf(items: Item[]): Promise<Info> {
	const need = [...new Map(items.filter((t) => t.type === 'movie' && t.revenue === undefined).map((t) => [t.id, t])).values()];
	const got = await inBatches(need, (t) => movieInfo(t.id).catch(() => null));
	return new Map(need.flatMap((t, i) => { const g = got[i]; return g ? [[key(t), g] as const] : []; }));
}
/** Items with the box office and votes from `info` filled in. */
const withInfo = (items: Item[], info: Info): Item[] =>
	items.map((t) => {
		const i = info.get(key(t));
		return i ? { ...t, revenue: i.revenue, votes: i.votes } : t;
	});
/** The cover fields for a guide's items: its top box-office (else most-voted) title's backdrop. Empty when none has one. */
const coverOf = (items: Item[]) => {
	const top = pickCover(items);
	return top ? { cover: top.backdrop, coverFrom: key(top) } : {};
};

/** Matched titles plus the other movies of every TMDB collection they belong to (except collections in `skipCollections`
 *  and titles in `have`), marked as TMDB. No AI involved. */
async function expand(found: Item[], have: Set<string> = new Set(), skipCollections: number[] = []): Promise<Item[]> {
	const info = await infoOf(found);
	const ids = [...new Set([...info.values()].map((i) => i.collectionId))].filter((c): c is number => !!c && !skipCollections.includes(c));
	const cs = await inBatches(ids, (c) => collection(c).catch(() => null));
	const seen = new Set([...have, ...keysOf(found)]);
	const extra: Item[] = [];
	for (const p of cs.flatMap((c) => c?.parts ?? [])) {
		if (seen.has(key(p))) continue;
		seen.add(key(p));
		extra.push({ ...p, from: 'tmdb' });
	}
	return [...withInfo(found, info), ...extra];
}

/** Refused unless `uid` holds a live claim. */
function holds(d: Doc, uid: string): Refusal | null {
	if (!d.claim || d.claim.uid !== uid || Date.now() - d.claim.at.toMillis() >= CLAIM_MS)
		return { status: 409, message: 'Your check expired. Start it again.' };
	return null;
}

/** The starting title's name and year, from the guide's own items (null when it has none). */
const startOf = (d: Doc): Start | null => {
	const s = d.items.find((t) => `${t.type}-${t.id}` === d.startedFrom);
	return s ? { name: s.name, year: s.year, type: s.type } : null;
};

/** The shared guide for a TMDB collection, created from its movies on first use. Returns its id. */
export async function seedCollection(collectionId: number): Promise<string> {
	forget('fr-'); // new or changed guides show in search at once (on this instance)
	const id = `c${collectionId}`;
	const r = docRef(id);
	if ((await r.get()).exists) return id;
	const c: Collection | null = await collection(collectionId);
	if (!c) error(404, 'No such collection');
	const parts: Item[] = c.parts.map((p) => ({ ...p, from: 'tmdb' as const }));
	const items = withInfo(merge([], parts, '', Infinity).items, await infoOf(parts));
	await db().runTransaction(async (tx) => {
		if ((await tx.get(r)).exists) return; // created by another request meanwhile
		tx.set(r, {
			name: c.name,
			nameKey: norm(c.name),
			words: prefixes(c.name),
			cover: c.backdrop,
			...coverOf(items),
			collectionIds: [c.id],
			source: 'tmdb',
			items,
			keys: keysOf(items),
			count: items.length,
			about: null,
			aboutBy: null,
			aboutAt: null,
			startedFrom: null,
			createdAt: stamp(),
			updatedAt: stamp(),
			checkedAt: null,
			claim: null
		});
	});
	return id;
}

/** Stored guides matching the query (every word a prefix of a name word), then TMDB collections not stored yet. */
export async function search(q: string) {
	const words = norm(q).split(' ').filter(Boolean);
	// every guide whose name has a word starting with the first typed word: cached a minute per word, so typing on
	// ("mar", "marv", "marve") and other people's same searches don't read the same guides again
	const byWord = (w: string) =>
		memo(`fr-word:${w}`, MIN, async () =>
			(await db().collection('franchises').where('words', 'array-contains', w).select('name', 'nameKey', 'cover', 'count').limit(50).get()).docs.map(
				(d) => ({ id: d.id, ...(d.data() as Pick<Doc, 'name' | 'nameKey' | 'cover' | 'count'>) })
			)
		);
	const stored = words.length
		? (await byWord(words[0].slice(0, 30)))
				.filter((f) => words.every((w) => f.nameKey.split(' ').some((x) => x.startsWith(w))))
				.slice(0, 10)
				.map((f) => ({ id: f.id, name: f.name, cover: f.cover, count: f.count }))
		: [];
	const haveIds = new Set(stored.map((f) => f.id));
	const fromTmdb = q.trim()
		? await searchCollections(q.trim())
				.catch(() => [])
				.then((cs) => cs.filter((c) => !haveIds.has(`c${c.id}`)).slice(0, 10).map((c) => ({ collectionId: c.id, name: c.name, cover: c.backdrop })))
		: [];
	return { stored, tmdb: fromTmdb };
}

/** Guides that already contain a title (by its `type-id` key), for the duplicate check when creating one. */
export async function containing(type: 'movie' | 'tv', id: number) {
	return memo(`fr-has:${type}-${id}`, MIN, async () => {
		const docs = await db().collection('franchises').where('keys', 'array-contains', `${type}-${id}`).select('name', 'cover').limit(20).get();
		return docs.docs.map((d) => ({ id: d.id, name: d.get('name') as string, cover: (d.get('cover') as string | null) ?? null }));
	});
}

/** Takes the guide for one refresh. Refused while another claim is live or the cooldown runs. */
export async function claim(id: string, uid: string, manual: boolean): Promise<Claimed | Refusal> {
	forget('fr-');
	const r = docRef(id);
	return db().runTransaction(async (tx): Promise<Claimed | Refusal> => {
		const snap = await tx.get(r);
		if (!snap.exists) return { status: 404, message: 'Guide not found' };
		const d = snap.data() as Doc;
		const now = Date.now();
		if (d.claim && now - d.claim.at.toMillis() < CLAIM_MS)
			return { status: 409, message: 'A check of this guide is already running. Try again in a few minutes.' };
		const last = d.checkedAt?.toMillis() ?? 0;
		if (manual && last && now - last < MANUAL_MS) return { status: 409, message: 'Checked in the last 24 hours.', availableAt: last + MANUAL_MS };
		if (!manual && last && now - last < AUTO_MS) return { status: 409, message: 'Checked recently.', availableAt: last + AUTO_MS };
		tx.update(r, { claim: { uid, at: Timestamp.now() } });
		return {
			name: d.name,
			about: d.about ?? null,
			start: startOf(d),
			titles: d.items.map(({ name, year, type }) => ({ name, year, type }))
		};
	});
}

/** Frees the claim if `uid` holds it. Safe to call when it doesn't. */
export async function release(id: string, uid: string): Promise<void> {
	forget('fr-');
	const r = docRef(id);
	await db().runTransaction(async (tx) => {
		const snap = await tx.get(r);
		if (snap.exists && (snap.data() as Doc).claim?.uid === uid) tx.update(r, { claim: null });
	});
}

/** Completes a refresh: the AI's suggestions are matched on TMDB, collection movies re-read, and merged in. On any
 *  failure the guide is left as it was and the claim is released. */
/** Keys of the items named in the AI's "Title (year)" list: by name (case, punctuation ignored) and year when given. */
export function skipKeys(items: Item[], raw: unknown): string[] {
	if (!Array.isArray(raw)) return [];
	const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
	const want = raw.slice(0, 200).flatMap((x) => {
		if (typeof x !== 'string') return [];
		const m = x.trim().match(/^(.*?)\s*\((\d{4})\)\s*$/);
		return [{ name: norm(m ? m[1] : x), year: m ? m[2] : '' }];
	});
	return items.filter((t) => want.some((w) => w.name === norm(t.name) && (!w.year || t.year === w.year))).map(key);
}

export async function refresh(id: string, uid: string, raw: unknown, skippable?: unknown): Promise<{ added: number } | Refusal> {
	forget('fr-');
	const r = docRef(id);
	const snap = await r.get();
	if (!snap.exists) return { status: 404, message: 'Guide not found' };
	const before = snap.data() as Doc;
	const early = holds(before, uid);
	if (early) return early;
	try {
		const [matched, reread] = await Promise.all([
			match(raw, searchTitles).then((m) => expand(m, new Set(before.keys ?? []), before.collectionIds)),
			Promise.all(before.collectionIds.map((c) => collection(c))).then((cs) =>
				cs.flatMap((c) => (c?.parts ?? []).map((p) => ({ ...p, from: 'tmdb' as const })))
			)
		]);
		const info = await infoOf([...before.items, ...reread, ...matched]);
		return await db().runTransaction(async (tx): Promise<{ added: number } | Refusal> => {
			const cur = (await tx.get(r)).data() as Doc;
			const late = holds(cur, uid);
			if (late) return late;
			const gone = new Set(cur.removed ?? []);
			const m = merge(cur.items, [...reread, ...matched].filter((t) => !gone.has(key(t))), uid);
			const items = withInfo(m.items, info);
			tx.update(r, {
				items,
				keys: keysOf(items),
				count: items.length,
				...coverOf(items),
				// only replaced when this check answered it (older clients send none)
				...(Array.isArray(skippable) && { skip: skipKeys(items, skippable) }),
				updatedAt: stamp(),
				checkedAt: Timestamp.now(),
				claim: null
			});
			return { added: m.added };
		});
	} catch (e) {
		await release(id, uid).catch(() => {});
		throw e;
	}
}

/** Previews suggestions for a guide without saving anything: the matches plus the rest of their TMDB collections, the
 *  suggestions not found on TMDB (`missingNames`; `missing` is their count, for older clients), and which matches the
 *  guide (`guideId`, if given) already has. Collection movies the guide already has aren't added. */
const secret = () => secretFrom(FIREBASE_SERVICE_ACCOUNT ?? '');
const EXPIRED: Refusal = { status: 400, message: 'This preview expired, ask again' };

/** Matches suggestions on TMDB (and the starting title, by id), adds box office and votes, and signs every title, so
 *  saving needs no lookups (guide-create-from-preview). Writes nothing. */
export async function preview(raw: unknown, guideId?: string, startRef?: { type: 'movie' | 'tv'; id: number } | null) {
	let have = new Set<string>();
	if (guideId) {
		const snap = await docRef(guideId).get();
		if (!snap.exists) return { status: 404, message: 'Guide not found' } as Refusal;
		have = new Set((snap.data() as Doc).keys ?? []);
	}
	const part = startRef ? await titleById(startRef.type, startRef.id) : null;
	if (startRef && !part) return { status: 400, message: "That starting title doesn't exist on TMDB" } as Refusal;
	const { found: matched, missing } = await matchAll(raw, searchTitles);
	const expanded = await expand(matched, have);
	const start: Item | null = part ? { ...part, from: 'user' } : null;
	const all = start ? [start, ...expanded.filter((t) => key(t) !== key(start))] : expanded;
	const info = await infoOf(all);
	const signed = sign(secret(), withInfo(all, info));
	const found = start ? signed.slice(1) : signed;
	return {
		found,
		start: start ? signed[0] : null,
		missing: missing.length,
		missingNames: missing,
		already: keysOf(found).filter((k) => have.has(k))
	};
}

/** Creates a guide from a name, a starting title (checked on TMDB by id) and a description. It never merges into an
 *  existing guide: a taken name is refused with the existing guide's id. */
export async function build(
	input: { name: string; about: string; summary: string | null; start: unknown; items: unknown },
	uid: string
): Promise<{ id: string; added: number } | Refusal> {
	forget('fr-');
	const key = norm(input.name);
	if (!key) return { status: 400, message: 'Give the guide a name' };
	const about = input.about.trim().slice(0, ABOUT_MAX);
	if (!about) return { status: 400, message: 'Describe what the guide should include' };
	if (!input.start) return { status: 400, message: 'Pick a starting title' };
	// only titles exactly as a preview returned them: nothing is looked up again here
	const checked = verify<Item>(secret(), [input.start, ...(Array.isArray(input.items) ? input.items : [])]);
	if (!checked || checked[0].from !== 'user') return EXPIRED;
	const [part, ...picked] = checked;

	const taken = await db().collection('franchises').where('nameKey', '==', key).limit(1).get();
	if (!taken.empty) return { status: 409, message: 'A guide with this name already exists', existingId: taken.docs[0].id };

	const id = `a-${key.replace(/ /g, '-')}`;
	// the person ticked each title in the preview (collection movies included), so no expansion here: unticked stay out
	const items = merge([], [part, ...picked], uid, CAP_REVIEWED);
	const r = docRef(id);
	return db().runTransaction(async (tx): Promise<{ id: string; added: number } | Refusal> => {
		if ((await tx.get(r)).exists) return { status: 409, message: 'A guide with this name already exists', existingId: id };
		tx.set(r, {
			name: input.name.trim(),
			nameKey: key,
			words: prefixes(input.name),
			cover: part.backdrop,
			...coverOf(items.items),
			collectionIds: [],
			source: 'ai',
			items: items.items,
			keys: keysOf(items.items),
			count: items.items.length,
			about,
			aboutBy: uid,
			aboutAt: stamp(),
			summary: cleanSummary(input.summary),
				startedFrom: `${part.type}-${part.id}`,
			createdAt: stamp(),
			updatedAt: stamp(),
			checkedAt: Timestamp.now(),
			claim: null
		});
		return { id, added: items.added };
	});
}

/** Adds suggestions to an existing guide, keeping every title it has. Refused while a refresh of it is running. Does
 *  not touch the monthly check. The description is replaced only when it changed. */
/** The AI description as stored: trimmed and capped, or null when none was sent. */
const cleanSummary = (s: string | null | undefined): string | null => (typeof s === 'string' && s.trim() ? s.trim().slice(0, SUMMARY_MAX) : null);

export async function add(id: string, uid: string, input: { about: string; summary: string | null; items: unknown }): Promise<{ added: number } | Refusal> {
	forget('fr-');
	const about = input.about.trim().slice(0, ABOUT_MAX);
	if (!about) return { status: 400, message: 'Describe what to add' };
	const matched = verify<Item>(secret(), input.items);
	if (!matched) return EXPIRED;
	const r = docRef(id);
	return db().runTransaction(async (tx): Promise<{ added: number } | Refusal> => {
		const snap = await tx.get(r);
		if (!snap.exists) return { status: 404, message: 'Guide not found' };
		const cur = snap.data() as Doc;
		if (cur.claim && Date.now() - cur.claim.at.toMillis() < CLAIM_MS)
			return { status: 409, message: 'A refresh of this guide is running. Try again in a few minutes.' };
		const m = merge(cur.items, matched, uid, CAP_REVIEWED);
		const items = m.items;
		tx.update(r, {
			items,
			keys: keysOf(items),
			count: items.length,
			...coverOf(items),
			updatedAt: stamp(),
			...(about !== cur.about && { about, aboutBy: uid, aboutAt: stamp() }),
				// the description is rewritten to cover the titles now in the guide (only when one was sent)
				...(cleanSummary(input.summary) && { summary: cleanSummary(input.summary) })
		});
		return { added: m.added };
	});
}

/** Adds one title (checked on TMDB by id) to a guide, or removes one by key. Refused while a refresh of it runs. A
 *  removed title is remembered so refreshes don't bring it back; adding it again by hand forgets that. */
export async function edit(
	id: string,
	uid: string,
	op: { add: { type: 'movie' | 'tv'; id: number } } | { remove: string }
): Promise<{ count: number } | Refusal> {
	forget('fr-');
	const part = 'add' in op ? await titleById(op.add.type, op.add.id) : null;
	if ('add' in op && !part) return { status: 400, message: "That title doesn't exist on TMDB" };
	const incoming: Item[] = part ? [{ ...part, from: 'user' }] : [];
	const r = docRef(id);
	const before = (await r.get()).data() as Doc | undefined;
	const info = await infoOf([...(before?.items ?? []), ...incoming]);
	return db().runTransaction(async (tx): Promise<{ count: number } | Refusal> => {
		const snap = await tx.get(r);
		if (!snap.exists) return { status: 404, message: 'Guide not found' };
		const cur = snap.data() as Doc;
		if (cur.claim && Date.now() - cur.claim.at.toMillis() < CLAIM_MS)
			return { status: 409, message: 'A refresh of this guide is running. Try again in a few minutes.' };
		const removed = new Set(cur.removed ?? []);
		let items: Item[];
		if ('add' in op) {
			const k = key(incoming[0]);
			if (cur.keys?.includes(k)) return { status: 409, message: 'Already in this guide' };
			const m = merge(cur.items, incoming, uid, 1);
			if (!m.added) return { status: 409, message: 'This guide is full' };
			items = m.items;
			removed.delete(k);
		} else {
			items = cur.items.filter((t) => key(t) !== op.remove);
			if (items.length === cur.items.length) return { status: 404, message: 'That title is not in this guide' };
			removed.add(op.remove);
		}
		items = withInfo(items, info);
		tx.update(r, {
			items,
			keys: keysOf(items),
			count: items.length,
			removed: [...removed],
			...coverOf(items),
			updatedAt: stamp()
		});
		return { count: items.length };
	});
}

/** A franchise id in the form the endpoints accept: c<collection id> or a-<slug>. */
export const ID = /^(c\d+|a-[a-z0-9-]+)$/;

/** JSON reply: a refusal becomes its status with the message (plus the retry time or the existing guide, if any). */
export const reply = (r: object) => {
	const x = r as Refusal;
	if (typeof x.status === 'number' && typeof x.message === 'string')
		return json(
			{ message: x.message, ...(x.availableAt && { availableAt: x.availableAt }), ...(x.existingId && { existingId: x.existingId }) },
			{ status: x.status }
		);
	return json(r);
};
