## 1. Setup

- [ ] 1.1 Create a Firebase service account with Firestore access only, and add `FIREBASE_SERVICE_ACCOUNT` (JSON) to `.env.local` and Vercel Production + Preview. Verify with `vercel env ls` that the variable is listed for both environments
- [x] 1.2 Declare `FIREBASE_SERVICE_ACCOUNT` in `src/env.ts` and add an empty entry to `.env.example`. Verify that `npm run check` passes
- [ ] 1.3 Install `firebase-admin` and add `src/lib/server/admin.ts` (single admin app, `adminDb`, `verifyUser(request)` returning the uid or throwing 401). Verify with a scratch call in dev that a real ID token returns the uid and a missing or bad token returns 401
- [ ] 1.4 Add `match /franchises/{id} { allow read: if request.auth != null; allow write: if false; }` to `firestore.rules` and deploy. Verify in the Firebase rules playground that a signed-in read is allowed and a signed-in write is denied

## 2. TMDB collections

- [ ] 2.1 Add `searchCollections(q)` and `collection(id)` to `src/lib/server/tmdb.ts` (cached, collections with `DAY` TTL; parts mapped with `toTitle(part, 'movie')` plus the full `date`). Verify with a small `*.check.ts` or a dev call that the Star Wars collection returns its movies with posters and dates

## 3. Server: matching, merging, endpoints

- [x] 3.1 Add `src/lib/server/franchise.ts` with the pure `merge(existing, matched, uid)` (keep all existing, dedupe by `type-id`, max 50 new / 300 total, sort by date with undated last) and `match(suggestions)` (max 80, `sameTitle` from `taste.ts`, 6 searches at a time). Add `src/lib/franchise.check.ts` that asserts: TMDB items are never dropped, duplicates are removed, caps hold, and undated titles sort last. Verify with `node src/lib/franchise.check.ts`
- [ ] 3.2 `POST /api/franchise` (create `c<collectionId>` from TMDB, idempotent via transaction). Verify that two quick calls for the same collection leave exactly one document
- [ ] 3.3 `GET /api/franchise/search?q=` (stored by `words` prefix, then unstored TMDB collections). Verify that "star" returns a stored Star Wars franchise first and TMDB-only collections after it
- [ ] 3.4 `POST /api/franchise/[id]/claim`, `/refresh` and `/release` with the 3-minute claim, the 24-hour manual and 30-day auto cooldowns, and claim ownership checks, all in transactions. Verify by dev calls that a second claim gets 409, a refresh without the claim gets 409, a manual claim within 24 h gets 409, and an expired claim can be retaken
- [ ] 3.5 `POST /api/franchise/build` (match first: 422 with no matches; otherwise create or merge into `a-<slug>`). Verify that a made-up name creates nothing and "Marvel Cinematic Universe" suggestions create a document with matched titles

## 4. Device-side refresh

- [ ] 4.1 Add `src/lib/franchise.ts`: `refresh(id, manual)` (claim → Gemini `ask()` with the titles schema → refresh, or release on an AI error) and `build(name)`, all sending the Firebase ID token. Verify in the browser network panel that no request to the app's server contains the Gemini key

## 5. UI

- [ ] 5.1 Add the Guides tab to `src/routes/(app)/my-list/+page.svelte` (`?tab=guides`): folder grid from `franchises` (ordered by `updatedAt`, limit 100) with cover, name and "watched/total", started first, plus the empty state. Verify in dev that the tab switches, the URL updates, and progress matches the list
- [ ] 5.2 Add franchise search on the tab (300 ms debounce): stored results open the page, TMDB results create then open, and nothing found shows "Build with AI" or the add-a-key hint. Verify each of the three paths in dev
- [ ] 5.3 Add `src/routes/(app)/guide/[id]/+page.svelte` (live `onSnapshot`; header with cover, name, progress; titles as poster cards in order; not-found state), and register the route in `isDetail` / `kindFor`. Verify that the page has a Back button, no bottom nav, and cards with badges that open title pages
- [ ] 5.4 On the franchise page, add "Check for new titles" (disabled with the time it can be used again during the cooldown, "N titles added" after a check, an error on failure) and the background auto refresh on open when a key is set and the last check is over 30 days old or missing. Verify that a freshly created TMDB franchise auto-refreshes once and gains series, and that reopening it does not refresh again
- [ ] 5.5 Show the no-key hint (linking to the Account sheet) in place of every AI action. Verify with the key removed that guides still browse and open and no AI request is made

## 6. Verify end to end

- [ ] 6.1 On a preview deployment, with two accounts: create Star Wars from search, build the MCU with AI, run a manual check from one account, and confirm the other account sees the cooldown and the new titles live. Verify that a direct client write to `franchises` from the browser console is denied
- [ ] 6.2 Seed the starter franchises (Star Wars, Harry Potter, The Lord of the Rings, Fast & Furious, MCU, DCEU) in production. Verify that each shows on the Guides tab with a cover and titles in release order
