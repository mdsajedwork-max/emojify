## Context

Season tracking stores progress on the list document `users/{owner}/list/tv-{id}`:
- `seasons` (watched season numbers)
- `totalSeasons` (aired seasons at last check)
- `status` (`planning` / `ongoing` / `watched` / `dropped`)
- `newSeason`

`setSeasons()` in `src/lib/watchlist.svelte.ts` writes them, using `seasonStatus()` from `src/lib/seasons.ts`. `checkSeasons()` catches up on newly aired seasons once per app open.

Seasons come from TMDB details (`Season { n, name, episodes, aired }`). TMDB's `/tv/{id}/season/{n}` gives each episode's `episode_number`, `name`, `air_date`, `runtime` and `overview`.

`owner` is the signed-in account, or the linked owner (`add-linked-accounts`). The user has real progress saved and asked that it not be disturbed.

## Goals / Non-Goals

**Goals:**
- Episode ticks that stay in step with season ticks in both directions.
- Zero writes to existing data until the user touches that show.
- List loads stay as cheap as today.

**Non-Goals:**
- "Watched up to here" bulk ticking.
- Watch dates or rewatch counts.
- Episode reviews.
- Notifications.

## Decisions

1. **Episodes live in their own document: `users/{owner}/episodes/tv-{id}` = `{ s: { "<season>": number[] }, updatedAt }`.**
   - List documents stay the same size and shape, and My List's listener isn't affected.
   - The document is only read on the show's page, and when ticking seasons from My List.
   - Alternative: a field on the list document. Rejected, because it adds weight to every list load (long anime can have 1000+ episodes) and rewrites the title on every tick.

2. **`seasons` on the list document stays the source of truth for finished seasons. Episodes are kept consistent with it.**

   The pure rules live in `src/lib/episodes.ts`, with `episodes.check.ts`:
   - `shown(season, saved, seasonTicked, airedEps)`:
     - saved episodes if there are any
     - otherwise all aired episodes when the season is ticked (older ticks)
     - otherwise none
   - `toggle(...)` returns the new episode list for that season and whether the season is now finished: every aired episode is included, and season 0 never counts.
   - The client then calls the existing `seasonStatus()` with the new `seasons` set.

3. **Every change is one batch.** It covers the episodes document (`s.<n>` set to the full new array), the list document (`seasons`, `status`, `totalSeasons`, `updatedAt`, clearing `newEpisodes` when finished), and creating the list document when the title is new.
   - Whole arrays are written, not `arrayUnion`, because the season result depends on the full set.
   - Taps are applied in order on the client. With the live snapshot, a second tap builds on the first one's optimistic state.

4. **Season ticks write episodes too.**
   - `setSeasons()` gains the aired episode numbers of each newly ticked season, from one call: `/api/episodes?id=&season=1&season=2…`.
   - If that call fails, nothing is saved (spec: "Episodes can't be read").
   - Unticking a season sets `s.<n>` to `deleteField()`.
   - Seasons whose tick didn't change are left alone, so an older tick is never rewritten by an unrelated edit.

5. **Aired means `air_date <= today`.** Episodes with no date haven't aired. This matches `toSeasons()`.

6. **New episodes.** On the show page, and in `checkSeasons()` for shows where `episodes` exist, a ticked season whose saved list is missing an aired episode number is unticked. The status is recomputed and `newEpisodes: true` is set.
   - The `checkSeasons()` part only runs for shows with an episodes document, and those episodes come from the same cached season call.
   - **Ponytail:** My List checks a show only when it's opened, not every ongoing show on each app open. An app-open check can be added if a stale "Watched" becomes a real issue.

7. **Remove deletes the episodes document** in the same batch as the list and review documents.

8. **Linked accounts.**
   - `merge.ts` `Side` gains `episodes: Map<key, Doc>`. A winning title writes its episodes document, or deletes the owner's when the winner has none.
   - Rules use `canWrite(uid)` for `episodes`, like list, reviews and folders. Reads are owner or member only.

9. **Rules.**
   - `episodes/{item}`: read with `canWrite(uid)`; write with `canWrite(uid)`, `keys().hasOnly(['s','updatedAt'])`, `s is map`, and `s.size() <= 100`. A per-season array limit isn't expressible over map values in rules, so the client caps it at 5,000 episodes.
   - `validItem` gains `newEpisodes is bool`.
   - Document size: 100 seasons × 5,000 small integers stays well below 1 MB.

10. **Backup.** Claude saved a read-only JSON copy of your data to `backup/` from the signed-in app, so no in-app button is needed. Firestore's managed export needs the Blaze plan.

## Risks / Trade-offs

- **[Writing every aired episode on a season tick costs one TMDB call per season]** → One route call for all ticked seasons, cached by the CDN like the other TMDB routes. "Full show" on a 20-season show is one request.
- **[TMDB renumbers or removes episodes]** → Numbers that are no longer aired are ignored in counts but kept in storage. Completion only checks that every aired number is present.
- **[Two devices tick different episodes of the same season at the same moment]** → Last write wins for that season's array. This is rare for one person, and acceptable.
- **[Older ticks never get the new-episodes check]** → This is deliberate, because writing to old data is what the user asked to avoid. The check starts once the season has saved episodes.
- **[Depends on unpublished rules from two in-flight changes]** → The rules are published once, with all three changes' blocks, after the user confirms.

## Migration Plan

1. Back up your data (done: `backup/emojify-2026-12-06.json`).
2. Publish the rules.
3. Deploy.

There is no data migration.

Rollback: redeploy the previous build. Episodes documents are then ignored, and list documents are still valid, because the only new field (`newEpisodes`) is optional.
