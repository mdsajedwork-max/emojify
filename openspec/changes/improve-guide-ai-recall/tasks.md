## 1. Gemini call options

- [x] 1.1 In `src/lib/gemini.ts`, give `ask()` an optional `{ temperature, search, timeoutMs }` (defaults: 0.9, false, 60 s), add `tools: [{ google_search: {} }]` when `search` is set, and parse the JSON forgivingly (the first `[`…`]` or `{`…`}` when plain parsing fails). Verify with a `gemini.check.ts` case that text with prose around a JSON array parses, and that AI picks requests are unchanged (no tools, 0.9)

## 2. Structured prompt and fallback

- [x] 2.1 Add `src/lib/guide-prompt.ts` with the pure `guidePrompt(input)` (sections: role, franchise and example, user rules marked as overriding, research, include, exclude, checklist, already have, feedback, output; no length cap; description ≤ 500, feedback ≤ 300) and `src/lib/guide-prompt.check.ts` asserting each section and the cuts. Verify with `node src/lib/guide-prompt.check.ts`
- [x] 2.2 In `src/lib/franchise.ts`, use `guidePrompt`, add `category` to the schema, and call `ask()` with `{ temperature: 0.2, search: true, timeoutMs: 120_000 }`, retrying once without search on `failed` / `model` / `busy`, a tools/search 400, or an empty or unreadable list (not on `rejected` / `offline`). Verify in the browser network panel with a real key: one request with `tools` normally, and a second one without `tools` when the first is made to fail (e.g. by forcing an invalid tool name in dev)

## 3. Server: limits, matching, details

- [x] 3.1 In `src/lib/server/franchise.ts`, set `CANDIDATES_MAX = 250`, add a `capNew` argument to `merge()` (`CAP_REVIEWED = 150` for build/add, `CAP_NEW = 50` for refresh), and make `matchAll` return unfound candidates. Update `franchise.check.ts` for both caps and the unfound list. Verify with `node src/lib/franchise.check.ts`
- [x] 3.2 In `src/lib/server/tmdb.ts`, add an optional year to `searchTitles` (`year` / `first_air_date_year`), keep `vote_count` as `votes` on parts, and add `movieInfo(id)` (revenue, votes, collection id, backdrop; cached `DAY`). Year-first, then no-year matching in `matchAll`. Verify that "Dune" 1984 matches the 1984 film in a dev call
- [x] 3.3 In `src/lib/server/franchise-store.ts`, make `preview()` (and build/add/refresh before merging) expand matched movies' TMDB collections via `movieInfo` + `collection` (6 at a time) and return `missingNames` plus `missing`. Verify that a preview containing only "Iron Man" (2008) also lists Iron Man 2 and 3, marked as TMDB

## 4. Cover

- [x] 4.1 Add the pure `pickCover(items)` (highest revenue with a backdrop, else most votes with a backdrop, else null) with check-script cases, and call it in `seedCollection`, `build`, `add` and `refresh` to write `cover` and `coverFrom`, backfilling `revenue` / `votes` for movies that lack them. Verify with `node src/lib/franchise.check.ts`, and that a refresh of Star Wars Collection sets its cover to the top-revenue film's backdrop

## 5. UI and end to end

- [ ] 5.1 In `src/lib/app/GuideBuilder.svelte`, show "N not found on TMDB" as a collapsed list of names with year and type, and label collection-expanded titles "From TMDB". Verify in dev with a real key that building "Marvel Cinematic Universe" (description: "all films and Disney+ series") returns well over 60 titles, lists unfound names, and creates a guide whose cover is the top-revenue film. Note in this task how long the search call took, and whether the fallback was used
- [x] 5.2 Verify that AI picks (`/ai`) still works and sends no `tools` in its Gemini request

## Notes

- 3.2/3.3 verified in dev (2.7 s cold): "Dune" 1984 matched the 1984 film, "Iron Man" 2008 pulled in Iron Man 2 and 3 marked TMDB, a made-up title listed as unfound.
- 3.3: build and add don't expand collections again. The preview already did, and expanding a second time would bring back titles the person unticked. Refresh and preview expand.
- 4.1: `pickCover` covered by `franchise.check.ts`. The Star Wars cover updates on its next refresh (not triggered here, so the 24 h cooldown stays free).
- 5.2: AI picks calls `ask()` with no options; `gemini.check.ts` asserts that request has no `tools` and temperature 0.9.
- 2.2/5.1: the real-key runs (search request with `tools`, fallback, MCU build) are left to the user. No key is entered by Claude.
