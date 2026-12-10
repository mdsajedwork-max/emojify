// My List's season sync: the new-season check, and the episode lists that go with a season change.
// Writes go through the refs the caller passes in, so watchlist.svelte.ts still decides whose list is written.
import { deleteField, getDoc, writeBatch, type DocumentReference } from 'firebase/firestore';
import { db } from './db';
import type { Title } from './server/tmdb';
import { catchUp } from './seasons';
import { today } from './stamps.ts';
import { EPISODE_MAX, airedNums, type Episode, type Saved as SavedEpisodes } from './episodes';
import type { Saved } from './list.svelte';

/** Aired episode numbers of these seasons, from TMDB. Throws if they can't be read (nothing is saved then). */
export async function airedEpisodes(id: number, seasons: number[]): Promise<Record<string, number[]>> {
	if (!seasons.length) return {};
	const r = await fetch(`/api/episodes?id=${id}&${seasons.map((n) => `season=${n}`).join('&')}`).catch(() => null);
	if (!r?.ok) throw new Error("Couldn't load the episodes. Try again.");
	const found: Record<string, Episode[]> = await r.json();
	return Object.fromEntries(Object.entries(found).map(([n, eps]) => [n, airedNums(eps).slice(0, EPISODE_MAX)]));
}

/** Episode lists for a season change: newly ticked seasons get every aired episode, unticked ones are cleared. */
export async function episodePatch(t: Pick<Title, 'id'>, before: number[], after: number[]) {
	const added = after.filter((n) => !before.includes(n));
	const patch: Record<string, number[] | ReturnType<typeof deleteField>> = await airedEpisodes(t.id, added);
	for (const n of before) if (!after.includes(n)) patch[n] = deleteField();
	return patch;
}

/** A series' saved episode lists, from its episodes doc. */
export const savedEpisodes = async (r: DocumentReference): Promise<SavedEpisodes> => ((await getDoc(r)).get('s') as SavedEpisodes) ?? {};

// The check runs at most once a day per account (this device's calendar day). Not counted as the user's change,
// so updatedAt stays. Shows TMDB marks as ended are skipped, and a show found to have ended is saved as ended.
const dayKey = (who: string) => `emojify:seasons:${who}`;
let done: string | null = null; // the account checked during this app open (a failed check is not recorded)

/**
 * `who` is whose list (the uid it is read and written under), `shows` its items, `itemRef` the item's doc.
 * Chunks of 50 ids go to /api/seasons. Accepts the older reply (a bare number of aired seasons) too.
 */
export async function checkSeasonsOf(who: string, shows: Saved[], itemRef: (t: Pick<Title, 'type' | 'id'>) => DocumentReference) {
	const day = today();
	if (done === who || localStorage.getItem(dayKey(who)) === day) return;
	const series = shows.filter((s) => s.type === 'tv' && (s.status === 'watched' || s.status === 'ongoing') && !s.ended);
	for (let i = 0; i < series.length; i += 50) {
		const chunk = series.slice(i, i + 50);
		const r = await fetch(`/api/seasons?ids=${chunk.map((s) => s.id).join(',')}`);
		if (!r.ok) throw new Error(`seasons ${r.status}`);
		const found: Record<string, number | { aired: number; ended: boolean }> = await r.json();
		const b = writeBatch(db);
		let n = 0;
		for (const s of chunk) {
			if (!(s.id in found)) continue;
			const f = found[s.id];
			const { aired, ended } = typeof f === 'number' ? { aired: f, ended: false } : f;
			const p = { ...catchUp(s, aired), ...(ended && { ended: true }) };
			if (Object.keys(p).length) (b.update(itemRef(s), p), n++);
		}
		if (n) await b.commit();
	}
	done = who;
	localStorage.setItem(dayKey(who), day);
}
