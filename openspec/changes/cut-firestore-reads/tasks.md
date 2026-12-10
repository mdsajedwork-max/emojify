## 1. Emulators for local development

- [x] 1.1 Add `firebase-tools` as a devDependency, add `emulators` (auth 9099, firestore 8080, ui 4000) to `firebase.json`, and add the `npm run emulators` script (`--project emojify-d669a --import .emulator-data --export-on-exit`). Add `.emulator-data` to `.vercelignore` and document `VITE_FIREBASE_EMULATOR=1` in `.env.example`. Verify that `npm run emulators` starts both emulators (it needs Java 21: ask the user to install it if missing) and that the UI opens on :4000
- [x] 1.2 Client: in `firebase.svelte.ts` and `db.ts`, call `connectAuthEmulator` / `connectFirestoreEmulator` when `import.meta.env.DEV && VITE_FIREBASE_EMULATOR`. Verify that with the flag, signing in on localhost uses the emulator's account picker and that adding a title shows up in the emulator UI, not in the production console; and that `vite build` output contains no `127.0.0.1:8080`
- [x] 1.3 Server: in `admin.ts`, under the same condition, initialize with `{ projectId }` plus `FIRESTORE_EMULATOR_HOST`, and point `verifyUser()`'s lookup at the Auth emulator. Verify that creating a guide from a TMDB collection on localhost writes to the emulator's `franchises` and returns its id
- [ ] 1.4 Stop and start the emulators again. Verify that the test account and its list are still there
  - Partly verified: data saved with `firebase emulators:export` (copied into `.emulator-data`) loaded back after a restart: 12 list items and both test accounts. The automatic save on exit failed on this PC (Windows `EPERM` on the export folder rename while Java holds it open). Check Ctrl+C in your own terminal; if it fails there too, save with `npx firebase emulators:export` and copy the export folder over

## 2. Local copy of Firestore data

- [x] 2.1 Change `db.ts` to `initializeFirestore` with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` in the browser and `memoryLocalCache()` on the server. Verify (against the emulator, Network panel) that a second reload of My List with no changes makes no per-title document downloads, and that a change in the emulator UI appears live
- [x] 2.2 Sign-out: `logOut()` signs out, `terminate(db)`, `clearIndexedDbPersistence(db)` (errors logged), then `location.assign('/')`. Verify that after sign-out the `firestore/...` IndexedDB databases for the project are gone (DevTools > Application), and that signing in as a second emulator user shows only their list
- [x] 2.3 Two tabs: open the app in two tabs. Verify that both load, a change in one appears in the other, and the console shows no "failed-precondition" persistence errors

## 3. No stacked listeners on hot reload

- [x] 3.1 In `watchlist.svelte.ts`, `social.svelte.ts`, `homeai.svelte.ts`, `link.svelte.ts` and `notes.svelte.ts`, keep the `$effect.root` cleanup (and stop arrays) and call it from `import.meta.hot?.dispose`. Verify, against the emulator, that after editing a comment in `watchlist.svelte.ts` 3 times, a change to one list item triggers one list snapshot (a temporary `console.count` in the callback, removed afterwards)

## 4. Smaller Guides and Community reads

- [x] 4.1 `watchGuides(next, failed, size)` with `limit(size)`. `GuidesTab` starts at 30, "Show more" adds 30 and re-subscribes, and the control is hidden when fewer than `size` came back. Verify with 35+ guides in the emulator that 30 show first, "Show more" shows the rest, and started guides are still listed first
- [x] 4.2 `community()` uses `limit(20)`. Verify that the Community tab shows up to 20 people and makes one profiles query per visit (switching tabs and back makes no new query)

## 5. Ship

- [ ] 5.1 Run `npm run check`, all `src/lib/*.check.ts` scripts and `vite build`. Then, without the emulator flag on production data, once the quota has reset: reload My List twice and confirm in Firebase > Usage that the second load added only a handful of reads, not one per title. Deploy with `vercel deploy --prod --yes`
  - Deployed, and the checks and build pass. Still to do: measure production reads in Firebase > Usage once the quota resets (about 2 PM local)
