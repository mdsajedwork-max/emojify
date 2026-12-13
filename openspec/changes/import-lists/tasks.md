## 1. Parsing and mapping (pure)

- [x] 1.1 Create `src/lib/import.ts` with a quoted-field CSV reader and a flat MAL XML reader, and source detection by headers or root (IMDb Ratings, IMDb Watchlist, MAL, Letterboxd, Emojify CSV/JSON); verify `node src/lib/import.check.ts` parses a sample of each and rejects an unknown file
- [x] 1.2 Add the status and rating maps (IMDb, MAL incl. score 0 = none, Letterboxd ×2, Emojify as is), the IMDb type filter, and the 3,000-row limit; verify the check covers each mapping, a skipped TV Episode row, and a too-large file
- [x] 1.3 Add season-suffix stripping ("Season 2", "2nd Season", "Part 2", "Final Season", "II"/"III") that keeps the suffix on the row; verify the check strips each form and leaves "Rocky II"-style names matchable
- [x] 1.4 Add row classification (ready, ambiguous, notFound, existing, locked, skippedType) from match results and My List, grouping of rows on one TMDB series into a seasons entry, and duplicate movies keeping the highest rating; verify the check covers each state and the seasons default (all completed: Watched, else Ongoing, highest rating)
- [x] 1.5 Add the merge plan: entries to write, locked titles left out, keep/take choices applied, ratings dropped on Planning/Ongoing, and added/kept/skipped counts; verify the check confirms a reviewed title is never in the writes

## 2. Matching

- [x] 2.1 Add `POST /api/search/imdb` (signed in, up to 60 ids) that calls TMDB find by IMDb id and returns the movie or show per id; verify a known tt id returns its title and an unknown one returns null
- [x] 2.2 Add a client matcher that sends IMDb rows to the new route and name rows to `/api/search/resolve` in batches of 60, one batch at a time, reporting progress; verify with `npm run check` and a check-file case using a fake lookup

## 3. Writing

- [x] 3.1 Add `importTitles(entries)` to `watchlist.svelte.ts`: fetch aired seasons for series via `/api/seasons`, then write list docs and review docs 250 titles per batch (Watched series with all seasons ticked, Ongoing series with none); verify `npm run check` passes and a test import of a few titles shows in My List
- [x] 3.2 Verify an imported Ongoing series with no ticked seasons works in My List, the poster badge and the new-season check, and fix any place that assumes ticks exist

## 4. AI resolve

- [x] 4.1 Export `runChain` from `fit.ts` and add the resolve prompt and answer schema (pick index, better search name, season, sure, why) in `src/lib/import.ts`; verify the check parses a sample answer and ignores out-of-range picks
- [x] 4.2 Add the AI resolve run: unresolved rows in groups of 30 with up to 5 candidates each, a checked re-search for `search` answers, and green/yellow marking; verify a failed request leaves every row unchanged and no request is made without a key

## 5. Import screen

- [x] 5.1 Create `src/lib/app/ImportSheet.svelte` with file pick, per-source how-to-export notes, and matching progress; open it from the Data screen in `AccountSheet.svelte`; verify `npm run check` passes
- [x] 5.2 Add the preview grouped as ready, needs you and already here with counts, and the conflict rows: file side next to TMDB choices, search, skip, keep mine / take imported, locked rows, and seasons entries; verify each row state renders
- [x] 5.3 Add the AI help button (key hint when no key), suggestion badges, accept per row and accept all green; verify suggestions change nothing until accepted
- [x] 5.4 Add the merge button, disabled with a count until every row is resolved, and the result summary; verify merging updates My List and shows added/kept/skipped
- [x] 5.5 Save the draft to `localStorage` (`emojify:import`) after each change, offer continue or start over on reopen, and clear it on merge or discard; verify a reload mid-import restores rows and choices

## 6. Verify

- [x] 6.1 Run `npm run check`, `npm run build` and `node src/lib/import.check.ts`; verify all pass
- [ ] 6.2 Import a real IMDb ratings export, a MAL export and a Letterboxd-format file in light and dark; verify reviewed titles stay unchanged and not-found rows appear in the preview
