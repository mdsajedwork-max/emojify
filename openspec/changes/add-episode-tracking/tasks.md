## 1. Backup first

- [x] 1.1 Claude saves a read-only JSON copy of your list, reviews, folders, follows and profile to `backup/emojify-2026-12-06.json` before any episode code ships (you chose this over an in-app button). Verify: the title count matches My List (5).

## 2. Episode data

- [x] 2.1 In `src/lib/server/tmdb.ts`, add `seasonEpisodes(id, n)`, returning `{ n, name, date, runtime, overview, aired }[]`. Add the route `src/routes/api/episodes/+server.ts`: `GET ?id=&season=…` (repeatable, up to 100) returns `{ [season]: Episode[] }`, with CDN cache, a 400 for bad input and a 502 when TMDB fails. Verify: curl a known show returns episodes and correct `aired` flags.
- [x] 2.2 Add pure `src/lib/episodes.ts` with `shown()`, `toggle()`, `seasonDone()` and `staleSeasons()` (new-episode detection), plus `episodes.check.ts` (node asserts) covering:
  - tick the last episode (season done)
  - untick in a done season
  - an older tick with no saved episodes (shows all; first edit writes the rest)
  - unaired episodes ignored
  - season 0 never counts
  - a renumbered or missing episode
  - a new episode unticks only seasons with saved episodes

  Verify: `node src/lib/episodes.check.ts` prints ok.

## 3. Saving

- [x] 3.1 In `watchlist.svelte.ts`, add `setEpisode(t, season, ep, on, seasonsMeta)`. It is one batch: the episodes doc `s.<n>`, plus the list doc `seasons`, `status` (via `seasonStatus`), `totalSeasons`, `updatedAt` and `newEpisodes`, creating the list doc when the title is new. Return whether the show just became Watched, so the review can be offered.
- [ ] 3.2 Extend `setSeasons()` to take the aired episodes of newly ticked seasons and write them in the same batch. Unticked seasons delete `s.<n>`, and unchanged seasons aren't touched. `ListSheet.svelte` fetches `/api/episodes` for the newly ticked seasons before saving, and a failure saves nothing and shows the error. Verify: ticking a season in the popup creates the episodes doc with every aired episode.
- [x] 3.3 `remove()` also deletes the episodes doc. Add `newEpisodes` to the list types and show a "🆕 New episodes" tag wherever "New season" shows.

## 4. Episodes section

- [ ] 4.1 On the title page (series only), add an Episodes section:
  - a season picker, with specials last, opening on the first unfinished season
  - an episode row with a checkbox, number, title, date, runtime and a summary that can be expanded
  - "Airs <date>" with no checkbox for unaired episodes
  - loading, error and retry states

  It reads the episodes doc live, and on load runs `staleSeasons()` and saves the new-episodes change when needed. Verify at 375px and on desktop, using only the keyboard.

## 5. Rules and linked accounts

- [ ] 5.1 Add the `episodes/{item}` block to `firestore.rules` (`canWrite`, `hasOnly(['s','updatedAt'])`, `s is map`, at most 100 seasons) and `newEpisodes is bool` in `validItem`. Publish after the user confirms, together with the pending rules from the linked-accounts change.
- [x] 5.2 `merge.ts` and `link.svelte.ts`: read and merge episodes docs with their title (the winner writes or deletes). Extend `merge.check.ts`. Verify: `node src/lib/merge.check.ts` prints ok.

## 6. End-to-end (your account, after a backup)

- [ ] 6.1 Open a show you ticked before this change. Check that all of its episodes show as watched, and that the Firestore console shows no new write for it.
- [ ] 6.2 Tick episodes up to the end of a season and check the season and status change. Then untick one in a watched show and check it becomes Ongoing. Tick a season from My List and check the episodes doc is written.
- [ ] 6.3 Remove and re-add a show, and check it has no episodes. Check that `svelte-check` passes.
