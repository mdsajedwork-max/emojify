## Context

A list doc (`users/{uid}/list/{type-id}`) holds one `status` (`planning | watched | dropped`), `folders`, and title fields. Reviews live in `users/{uid}/reviews/{type-id}` (`rating`, `note`, `updatedAt`). Other users read lists and filter by `status`, and `merge.ts` combines lists on sign-in. TMDB details are fetched server-side and cached; `details()` already reads `number_of_seasons` but drops the season list.

## Goals / Non-Goals

**Goals:** per-season ticks, a stored Ongoing status, review gating, and new-season detection that is cheap enough to run on every My List open.

**Non-Goals:** episode-level tracking; notifications or push about new seasons; season tracking for movies or collections.

## Decisions

**1. Store `ongoing` as a real status, computed on every write.**
List doc gains `seasons: number[]` (watched season numbers, no 0) and `totalSeasons: number` (aired, non-special count at last check). Each season write recomputes `status` from these and saves both in the same update.
*Why:* other people's lists, the chips and `merge.ts` already work off `status`, so they get Ongoing for free with no client-side derivation. *Alternative:* derive Ongoing at read time from `seasons` — rejected, because every reader (public list, counts, filters) would have to repeat the logic.

**2. "Aired" means `air_date <= today` and `episode_count > 0`, season_number > 0.**
TMDB's `number_of_seasons` counts announced seasons, which would make a finished show look Ongoing before the new season exists. `details()` returns `seasons: { n, name, episodes, aired }[]`; the sheet lists aired seasons and greys out the rest.

**3. New-season check: one batched endpoint, run once per My List open.**
`GET /api/seasons?ids=1,2,3` returns `{ [tvId]: airedCount }` from the server-side TMDB cache. The client sends only its `watched`/`ongoing` tv items. When `aired > totalSeasons`, it writes `totalSeasons` and `status: 'ongoing'` (or keeps `ongoing`). The same write sets `newSeason: true`; the card shows a "New season" tag while it is set, and it is cleared when the show is Watched again.
*Alternative:* a scheduled server job — rejected, because there is no backend store of all users' lists to scan, and it would need admin credentials.

**4. Reviews keep a `seasons` number.**
The review doc gains `seasons: int` (the `totalSeasons` when it was written). The review is kept when a show moves back to Ongoing; the sheet shows it read-only with "reviewed at S4" until the show is Watched again. Unticking a season by hand also keeps the review (same rule; nothing is deleted without the user choosing Planning).
*Proposed default:* the user didn't answer "keep or hide on manual untick", so the change keeps the review in both cases. It's easy to change later, since it's a UI rule only.

**5. Planning clears seasons; Dropped keeps them.**
Matches the existing rule that leaving Watched drops the review, except reviews are now kept on Ongoing.

## Risks / Trade-offs

- [Existing Watched series have no `seasons`] → on first read, treat a Watched series with no `seasons` as all aired seasons watched (fill them in during the first season check).
- [Firestore rules not republished] → saving `ongoing` fails with permission-denied. Mitigation: a task to update rules, and the release note tells the user to publish.
- [Many shows → long `ids` query] → chunk at 50 ids per request; TMDB cache keeps the cost low.
- [TMDB air dates are sometimes wrong or missing] → a season with no `air_date` counts as not aired.

## Migration Plan

Additive fields only. Old clients ignore `seasons` and `ongoing` items still display (unknown status falls back to Planning in `toSaved`, so a stale tab shows Ongoing shows as Planning until reload). Rollback: revert the code; stored `ongoing` docs would read as Planning.
