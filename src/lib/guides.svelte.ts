// Guides (shared franchises, franchises/{id}), live from Firestore. Read-only here: the server writes them (see franchise.ts).
// Progress is per viewer: a title counts as watched when it is watched on my own list.
import { collection, doc, limit, onSnapshot, orderBy, query, type DocumentData, type Unsubscribe } from 'firebase/firestore';
import { db } from './db';
import { entryOf } from './list.svelte';
import type { Item } from './server/franchise';

export type Guide = {
	id: string;
	name: string;
	cover: string | null;
	count: number;
	items: Item[];
	source: 'tmdb' | 'ai';
	about: string | null; // what the person typed to help the AI: a hint for refreshes, never shown
	summary: string | null; // the description Gemini wrote for the guide: shown on its page
	checkedAt: number | null; // ms since epoch; null = never checked
	updatedAt: number;
	skip: string[]; // `type-id` keys the AI check called skippable
};

const ms = (t: unknown) => (t && typeof (t as { toMillis?: unknown }).toMillis === 'function' ? (t as { toMillis(): number }).toMillis() : null);

function toGuide(id: string, d: DocumentData): Guide {
	return {
		id,
		name: d.name,
		cover: d.cover ?? null,
		count: d.count ?? 0,
		items: d.items ?? [],
		skip: Array.isArray(d.skip) ? d.skip : [],
		source: d.source,
		about: d.about ?? null,
		summary: d.summary ?? null,
		checkedAt: ms(d.checkedAt),
		updatedAt: ms(d.updatedAt) ?? 0
	};
}

/** The guide's cover: its own, else the first title's poster (AI guides have none). */
export const coverOf = (g: Guide): string | null => g.cover ?? g.items.find((t) => t.poster)?.poster ?? null;

/** Titles of a guide I have watched, and how many it has. Reads my list, so it updates as I watch. */
export function progressOf(g: Guide): { watched: number; total: number } {
	const watched = g.items.filter((t) => entryOf(t)?.status === 'watched').length;
	return { watched, total: g.items.length };
}

/** The first `size` guides A to Z by name, live. `failed` runs if the listener errors. */
export function watchGuides(next: (guides: Guide[]) => void, failed: () => void, size: number): Unsubscribe {
	return onSnapshot(
		query(collection(db, 'franchises'), orderBy('name'), limit(size)),
		// Firestore orders by character code ("Z" before "a"): sort again ignoring case and accents
		(snap) => next(snap.docs.map((d) => toGuide(d.id, d.data())).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))),
		(e) => (console.error(e), failed())
	);
}

/** One guide, live. `next(null)` when it doesn't exist. */
export function watchGuide(id: string, next: (guide: Guide | null) => void, failed: () => void): Unsubscribe {
	return onSnapshot(
		doc(db, 'franchises', id),
		(snap) => next(snap.exists() ? toGuide(snap.id, snap.data()) : null),
		(e) => (console.error(e), failed())
	);
}
