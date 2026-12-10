## 1. TMDB caching and loading

- [x] 1.1 Add the promise cache to `tmdb()` in `src/lib/server/tmdb.ts` (key = path + sorted params, 10 min default TTL, delete on reject, 500-key cap) and pass a 24 h TTL from `genres()`; verify with a server log of upstream calls that a second /movies visit within 10 min makes 0 calls and a failed call is retried
- [x] 1.2 Start the rows alongside trending in `home/+page.server.ts` and `browse()` in `category.ts`; verify in the server log that the row requests start before the trending response returns
- [x] 1.3 Add `data-sveltekit-preload-data="tap"` to poster card links (`PosterRow.svelte`) and hero slides (`HeroCarousel.svelte`); verify in the browser network tab that hovering across a poster row sends no `__data.json` requests and pressing a poster does

## 2. Sign-in record

- [x] 2.1 Remove `saveProfile()` from `firebase.svelte.ts`, call `getRedirectResult(auth)` once at startup and export its error message; show it as a danger toast on the sign-in page; verify `npm run check` passes and a simulated redirect error shows the toast
- [x] 2.2 In the session handler in `social.svelte.ts`, write `users/{uid}` (with `createdAt` from `user.metadata.creationTime`) + `profiles/{uid}` + `emails/{email}` in one batch, only when `user.metadata.lastSignInTime` differs from the remembered value; verify in the Firestore console that a reload doesn't change `lastLoginAt` and a fresh sign-in does, and that `createdAt` stays the same

## 3. Saved count

- [x] 3.1 Make `toggleSaved()` a single list write/delete (no batch, no `increment`); verify save/remove still update My List live
- [x] 3.2 In the list snapshot handler, set `profiles/{uid}.count` to the list length when it differs, skipping cached/pending snapshots; verify in the console that a hand-edited wrong count is corrected on the next app open, and that saving on two tabs gives the right count

## 4. Follows and Friends

- [x] 4.1 Make `unfollow()` a `writeBatch` with both deletes; verify follow/unfollow still updates the button and both records in the console
- [x] 4.2 Rewrite `getProfiles()` to use `where(documentId(), 'in', …)` in chunks of 30, keeping the input order; verify the Friends tab shows the same people as before
- [x] 4.3 In the Friends tab, cache loaded profiles per visit, fetch only new ids, ignore outdated responses, and show the failure message; verify that following one more person triggers one small query (network tab) and that a forced failure shows the message

## 5. Scripts

- [x] 5.1 Keep only `toast.js` in `app.html`; load button/input/tooltip on `/ds` via `loadSakuga()`; verify app pages still show toasts and effects, `/ds` still renders every control, and the network tab shows only `toast.js` on app pages

## 6. Final check

- [ ] 6.1 Run `npm run check`, then click through Home, Movies, a title, My List (all three tabs), and a profile signed in; verify there are no console errors
