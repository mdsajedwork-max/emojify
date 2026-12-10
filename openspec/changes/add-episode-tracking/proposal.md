## Why

Season tracking (`add-season-tracking`) only knows whole seasons. You want to see each season's episodes on a show's page and tick them one by one, without disturbing the season progress you've already saved.

## What Changes

- **Episodes section on TV and anime-series pages.** A season picker, then each episode with its number, title, air date, runtime and a short summary. Episodes that haven't aired yet are shown but can't be ticked. Movies are unchanged.
- **Tick episodes.** Each aired episode can be marked watched or unwatched. Ticking an episode of a title that isn't saved adds it to My List.
- **Seasons and episodes stay in step, in both directions.**
  - Marking a season watched saves every aired episode in it as watched. Unmarking it clears them.
  - Ticking the last unwatched aired episode of a season marks the season watched.
  - Unticking any episode of a watched season unmarks that season.
  - The show's status then follows the existing season rules: none watched is Planning, some is Ongoing, all is Watched, and Dropped stays Dropped.
- **Existing tracking is not touched.** Nothing is migrated or backfilled. A season you ticked before this change shows all its episodes as watched without any write. Its episodes are saved only once you change one of them, or tick or untick that season again.
- **New episodes in a season you finished.** When a season you marked watched gets more aired episodes than you ticked, it goes back to unwatched, the show becomes Ongoing, and it's tagged "New episodes".
- **Specials** (season 0) can be ticked but, as today, don't count towards finishing the show.
- **Backup.** Before shipping, a read-only copy of your current list is saved to `backup/` in the project. There's no in-app button.
- **Linked accounts.** Episode progress is shared and merged along with its title (newest change wins).

## Capabilities

### New Capabilities
- `episode-tracking`: the episodes list on series pages, per-episode watched state, keeping season and episode state in step, the corner cases (unaired episodes, older season ticks, new episodes, specials, Dropped).

### Modified Capabilities
<!-- none archived: season-tracking (add-season-tracking) and linked-accounts (add-linked-accounts) are still in-flight changes. This change builds on both. -->

## Impact

- **Code:**
  - New `src/lib/episodes.ts`: pure season and episode rules, with a self-check.
  - `src/lib/watchlist.svelte.ts`: episode setters; season setters also write episodes.
  - `src/lib/server/tmdb.ts`: a season's episode list.
  - New route `src/routes/api/episodes/+server.ts`.
  - The title page gets an Episodes section.
  - `ListSheet.svelte`: season ticks write episodes.
  - `link.svelte.ts` and `merge.ts`: episodes are merged.
- **Firestore:**
  - New documents at `users/{uid}/episodes/{tv-id}`.
  - List documents are unchanged except for the existing `seasons`, `status` and `totalSeasons` fields, plus `newEpisodes`.
  - `firestore.rules` gets an `episodes` block and must be republished.
- **Data safety:** no migration and no backfill. Existing list documents keep their fields as they are until you change that show.
