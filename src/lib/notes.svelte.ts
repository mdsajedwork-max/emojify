// Notifications for the top bar bell. Added by hand in Firestore (console or a script), never by the app:
//   notifications/{id}  { to: 'all' | '<uid>', title, body?, type?, action?: { label, href }, at: timestamp, until?: timestamp }
// type picks the icon (see ICON). Unread = newer than the last time this device opened the list.
import { collection, onSnapshot, query, where, type Timestamp, type Unsubscribe } from 'firebase/firestore';
import { db } from './db';
import { session } from './firebase.svelte';

export type Note = { id: string; title: string; body: string; type: string; action: { label: string; href: string } | null; at: number };

export const ICON: Record<string, string> = { info: 'news', update: 'rocket', new: 'star', tip: 'wand', event: 'calendar', invite: 'mail' };
export const icon = (type: string) => ICON[type] ?? 'news';

export const notes = $state<{ list: Note[]; seen: number }>({ list: [], seen: 0 });
export const unread = () => notes.list.some((n) => n.at > notes.seen);

const KEY = 'emojify:notesSeen';
// ponytail: seen time per device (localStorage); move to the account doc if it should sync across devices
export function markSeen() {
	notes.seen = Date.now();
	try {
		localStorage.setItem(KEY, String(notes.seen));
	} catch {
		// storage blocked: unread again next visit
	}
}

const ms = (t: unknown) => (t as Timestamp | undefined)?.toMillis?.() ?? 0;
let stop: Unsubscribe | null = null;
const cleanup = $effect.root(() => {
	$effect(() => {
		const uid = session.user?.uid;
		stop?.();
		stop = null;
		notes.list = [];
		if (!uid) return;
		try {
			notes.seen = Number(localStorage.getItem(KEY) ?? 0);
		} catch {
			// no storage
		}
		// no orderBy: sorted here, so no composite index is needed (the list stays small)
		stop = onSnapshot(
			query(collection(db, 'notifications'), where('to', 'in', ['all', uid])),
			(s) => {
				const now = Date.now();
				notes.list = s.docs
					.map((d) => {
						const v = d.data();
						const a = v.action as { label?: unknown; href?: unknown } | undefined;
						return {
							id: d.id,
							title: String(v.title ?? ''),
							body: String(v.body ?? ''),
							type: String(v.type ?? 'info'),
							action: a && typeof a.label === 'string' && typeof a.href === 'string' ? { label: a.label, href: a.href } : null,
							at: ms(v.at),
							until: v.until ? ms(v.until) : Infinity
						};
					})
					.filter((n) => n.title && n.until > now)
					.sort((a, b) => b.at - a.at)
					.map(({ until: _, ...n }) => n);
			},
			(e) => console.error(e)
		);
	});
});
// dev: a hot-swapped module must stop its listeners, or every edit stacks another set
import.meta.hot?.dispose(() => {
	cleanup();
	stop?.();
});
