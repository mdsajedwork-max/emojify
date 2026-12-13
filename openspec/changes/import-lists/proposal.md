## Why

People who join Emojify often already keep their history on IMDb, MyAnimeList, Letterboxd or Rotten Tomatoes. Re-adding hundreds of titles by hand is the biggest reason not to switch. An import that reads those exports, matches each row to TMDB, and lets the person settle every mismatch before anything is saved removes that barrier without risking the list they already have here.

## What Changes

- New import in the account sheet's Data screen, next to Download My List.
- Supported files:
  - IMDb Ratings CSV and Watchlist CSV.
  - MyAnimeList anime list XML.
  - Letterboxd-format CSV (Name, Year, Rating). This also covers Rotten Tomatoes, which has no official export; its community export script writes this format.
  - Emojify's own CSV or JSON export.
- Files are read on the device. Each row is matched to a TMDB title: IMDb rows by their IMDb id (exact), the others by name and year.
- A preview lists every row in one of these states: ready, ambiguous, not found, merged seasons, already in My List (locked when reviewed here), or skipped as an unsupported type.
- A resolve screen in the style of a GitHub conflict view: the file's row on one side, TMDB choices on the other, with search and skip. Merging is possible only once every row is resolved.
- Optional AI help, started only by the person from the preview. It suggests a match for each unresolved row using the person's own AI key and only real TMDB results; suggestions are marked green (sure and checked) or yellow (needs the person). The AI never merges.
- Existing data is never overwritten: a title reviewed here keeps its status and review. A title in My List without a review becomes a conflict where the person keeps theirs or takes the imported one.
- Resolve progress is kept on the device, so a large import survives closing the tab.

## Capabilities

### New Capabilities
- `list-import`: Importing a person's list from other services' export files into My List, with matching to TMDB, a full preview, manual and AI-assisted conflict resolution, and a merge that never overwrites existing reviews.

### Modified Capabilities
- None. No existing specs are defined in `openspec/specs/`.

## Impact

- New pure parsing and matching module with an assert-based check (`src/lib/import.ts`, `src/lib/import.check.ts`).
- New server route for IMDb id lookups on TMDB (`src/routes/api/search/imdb/+server.ts`); reuses `/api/search/resolve` for name matching and `/api/seasons` for aired season counts.
- `src/lib/watchlist.svelte.ts`: a batched import write (list doc plus review doc per title).
- `src/lib/fit.ts`: its AI fallback chain is shared with the import's AI resolve.
- New import screen (`src/lib/app/ImportSheet.svelte`) opened from `src/lib/app/AccountSheet.svelte`.
- TMDB request volume: a 1,000-row name-matched import makes about 17 resolve calls with many TMDB searches each; matching runs in batches with progress.
- Firestore: one batched write per 250 imported titles.
