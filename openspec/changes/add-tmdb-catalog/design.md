## Context

The app is client-rendered (`ssr = false`), with Firebase Auth in the browser. The TMDB credentials are in `.env` without the `VITE_` prefix. Requirements are in specs/media-catalog.

## Goals / Non-Goals

**Goals:** a thin server proxy to TMDB, and simple pages per category, search and details.

**Non-Goals:** server-side checking of the Firebase sign-in, caching layers, favorites.

## Decisions

- **Server-only helper `src/lib/server/tmdb.ts`**: `tmdb(path, params)` does `fetch` with `Authorization: Bearer TMDB_READ_TOKEN` and a timeout, and throws a typed error. The `lib/server` folder is import-guarded by SvelteKit, so it can't leak to client code. Read the env through SvelteKit's server env module, or `process.env` if this Kit version lacks it (found during setup: `$env/*` is gone in Kit 3).
- **Data via `+page.server.ts` loads**: they still run on the server with `ssr=false`, and the browser fetches JSON from the app, never from TMDB. Alternative: `+server.ts` JSON endpoints; more code for no gain.
- **Category to TMDB query mapping** (one table in `tmdb.ts`):
  - movies → `/discover/movie` sorted by popularity
  - tv → `/discover/tv` sorted by popularity
  - cartoons → `/discover/movie` and `/discover/tv` with `with_genres=16`, `without_original_language=ja` (shown as two tabs within the page)
  - anime → the same with `with_original_language=ja`
- **Routes**: `/browse/[category]?page=N&type=movie|tv`, `/search?q=`, `/title/[type]/[id]`. All live under the existing signed-in gate.
- **Images**: `https://image.tmdb.org/t/p/w342` for posters and `w1280` for backdrops. Image URLs carry no credential, so loading them directly from the browser is fine.
- **Auth gate**: client-side, like `/app` (pages render nothing until a user exists). The server routes are not auth-checked; the data is public TMDB data, so the risk is only quota use.

## Risks / Trade-offs

- [Server routes callable without signing in] → They expose public data only; add a firebase-admin token check later if abuse shows up.
- [TMDB rate limit ~50 req/s] → Far above expected use; errors fall through to the friendly-error UI.
- [Anime detection by language is approximate] → Accepted; some Japanese animated films that aren't "anime" in spirit will appear.
