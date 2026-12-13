## Context

See proposal.md for motivation and specs/list-import/spec.md for the behavior. Relevant code today:

- My List lives in Firestore as `users/{uid}/list/{type-id}` plus a separate `users/{uid}/reviews/{type-id}` (reviews are private-able). `setStatus` in `watchlist.svelte.ts` writes one title at a time, refuses `ongoing` (it follows from season ticks), and needs a series' aired-season count to mark it watched.
- Name matching already exists for AI picks: `POST /api/search/resolve` (signed in, up to 60 names, per-kind TMDB search) and `sameTitle()` in `taste.ts` (same or longer name, year within 1).
- `GET /api/seasons?ids=` returns aired season counts for up to 50 shows.
- AI calls run in the browser with the person's own key through `runChain` in `fit.ts` (Gemini with fallbacks, backup provider), with JSON-schema answers. `askFit` already shows the safe pattern: the AI names titles, and the app finds them on TMDB itself.
- Export formats, from the services' own export files and community samples: IMDb CSVs have `Const` (tt id), `Title`, `Year`, `Title Type`, and `Your Rating` in the Ratings file. MyAnimeList XML has one `<anime>` per title with `series_title`, `series_type`, `series_episodes`, `my_status`, `my_score`, and usually no year. Letterboxd CSV has `Name`, `Year`, `Rating` (0.5 to 5).

## Goals / Non-Goals

**Goals:**
- One flow for every source: parse, match, preview, resolve, merge.
- Nothing saved until every row is resolved and the person merges.
- Matching and AI never produce a TMDB id that the app did not fetch from TMDB itself.

**Non-Goals:**
- Per-season or per-episode ticks from the source (MAL watched episodes, IMDb episode ratings). Series import as one entry.
- Importing notes or review text, dates, or the source's folders and custom lists.
- Live sync or API connections to the other services; files only.
- Exporting to those services.

## Decisions

- **Parse on the device, in a pure module.** `src/lib/import.ts` holds the parsers (CSV with quoted fields, a small regex reader for MAL's flat XML so it also runs under node), the status/rating maps, season-name stripping, row grouping, and the merge plan. `src/lib/import.check.ts` covers them with asserts, like `merge.check.ts`. Alternative: upload the file to a server route. Rejected: the file holds personal history and the browser can do it.
- **Detect the source from the file**, not from a picker: IMDb by `Const` + `Title Type` headers (Ratings when `Your Rating` exists), Letterboxd by `Name` + `Year`, MAL by the `<myanimelist>` root, Emojify by its own headers or JSON shape. The screen still shows a short how-to-export note per source.
- **IMDb by id through a new route.** `POST /api/search/imdb { ids }` (signed in, up to 60) calls TMDB `/find/{tt}?external_source=imdb_id` and returns the movie or show for each id. IMDb types map: movie and TV movie to movie; TV series and mini-series to tv; everything else is skipped.
- **Names through the existing resolver.** MAL rows search as anime (series or film), Letterboxd rows as movie then TV, Emojify rows carry their TMDB link and need no search. Before searching, season suffixes are stripped ("Season 2", "2nd Season", "Part 2", "Final Season", trailing "II"/"III") and kept on the row so the preview can show them. A row is ready when exactly one result passes `sameTitle`; several is ambiguous; none is not found. MAL has no year, so more of its rows land in ambiguous.
- **Row model.** Each row is `{ id, source fields, status, rating?, state, candidates[], choice? }` with state one of ready, ambiguous, notFound, seasons, existing, locked, skippedType, and a resolved flag. Rows matching the same TMDB series are grouped into one seasons entry (Watched only if all rows are completed, else Ongoing; highest rating). Matching is split into batches of 60 with a progress count.
- **Conflict rule.** A matched title already in My List with a review is locked and left out of the merge. Without a review it needs keep mine or take imported. Duplicates of one movie keep the highest rating.
- **AI resolve on request.** A button in the preview sends unresolved rows, 30 per request, through the same fallback chain as `askFit` (`runChain` is exported from `fit.ts` for this). Each row carries its file title, year, type and episode count, plus up to 5 TMDB candidates. The answer schema per row is `{ row, pick (candidate index or -1), search (a better name, optional), season (optional), sure (boolean), why }`. For `search` answers the app runs one more resolve batch and checks the result with `sameTitle`. A suggestion is green when `sure` is true and the pick or checked search result is a real candidate; otherwise yellow. Accepting sets the row's choice; nothing else changes.
- **Batched import write.** A new `importTitles(entries)` in `watchlist.svelte.ts` writes the list doc and, for Watched or Dropped with a rating, the review doc, 250 titles per `writeBatch` (under Firestore's 500-operation limit). Series get `totalSeasons` from `/api/seasons` first. Watched series get all seasons ticked. Ongoing series are written as `ongoing` with no seasons ticked, which the existing season tick editor then fixes. This bypasses `setStatus`'s refusal of `ongoing` on purpose. "Take imported" replaces the entry's status only; it never touches a title that has a review.
- **Draft on the device.** The rows and choices are saved to `localStorage` under `emojify:import` after each change and cleared on merge or discard. ponytail: localStorage caps at a few MB; move the draft to IndexedDB if imports above ~5,000 rows matter.
- **Limits.** Up to 3,000 rows per file; bigger files are refused with a message. This keeps matching time and TMDB load bounded.

## Risks / Trade-offs

- [MAL romaji titles and missing years match poorly] → They land in ambiguous or not found, which the preview and AI help exist for. The AI is good at romaji to English.
- [TMDB rate limits on big name-matched imports] → Batches run one after another, not in parallel, with progress shown. The resolver already caches searches.
- [The AI suggests a wrong title confidently] → It can only pick from fetched candidates or trigger a checked search, suggestions start yellow unless the check agrees, and the person accepts before anything changes.
- [Ongoing series with no season ticks] → The new-season check and the list badge must handle `ongoing` with an empty `seasons`; a task verifies this.
- [Export formats change] → Detection uses header names, not column positions, and an unknown file gets a clear message.
- [A half-done import is lost] → The device draft lets it continue.

## Migration Plan

New feature only; no data migration. Rollback: remove the import entry point; imported titles are ordinary My List entries.

## Open Questions

- Exact wording of the per-source how-to-export notes; does not change the flow.
