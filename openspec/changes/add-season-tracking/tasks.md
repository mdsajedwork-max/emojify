## 1. Data and rules

- [x] 1.1 Return the aired season list from `details()` in `tmdb.ts` (season > 0, `air_date <= today`, episodes > 0) and verify on a known show (e.g. a 4-season show) that the title page data has 4 seasons
- [x] 1.2 Add `GET /api/seasons?ids=` returning `{ id: airedCount }` (max 50 ids, 502 on TMDB failure) and verify with curl against the dev server
- [x] 1.3 Extend `Status` with `ongoing`, `Saved` with `seasons`, `totalSeasons`, `newSeason`, and `toSaved` defaults; verify `npm run check` passes
- [ ] 1.4 Update `firestore.rules`: `ongoing` status, `seasons` list of ints (≤ 100), `totalSeasons` int, `newSeason` bool, review `seasons` int; verify in the rules playground or emulator that a valid ongoing write passes and a bad `seasons` value is refused
- [x] 1.5 Carry `seasons`, `totalSeasons`, `newSeason` through `merge.ts` and add a case to `merge.check.ts`; verify the check passes

## 2. Season writes

- [x] 2.1 Add `setSeasons(t, seasons, total)` in `watchlist.svelte.ts` that recomputes status (none → planning, some → ongoing, all → watched, dropped stays dropped), clears `newSeason` when complete, and adds the title if unsaved; verify with an assert-based check covering the four outcomes
- [x] 2.2 Make `setStatus` for series: Watched fills all aired seasons, Planning clears them, Dropped keeps them, Ongoing is never accepted; verify with the same check
- [ ] 2.3 Save `seasons` (aired count) on the review doc when reviewing a series; keep the review when status moves to Ongoing; verify the review doc has `seasons` after saving

## 3. Options sheet

- [x] 3.1 In `ListSheet.svelte`, for tv titles make Watched open a season list (aired seasons tickable, unaired greyed, specials last, "All seasons" toggle); all ticked → save and review, some → save as Ongoing; verify on a phone-width preview that the save button reads "Watched · Review ›" for all and "Save · S4 of 5" for some
- [x] 3.2 Hide the Ongoing option from the status buttons and gate the review form to Watched; show an existing review read-only with "reviewed at S<n>" while Ongoing; verify by unticking a season on a reviewed show

## 4. My List

- [x] 4.1 Add the Ongoing chip with count and the "S<x> of <y>" progress label on series cards in `ListGrid.svelte`; verify the chip filters correctly
- [ ] 4.2 On My List open, call `/api/seasons` for Watched/Ongoing series, and where aired > `totalSeasons` write the new total, status `ongoing` and `newSeason: true` (Watched series with no `seasons` get all aired seasons filled in first); show a "New season" tag; verify by editing a doc's `totalSeasons` down by one in the console and reloading
- [ ] 4.3 Verify another user's public list shows Ongoing and progress the same way

## 5. Release

- [ ] 5.1 Run `npm run check` and a signed-in click-through (tick, untick, full show, drop, planning, review, new-season) — needs the user signed in, and the updated `firestore.rules` published in the Firebase console
