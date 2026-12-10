## Why

Opening the app takes several seconds, for the owner and for other users, and nothing useful shows until everything has arrived. The causes are steps that wait on each other: each page's server load waits for every TMDB call, including trending followed by recommendations; the app waits for Firebase to restore the session before showing TMDB data it already has; every page load fetches Firebase's sign-in iframe through the app's own serverless proxy; and the 143 KB (gzip) Firestore SDK loads before the first row can render. TMDB data is public and its images come in many sizes, so the page can fill in step by step: text first, then images, then the user's own badges.

## What Changes

- **Catalog pages stream their data.** Home, Movies, TV and Anime send the hero as soon as it is ready. Each other row ("for you", popular and so on) arrives on its own and replaces its own skeleton. A slow or failed row no longer holds up the page.
- **Posters and backdrops blur up.** Each image first shows a tiny TMDB size (`w92`), blurred, then swaps to the full size (`w342` / `w780`) once it has loaded. No extra API calls: only the image URL size changes.
- **TMDB content shows before sign-in finishes.** The app layout no longer hides the page until Firebase has restored the session. Only user-specific UI (status and review badges, list buttons, avatar) waits for it. Signed-out visitors are still sent to the sign-in page.
- **The redirect sign-in check runs only after a redirect sign-in.** `getRedirectResult()` runs only when this device has just started a redirect sign-in, not on every page load. This removes the per-visit auth iframe request and proxy call.
- **User data loads after the first paint.** Firestore (list, follows, profile) starts once the catalog has rendered, and badges appear when it arrives. Pages whose main content is user data (My List, profiles) still load it right away.
- **Static effect scripts are cached properly.** The vendored `sakuga-vfx` files get long-lived cache headers (or versioned URLs) instead of being revalidated on every visit.
- **Measure before and after.** Record time to first content and time until all rows have loaded on a cold load, on the deployed site, before and after the change.

Not in this change: replacing Firestore or Firebase Auth, a shared server cache (KV) for TMDB, server-side rendering, and shrinking `toggle.js` (it only loads when a sheet is opened).

## Capabilities

### New Capabilities
- `progressive-loading`: the order in which a page appears (shell, then catalog text and rows one by one, then images blurring up, then user-specific badges), and that no single slow source blocks the rest. It also covers the rule that catalog content does not wait for the session to be restored, and when the redirect sign-in check runs.

### Modified Capabilities
<!-- none: no specs are archived under openspec/specs/. This builds on catalog-loading from the in-flight fix-data-and-load-waste change (server cache, parallel rows), which should land first. -->

## Impact

- **Server loads:** `src/routes/(app)/home/+page.server.ts`, `src/lib/server/category.ts` (`browse()` / `loadCategory()`) return row promises instead of awaiting them. The CDN `cache-control` decision has to work with streamed sections.
- **UI:** `src/routes/(app)/home/+page.svelte` and the movies/tv/anime pages (`CategoryPage.svelte`), `PosterRow.svelte`, `ForYouRow.svelte`, `HomeHero.svelte` / `HeroCarousel.svelte` (per-row `{#await}` with skeletons, blur-up images).
- **Auth / app shell:** `src/lib/firebase.svelte.ts` (conditional `getRedirectResult`, flag set before `signInWithRedirect`), `src/routes/(app)/+layout.svelte` (no full-page gate on `session.user`).
- **User data:** `src/lib/watchlist.svelte.ts`, `src/lib/social.svelte.ts`, `src/lib/db.ts` (start after first paint on catalog pages).
- **Static assets:** `static/sakuga-vfx/*`, `src/lib/ds/fx.ts`, `src/app.html` (cache headers or versioned paths).
- **Dependencies:** none. **APIs:** no new endpoints; TMDB call count is unchanged.
- **Risk:** the sign-in redirect flow on phones must still work; it needs testing with a popup-blocked redirect sign-in.
