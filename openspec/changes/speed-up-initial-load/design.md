## Context

See proposal.md (Why) for the motivation and specs/progressive-loading for the required behavior. Current state that shapes the approach:

- `ssr = false` app-wide (Firebase Auth runs in the browser). Every navigation, including the first, renders on the client from `/<route>/__data.json`, which is produced by the `+page.server.ts` loaders on Vercel (bom1).
- `fix-data-and-load-waste` (11/12 tasks done) already added the in-memory TMDB cache and started the independent rows in parallel. The loaders still `await` every section before returning, so `__data.json` is sent only when the slowest call is done (trending, then recommendations, in sequence).
- SvelteKit (installed version) streams top-level promises returned from a server `load` through `__data.json` (`stream_text(data, chunks)` in `runtime/server/data`). Streaming works for client-rendered pages.
- `(app)/+layout.svelte` shows `PageSkeleton` until `session.user` is set, then renders the page.
- `getAuth(app)` bundles and registers `browserPopupRedirectResolver`. Together with `getRedirectResult(auth)` on every load, this loads the auth iframe from `authDomain` (this site, proxied by `routes/__/auth/[...rest]`). On mobile and Safari it also starts proactively.
- `watchlist.svelte.ts` mixes pure state and helpers (`list`, `entryOf`, `badgeOf`, `RATINGS`, `STATUSES`…) with Firestore sync and writes. Its module-level `$effect.root` starts the Firestore listeners. Because `PosterRow`, `ForYouRow`, `HomeHero` and the title page import it statically, every catalog page downloads Firestore (480 KB raw / 143 KB gz) before it can render.
- `PosterRow` already treats an empty `items` with no `empty` text as loading and shows skeleton cards.
- TMDB images are plain CDN URLs with a size segment (`/t/p/w92/…`, `w342`, `w780`, `w1280`). Any size of the same image costs no API call.

## Goals / Non-Goals

**Goals:**
- Time to first catalog content no longer depends on the slowest TMDB call, the session restore or the Firestore download.
- Keep the existing look: the same skeletons, the same error states, no new dependencies.
- Make the gain measurable on the deployed site.

**Non-Goals:**
- Server-side rendering, a shared KV cache, or changing the Firebase products in use.
- Changing which TMDB calls are made, or how many.
- Changing My List, profile or AI page loading beyond what the shared modules require.

## Decisions

### 1. Stream rows by returning promises from the loaders
`browse()` and Home's `load` await only the hero. `forYou` (which depends on trending #1) and every other row are returned as un-awaited promises of `Section`. They already never reject, because `safe()` turns failures into `{ items: [], failed: true }`. Pages render each row with `{#await row}` → `PosterRow items={[]}` (the existing skeleton) → the resolved section.
- *Why not await nothing (hero streamed too)?* The hero is the first thing on screen and the seed for "for you". Awaiting it keeps one meaningful first paint instead of an all-skeleton page, and it is a single cached TMDB call.
- *Why not client-side `fetch` per row (`/api/row?…`)?* That means more endpoints, more function calls and more round trips. Streaming reuses the one `__data.json` response and the existing loaders.
- Results view (search/filters) stays awaited: it is a single section.

### 2. CDN cache header is decided from the hero alone
With streaming, headers are sent before the rows resolve, so `cdnCache` can no longer see row failures. Set the cache header when the hero (and genre list on category pages) succeeded. A row that failed during that response may be served from the CDN for up to `s-maxage` (10 min).
- *Alternative:* no CDN caching for streamed pages. Rejected: the CDN hit is the single biggest saving for a cold function.
- *Mitigation:* a failed row shows its error state with no other side effects, and the next CDN refresh retries.

### 3. Blur-up via one small image component
Add `ProgressiveImg.svelte` (props: `src`, `alt`, `loading`). It derives the preview URL by replacing the TMDB size segment with `w92` and renders two stacked `<img>`s in a box sized by the parent: the preview, blurred and scaled slightly to hide the blur edge, and the full image, which fades in on `load`. If the full image errors, it is hidden and the preview stays. Used in `PosterRow`, `HeroCarousel`, the title page backdrop and poster, and `ListGrid`.
- *Why not CSS `background-image` for the preview?* `loading="lazy"` and error handling only exist on `<img>`.
- *Why not blurhash/LQIP data?* TMDB provides none. Computing it would need a server image pipeline. `w92` is about 2–4 KB and served from TMDB's CDN.
- Respects `data-fx="off"` / reduced motion: no fade, just a swap.

