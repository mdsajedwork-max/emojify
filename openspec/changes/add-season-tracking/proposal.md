## Why

TV shows and anime series have many seasons, but a saved title has only one status (Planning / Watched / Dropped). There is no way to say "I've seen seasons 1–2 of 4", so half-watched shows are invisible in My List and new seasons go unnoticed.

## What Changes

- TV and anime TV titles get per-season tracking: mark any aired season watched or unwatched, independent of the others.
- A "Mark full show watched" action ticks every aired season at once.
- New status **Ongoing**, set automatically when some but not all aired seasons are watched. It cannot be picked by hand.
- Status follows the seasons: none ticked → Planning, some → Ongoing, all → Watched. Dropped keeps the ticked seasons.
- An emoji review can only be written when the whole show is watched.
- When a new season airs for a show marked Watched, the show moves back to Ongoing and is tagged "New season". An existing review is kept and marked with the season it was written at (e.g. "reviewed at S4").
- My List gets an Ongoing chip/section with a progress label ("S2 of 4").
- Movies are unchanged.

## Capabilities

### New Capabilities
- `season-tracking`: per-season watched state for TV/anime series, the derived Ongoing status, review gating on full completion, and detection of newly aired seasons.

### Modified Capabilities
<!-- The my-list capability lives in the unarchived change add-list-statuses-folders, not openspec/specs, so it cannot be modified by delta here. Its "one status per saved title" and "review for watched titles" rules are extended by season-tracking for series. -->

## Impact

- `src/lib/watchlist.svelte.ts`: `Status` gains `ongoing`; list docs gain `seasons` and `totalSeasons`; new season setters.
- `src/lib/server/tmdb.ts`: details expose the aired season list; a cheap aired-season-count lookup.
- New API route for season counts (used by My List refresh).
- `ListSheet.svelte`: season checklist and "full show" action for series; review gated.
- `ListGrid.svelte`: Ongoing chip, progress and "New season" labels.
- `firestore.rules`: allow `ongoing`, validate `seasons` / `totalSeasons`, allow `seasons` on reviews. Must be republished in the Firebase console.
- `src/lib/merge.ts` (list merge on sign-in): carry the new fields.
