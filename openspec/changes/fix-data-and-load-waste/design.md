## Context

See proposal.md for why. Current behavior this design changes:

- `tmdb()` in `src/lib/server/tmdb.ts` calls `fetch` every time. `app.html` sets `data-sveltekit-preload-data="hover"`, so hovering any link runs its page's server load.
- `home/+page.server.ts` and `browse()` in `category.ts` `await` the trending list before starting the other rows.
- `saveProfile()` (`users/{uid}`, with a `getDoc` first) runs only after `signInWithPopup`. The popup-blocked path calls `signInWithRedirect` and nothing handles the result. Separately, the session handler in `social.svelte.ts` writes `profiles/{uid}` and `emails/{email}` on every app load.
- `toggleSaved()` batches the list write with `increment(±1)` on `profiles/{uid}.count`.
- `unfollow()` runs two independent `deleteDoc` calls. The Friends tab calls `getProfiles()` (one `getDoc` per id) for all ids on every follow-list snapshot, with no `catch` and no stale guard.
- `app.html` loads `button.js`, `input.js`, `toast.js` and `tooltip.js` globally. The app only uses `toast()` and the effects engine.

## Goals / Non-Goals

**Goals:** fewer TMDB calls and one less round trip per page; Firestore records that are always written and correct; less script on every page. The specs (`catalog-loading`, `social-data-integrity`) state the behavior.

**Non-Goals:**
- A shared/persistent cache (Redis, KV) or CDN caching of page data. The per-server-instance memory cache is the lazy first step.
- Paging or limiting lists; review items 7–17 (see proposal).
- Firestore rule changes.

## Decisions

### 1. In-memory cache inside `tmdb()`
```
tmdb(path, params, ttl = 10 min)
   key = path + sorted params
   hit and fresh?     -> return cached promise
   else               -> store fetch promise; on reject, delete the key
```
- Storing the **promise** (not the value) gives in-flight sharing for free.
- `genres()` passes a 24 h TTL. Title details keep the default 10 min.
- Size cap: drop the oldest entry beyond 500 keys (a `Map` keeps insertion order). ponytail: per-instance memory; move to a shared KV store if hit rates on the host turn out low.
- Alternative considered: `Cache-Control` on page data so the CDN caches it. It's rejected for now: `__data.json` responses for (app) routes sit behind the client-side sign-in gate, and making them publicly cacheable needs a deliberate review.

### 2. Parallel loading
Start every row promise first, then `await` trending, then recommendations:
```
before:  [trending] -> [recs][movies][tv][anime]
after:   [trending][movies][tv][anime]   (all at once)
                   -> [recs]             (needs trending's #1)
```
Same in `browse()` for category rows. No API changes.

### 3. Preload on tap for posters and hero slides
Add `data-sveltekit-preload-data="tap"` on the poster card and hero slide links. Nav links keep the body-level `hover`. The tap preload starts on pointerdown, so the details still get a head start of ~100 ms before click. The cache (Decision 1) covers repeats.

### 4. One sign-in writer, triggered by real sign-ins
- Remove `saveProfile()` from `signInWithGoogle()`. Call `getRedirectResult(auth)` once at startup; on error, expose the message to the sign-in page.
- In the session handler in `social.svelte.ts` (already runs for every sign-in method), write **one batch**: `users/{uid}` (uid, displayName, email, photoURL, `createdAt` = `user.metadata.creationTime`, `lastLoginAt` = server time) + `profiles/{uid}` + `emails/{email}`.
- Only when `user.metadata.lastSignInTime` differs from the value remembered in `localStorage` (key per uid). If storage is unavailable, write (harmless, just extra).
- No `getDoc`: Firebase Auth already knows the creation time, so the "createdAt only on first sign-in" read goes away.
- Alternative considered: dropping `users/{uid}`. It's rejected because add-sveltekit-firebase-auth's `user-profile` spec requires that record.
- Side effect: this also removes the 2 writes per app open (review item E) for the profile and email records.

### 5. Saved count = list length, written by the owner's listener
- `toggleSaved()` becomes a single doc write/delete (no batch, no `increment`).
- In the list snapshot handler (`watchlist.svelte.ts`), after the first server snapshot and every later one: if `profiles/{uid}.count` (read once, then tracked from our own writes) differs from `items.length`, `setDoc(profiles/{uid}, { count, updatedAt }, { merge: true })`.
- Skip snapshots with `metadata.fromCache` / `hasPendingWrites`, so offline or optimistic states never write a wrong count.
- Why not a transaction: correct but slower per tap, fails offline, and still can't repair legacy counts. The listener approach repairs everything and is idempotent across devices.

### 6. Atomic unfollow; grouped, cached Friends loading
- `unfollow()` uses `writeBatch` with both deletes (mirrors `follow()`).
- `getProfiles(ids)` queries `profiles` with `where(documentId(), 'in', chunk)` in chunks of 30, in parallel.
- In the Friends tab, keep a `Map<uid, Profile>` for the visit; fetch only ids not in it. Compute the id set key (sorted ids joined); ignore a response whose key isn't current. Add a `failed` state with the message from the spec.

### 7. Global scripts
`app.html` keeps only `toast.js` (defer); it sets `window.SakugaFX`. `/ds` calls `loadSakuga('button' | 'input' | 'tooltip')` like it already does for progress. `fx.ts` already copes with SakugaFX missing.

## Risks / Trade-offs

- [Memory cache is per server instance; serverless cold starts miss it] → still removes the hover and repeat-visit bursts within an instance; the KV upgrade path is noted.
- [10 min staleness of trending/rows] → acceptable for weekly trending data.
- [The count only updates while the owner has the app open] → the owner's own save triggers their listener immediately, so in practice it's updated within a second of each save.
- [`localStorage` guard can be cleared] → it just causes one extra write.
- [`in` queries return profiles in arbitrary order] → re-sort to the id order used today.
- [Tap preload is slightly later than hover] → ~100 ms head start, plus the cache, plus the skeleton showing instantly.

## Migration Plan

No data migration: the count self-repairs on each owner's next app open. Deploy order doesn't matter (no rule changes). Rollback = revert the commit; data stays valid.
