## 1. Server

- [x] 1.1 Add TMDB retry (429, 5xx, timeout; 2 retries, 400 ms / 1200 ms, honour Retry-After up to 2 s) in `src/lib/server/tmdb.ts`; make `matchAll` count TMDB-failed suggestions as missing. Verify: a small `*.check.ts` with a fake fetch that fails once passes under node.
- [x] 1.2 Add item signing (`sign`/`verify`, secret derived from the service account key, 1 h expiry, stable JSON) in a new `src/lib/server/preview-sig.ts`. Verify: a check script shows a round trip passes, and an edited field or an expired `exp` fails.
- [x] 1.3 `/preview`: accept the starting title, resolve it, run box office/votes over found movies, return signed items plus `exp`; TMDB errors → 503 "TMDB is busy, try again". Verify: `npm run check` passes and the endpoint returns signed items locally.
- [x] 1.4 `/build` and `/[id]/add`: take signed items + summary, verify all (else 400 "This preview expired, ask again"), pick the cover from the ticked items, write without any TMDB call. Verify: `npm run check`; saving with TMDB blocked (bad token locally) still succeeds.

## 2. Client

- [x] 2.1 `src/lib/franchise.ts`: `preview` sends the starting title and returns signed items; `create`/`addTo` send the signed ticked items and summary. Verify: `npm run check` passes.
- [x] 2.2 `GuideBuilder.svelte`: after each preview (ask and recheck) call `describe()` and show the description and the cover (recomputed when ticks change); Create no longer calls Gemini. Verify: `npm run check`; the preview shows cover and description, and unticking the cover title moves the cover.

## 3. Ship

- [ ] 3.1 Deploy, create one guide and add titles to one. Verify: both save; the user confirms the "Could not create the guide" error is gone.

## Notes

- 1.1: `matchAll` already counted failed lookups as missing (they were caught and reported with the unmatched names), so only the retry was needed.
- 1.2: each title carries its own `exp` and signature (not one per preview), so titles from the first ask and a recheck can be saved together. Check: `node --experimental-strip-types src/lib/server/preview-sig.check.ts`.
- 1.4 / 2.2: verified by type check only; the live save is checked in 3.1.
