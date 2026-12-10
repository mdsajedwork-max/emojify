## 1. Baseline

- [ ] 1.1 Finish or archive the remaining task of `fix-data-and-load-waste` so this change builds on its final loaders, and verify with `openspec list` that it shows complete
- [ ] 1.2 On the deployed URL (cold load, Fast 4G, cache disabled), record for /home and /movies: time to hero text, time to last row filled, `__data.json` TTFB, `x-vercel-cache` header, and the count of `/__/auth/*` requests. Write the numbers under "Measurements" at the end of this file

## 2. Streaming catalog rows

- [x] 2.1 In `src/routes/(app)/home/+page.server.ts`, await only the hero and return `forYou`, `movies`, `tv`, `anime` as un-awaited `Section` promises, with `cdnCache` decided from the hero. Verify that `svelte-check` passes
- [x] 2.2 In `src/lib/server/category.ts`, make `browse()` / `loadCategory()` return `forYou` and each row as promises (results view stays awaited), with `cdnCache` from the hero and genres. Verify that `svelte-check` passes
- [ ] 2.3 Render each streamed row with `{#await}` showing the existing `PosterRow` skeleton in `home/+page.svelte`, `CategoryPage.svelte` and `ForYouRow.svelte`. Verify in dev that, with an artificial 3 s delay on one row, the other rows appear first and the slow row fills in later
- [ ] 2.4 Verify that a forced failure of one row shows only that row's error state, and a forced hero failure still loads the other rows

## 3. Auth: no resolver at startup, redirect check only after a redirect

- [ ] 3.1 In `src/lib/firebase.svelte.ts`, switch to `initializeAuth` with IndexedDB + local persistence and no `popupRedirectResolver`. Pass a dynamically imported `browserPopupRedirectResolver` to popup, redirect and `getRedirectResult`. Verify that popup sign-in works locally
- [ ] 3.2 Set `sessionStorage['emojify:redirect']` before `signInWithRedirect`, and call `getRedirectResult` on load only when it is set, then clear it. Verify in the browser network panel that a normal reload makes no `/__/auth/*` request
- [ ] 3.3 Test a popup-blocked redirect sign-in on Android Chrome, Android Firefox and iOS Safari against a preview deployment. Verify that each comes back signed in, and that a cancelled redirect shows the error on the sign-in page

## 4. Catalog content before the session

- [x] 4.1 Add the list of session-gated routes (my-list, my-list/[f], u/[uid], ai) beside `kindFor` in `PageSkeleton.svelte`, and in `(app)/+layout.svelte` render other routes without waiting for `session.user` (redirect effect unchanged). Verify that `svelte-check` passes
- [ ] 4.2 Grep catalog, title and person routes and their components for `session.user!` / unguarded `session.user.` and guard them. Verify that a throttled reload of /home, /movies, /tv, /anime, a title and a person page has no console errors before the session restores
- [ ] 4.3 Verify that opening /movies in a signed-out private window redirects to the sign-in page, and that the TopBar avatar and badges appear once a signed-in session restores

## 5. Blur-up images

- [ ] 5.1 Add `src/lib/app/ProgressiveImg.svelte` (`w92` blurred preview under the full image, fade on load, preview kept on error, no fade when effects are off or reduced motion is set). Verify on the `/ds` page or a title page with Slow 3G that the preview shows first and the box size does not change
- [ ] 5.2 Use it in `PosterRow`, `HeroCarousel`, the title page backdrop and poster, and `ListGrid`, keeping the current `loading` values. Verify visually on Home, a title page and My List that there is no layout shift (Lighthouse CLS unchanged or lower)

## 6. Effect script caching

- [ ] 6.1 Append `?v=<app version>` to sakuga script URLs in `src/lib/ds/fx.ts` and `src/app.html`. Verify in the network panel that the URLs carry the version
- [ ] 6.2 Add a long-lived immutable `Cache-Control` for `/sakuga-vfx/*` in the Vercel project config. Verify with `curl -I` on a preview deployment that the header is set, and that a second visit loads the scripts from the browser cache

## 7. Firestore after first paint

- [x] 7.1 Move the pure state and helpers from `watchlist.svelte.ts` into `src/lib/list.svelte.ts` (no Firebase import) and re-export them from `watchlist.svelte.ts`. Verify that `svelte-check` passes and the `*.check.ts` scripts still pass
- [x] 7.2 Point the catalog-path readers (`PosterRow`, `ForYouRow`, `HomeHero`, `aipicks`, `EmojiPick`, title page) at `list.svelte.ts`, and make sure `ListSheet` / `Episodes` load as their own chunks when opened. Verify in `.svelte-kit/output/client/.vite/manifest.json` after `vite build` that the Firestore chunk is no longer a static import of the home, movies, tv, anime and title nodes
- [ ] 7.3 In `(app)/+layout.svelte`, replace the static `social.svelte` import with a dynamic import started after the first page mounts (idle callback, timeout fallback), and keep static imports on My List, profile and AI. Verify that on Home the rows render before any Firestore request, badges then appear, and the list sheet on a title works right after load

## 8. Verify end to end

- [ ] 8.1 Repeat the measurements from 1.2 on the production deployment and add them under "Measurements". Verify that time to hero text and time to last row are both lower than the baseline, and that a normal load makes zero `/__/auth/*` requests

## Measurements

<!-- filled in by 1.2 and 8.1 -->