### 4. Catalog routes render before the session is restored
`(app)/+layout.svelte` keeps its redirect effect (`session.ready && !session.user → goto('/')`). Instead of gating every route on `session.user`, it gates only routes in a small list (`/(app)/my-list`, `/(app)/my-list/[f]`, `/(app)/u/[uid]`, `/(app)/ai`), next to `kindFor`/`isDetail` in `PageSkeleton.svelte`. User-specific UI already copes with no user (`TopBar` avatar, `entryOf` returns undefined, `HomeHero` waits for `session.user`). Any component that dereferences `session.user!` on a catalog route is found and guarded during implementation.
- *Alternative:* an optimistic "probably signed in" hint in localStorage. Rejected as unnecessary: TMDB data is public, so showing it to a visitor for a moment before the redirect leaks nothing.

### 5. Auth without the popup/redirect resolver at startup
Replace `getAuth(app)` with `initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })`, with no `popupRedirectResolver`. Pass `browserPopupRedirectResolver` explicitly to `signInWithPopup` / `signInWithRedirect` / `getRedirectResult`, and import it dynamically only when signing in, so it also leaves the startup bundle. Before `signInWithRedirect`, set `sessionStorage['emojify:redirect'] = '1'`. On load, call `getRedirectResult` only if that flag is set, then clear it.
- *Why both?* The flag alone does not stop the proactive iframe init on mobile and Safari: that comes from registering the resolver in `getAuth`. `initializeAuth` without it is Firebase's documented way to avoid it.
- *Why sessionStorage?* The redirect returns to the same tab, and the flag must not outlive it.

### 6. Split list state from Firestore sync, and load sync after first paint
Move the pure parts of `watchlist.svelte.ts` (types, `STATUSES`, `RATINGS`, limits, `list`, `folders`, `sections`, `statusInfo`, `entryOf`, `badgeOf`, `isSaved`, `oneEmoji`, `toSaved`, `toFolder`) into `list.svelte.ts`, which has no Firebase import. `watchlist.svelte.ts` re-exports them, so writer imports do not change. Catalog-path readers (`PosterRow`, `ForYouRow`, `HomeHero`, `aipicks`, title page, `EmojiPick`) import from `list.svelte.ts`. `(app)/+layout.svelte` replaces its static `import '#lib/social.svelte.js'` with a dynamic import started after the first page has mounted (`requestIdleCallback`, with a `setTimeout` fallback). Pages that need user data at once (My List, profile, AI) import `social`/`watchlist` statically as today, so they start right away. Writer UIs on catalog pages (`ListSheet`, `Episodes`) load with their own chunk when opened, and work as soon as `list.ready`.
- *Alternative:* `firebase/firestore/lite`. Rejected: no `onSnapshot`, which the live list depends on.
- *Alternative:* leave Firestore as is. Acceptable fallback: this is the most invasive decision, so it is the last task group and can ship separately.

### 7. Effect scripts: long cache with versioned URLs
Serve `static/sakuga-vfx/*` with `?v=<version>` appended by `loadSakuga()` and in `app.html` (version = the kit app version / build id). Add a `Cache-Control: public, max-age=31536000, immutable` header for `/sakuga-vfx/*` via the Vercel project config.
- *Alternative:* move the scripts into `src` so Vite hashes them. Rejected: they are vendored global scripts loaded by tag, and moving them changes the loading model.

### 8. Measurement
Before any change and after each group, record on the deployed URL (cold load, Fast 4G throttling, cache disabled): time until the hero text is visible, time until the last row is filled, `__data.json` TTFB, and the number of requests to `/__/auth/*`. Note them in tasks.md.

## Risks / Trade-offs

- [Redirect sign-in breaks on some phone browser] → Test popup-blocked redirect sign-in on Android Chrome, Android Firefox and iOS Safari before shipping decision 5. Revert to `getAuth` alone if needed: the flag still helps.
- [A page dereferences `session.user` before it is set] → grep `session.user!` / `session.user.` on catalog routes and guard them. Verify with a throttled reload of every catalog route.
- [Streamed failed row cached by the CDN for 10 min] → accepted (decision 2). It is visible only as one row's error state.
- [Badges pop in after rows, so cards change] → badges are overlays with reserved space, so there is no layout shift. Verify visually.
- [Two image requests per poster] → `w92` is tiny and lazy like the full image. HTTP/2 to `image.tmdb.org` multiplexes them.
- [Split of `watchlist.svelte.ts` misses a reader] → the build fails or Firestore reappears in the catalog chunk. Verify via the build manifest (Firestore chunk not imported by home/movies/tv/anime/title nodes).

## Migration Plan

Ships as independent groups in this order, each deployable and revertable alone: (1) baseline measurement, (2) streaming rows, (3) auth resolver + redirect flag, (4) catalog before session, (5) blur-up images, (6) effect script caching, (7) Firestore after first paint. No data migration. Rollback = revert the group's commit.

## Open Questions

- Does Vercel's CDN actually serve `__data.json` from cache today (`x-vercel-cache: HIT`)? The answer only changes how much decision 2 matters, not what is built. Check during baseline measurement.
