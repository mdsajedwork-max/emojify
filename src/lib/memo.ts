// A small promise cache with a time limit, for reads that may be a little stale (someone else's profile, a guide
// search). Same key within `ttl` = the same answer, without asking Firestore again; identical requests in flight share
// one call; failures are not kept. Works in the browser (per tab) and on the server (per instance).
const store = new Map<string, { at: number; ttl: number; p: Promise<unknown> }>();
const MAX = 300;

export function memo<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
	const hit = store.get(key);
	if (hit && Date.now() - hit.at < hit.ttl) return hit.p as Promise<T>;
	const p = fn();
	store.delete(key);
	store.set(key, { at: Date.now(), ttl, p });
	if (store.size > MAX) store.delete(store.keys().next().value!);
	p.catch(() => store.get(key)?.p === p && store.delete(key));
	return p;
}

/** Drops every cached answer whose key starts with `prefix` (after a write that changes them). */
export function forget(prefix: string) {
	for (const k of [...store.keys()]) if (k.startsWith(prefix)) store.delete(k);
}

export const MIN = 60_000;
