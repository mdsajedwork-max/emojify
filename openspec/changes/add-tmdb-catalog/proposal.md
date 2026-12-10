## Why

Emojify needs real movie, TV, cartoon and anime data for signed-in users to browse. TMDB offers this free for personal use, and the account's API credentials are already in `.env`.

## What Changes

- Signed-in users can browse four categories: Movies, TV Shows, Cartoons, Anime.
- Each category shows a paged list of popular titles with poster, title, year and rating.
- Search across movies and TV by title.
- A detail page per title: overview, genres, release date, rating, backdrop.
- All TMDB calls go through the SvelteKit server, so the token never reaches the browser.
- TMDB attribution shown on catalog pages, as TMDB's terms require.
- Assumptions (not confirmed by the user): no favorites or watchlist yet; English results; no trailers or cast lists. These can come in later changes.

## Capabilities

### New Capabilities
- `media-catalog`: Browsing by category, search, and title details backed by TMDB.

### Modified Capabilities
<!-- none -->

## Impact

- New server routes and a server-only TMDB helper; it uses the existing `TMDB_READ_TOKEN` in `.env`.
- The root `ssr = false` setting stays; data loads through `+page.server.ts` / `+server.ts`, which still run on the server.
- No new npm dependencies (uses `fetch`).
- Depends on add-sveltekit-firebase-auth for the signed-in gate.
