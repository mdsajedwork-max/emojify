## Context

See proposal.md for why. The facts that shape the approach:

- **Client Firestore:** `src/lib/db.ts` calls `getFirestore(auth.app)`, which uses the default memory cache. Every page load starts these listeners and pays one read per document:
  - **Started at module load:**
    - `watchlist.svelte.ts` (list, reviews, folders, statuses)
    - `social.svelte.ts` (following, followers, my profile)
    - `link.svelte.ts` (invites, members)
  - **Started on demand:**
    - `homeai.svelte.ts` (4 documents)
    - `notes.svelte.ts` (notifications)
- **Hot reload:** these modules start listeners inside a module-level `$effect.root`, and nothing stops them when Vite hot-swaps the module (there is no `import.meta.hot` anywhere in `src`). Each edit adds another set of live listeners.
- **Auth:** `initializeAuth` in `firebase.svelte.ts` uses IndexedDB persistence. Sign-out is `logOut()` = `signOut(auth)`, called from `AccountSheet`, which then navigates to `/`.
- **Server:**
  - `server/admin.ts` builds firebase-admin from `FIREBASE_SERVICE_ACCOUNT`.
  - `verifyUser()` checks ID tokens by calling Google's `accounts:lookup` REST endpoint, not firebase-admin/auth.
  - Env comes from `$app/env/private`, and `VITE_FIREBASE_*` comes from the client config.
- **Guides tab:** `watchGuides()` keeps a live listener on `franchises` ordered by `updatedAt desc`, `limit(100)`, opened on every visit to the tab.
- **Community:** `community()` reads `profiles` `limit(50)` and is already fetched once per mount.
- **Tooling:** `firebase.json` has rules only. There is no `firebase-tools` and no Java on the machine.

## Goals / Non-Goals

**Goals:**
- A reload or a reopened screen within about 30 minutes costs only the documents that changed.
- Development and agent tests make no production reads.
- Lists that can grow without limit (guides, people) read a small page first.

**Non-Goals:**
- Server-side caching of franchise searches. They already have limits and are not a meaningful share of reads.
- Moving off the Spark plan, or adding billing alerts.
- Seeding the emulator from production data.

## Decisions

### 1. Persistent cache: `initializeFirestore` with `persistentLocalCache` and the multi-tab manager
`db.ts` becomes `initializeFirestore(app, { localCache: browser ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : memoryLocalCache() })`. When a listener restarts within 30 minutes, the SDK resumes it from the cached resume token, so only changed documents are charged. When IndexedDB is unavailable, the SDK falls back to memory on its own.

The existing `fromCache` and `hasPendingWrites` guards in the list listener already ignore cached snapshots for `syncCount`, `fillStatus` and `moveOldReviews`, so those still run only on server-confirmed data.

*Alternative:* swap the listeners for one-shot `getDocs`. Rejected: that is always a full read, and the app depends on live updates.

### 2. Sign-out clears the cache: `terminate`, then `clearIndexedDbPersistence`, then a full reload
`logOut()` signs out, then calls `terminate(db)` and `clearIndexedDbPersistence(db)`, then does `location.assign('/')`, a full reload rather than `goto`, because a terminated instance can't be used again. The other open tabs get the auth change and reload too (the `session.user` change already moves them off `(app)` pages). If the clear fails, for example because another tab still holds the database, it is logged. Auth is gone either way, and the rules refuse the next user access to the old data. They can't see it in the UI either, because every listener is keyed to the new uid.

*Alternative:* keep the cache per uid. Rejected: on a shared device it leaves personal data at rest.

### 3. Emulators: Auth + Firestore, turned on by `VITE_FIREBASE_EMULATOR=1` and only in dev
- **Client:** when `import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATOR`, call `connectAuthEmulator(auth, 'http://127.0.0.1:9099')` and `connectFirestoreEmulator(db, '127.0.0.1', 8080)`. A production build has `DEV === false`, so a stray flag does nothing.
- **Server:** in `admin.ts`, under the same condition:
  - set `FIRESTORE_EMULATOR_HOST` and initialize with `{ projectId }` (no service account needed);
  - point `verifyUser()`'s lookup URL at `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:lookup`.
- **Tooling:**
  - `firebase-tools` as a devDependency.
  - `firebase.json` gains `emulators: { auth: 9099, firestore: 8080, ui: 4000 }`.
  - `npm run emulators` runs `firebase emulators:start --project emojify-d669a --import .emulator-data --export-on-exit`, so data survives restarts.
- **Sign-in:** in the emulator, Google sign-in shows the emulator's fake account picker, so no password is involved. Rules are loaded from `firestore.rules`, so the rules are tested too.

*Alternative:* a separate dev project. The user picked the emulator: no quota at all, at the cost of installing Java.

### 4. HMR cleanup: one `import.meta.hot.dispose` per module that starts listeners at load
Each module keeps the cleanup that `$effect.root` returns (and its `stops` arrays). It then adds `if (import.meta.hot) import.meta.hot.dispose(() => cleanup())`. The block is removed from production builds.

*Alternative:* mark the modules as full-reload only. Rejected: a full reload still re-reads everything without the cache, and is slower to work with.

### 5. Guides tab: a live listener with a growing limit (30, then +30)
`watchGuides(next, failed, size)` sets `limit(size)`. The tab keeps `size` in state, starting at 30, and "Show more" adds 30 and re-subscribes. With decision 1, re-subscribing resumes the cached target, so only the new guides cost reads. "Show more" is hidden when fewer than `size` guides came back. Started guides are still sorted first within the loaded set.

*Alternative:* one `getDocs` per visit. Rejected: with the cache, a resumed listener is cheaper than a fresh one-shot query.

### 6. Community: `limit(20)`
This is the only change, because the fetch is already once per visit. The `ponytail:` note about paging stays.

## Risks / Trade-offs

- **[A started guide is older than the newest 30, so it no longer shows first]** → "Show more" reaches it, and guide search finds it by name. Accepted for now: most started guides are recent.
- **[The IndexedDB cache grows over time]** → The SDK's default cache size limit (40 MB, with garbage collection) applies, and sign-out clears it.
- **[A multi-tab sign-out race leaves the cache uncleared]** → Logged. Rules still protect the data, and the next sign-out tries again.
- **[Java isn't installed, so the emulators won't start]** → `npm run emulators` fails with Firebase's own message. Without the flag, dev still works against production, as it does today.
- **[`connectFirestoreEmulator` must run before the first use of `db`]** → It is called inside `db.ts` right after `initializeFirestore`, before any import can use it.

## Migration Plan

One deploy, no data migration. The first load after the deploy fills the cache (a full read, as today), and later loads benefit. Rollback is a redeploy of the previous build. The leftover IndexedDB cache is ignored by memory-cache code.
