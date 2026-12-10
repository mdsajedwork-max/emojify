## 1. Foundation

- [x] 1.1 Add `match /ai/{doc} { allow read, write: if isMe(uid); }` inside `users/{uid}` in `firestore.rules` and deploy it (`firebase deploy --only firestore:rules`). Verify in dev that the signed-in user can read and write `users/{me}/ai/settings` and that a read of another uid's `ai/today` is refused
- [x] 1.2 Batched lookup: if `POST /api/search/resolve` from `cleanup-and-trim-api-calls` isn't built yet, build it here (body `{ picks: [{ name, type, year? }] }`, at most 60, returns `Title[][]` in order through the cached `tmdb()` client); otherwise raise its cap to 60. Make `resolve()` in `taste.ts` take a batch search. Verify with a `taste.check.ts` case using a stub batch search, and in dev that one AI picks run sends a single resolve request

## 2. Pure logic (prompts, resolve, memory)

- [x] 2.1 In `taste.ts`, add `homePrompt(input)` (sections: role, taste notes, list, hits, misses, already suggested, today/mood, rules, output with the notes instruction) and `HOME_SCHEMA` (`{ notes, taste, hero, movie, tv, anime }`, each item `{ name, year, type, why }`), plus `likedPrompt(...)` and `LIKED_SCHEMA` (`{ picks }`). Verify with `taste.check.ts` cases: every section present, notes cut to 1,500, hits and misses capped at 15, already-suggested capped at 80
- [x] 2.2 Add pure `resolveHome(answer, search, saved)`: one batch, dedupe across places in hero → movie → tv → anime order, drop saved titles and backdrop-less hero items, keep 10 / 12 / 12 / 12, and return an empty place when fewer than 3 survive. Verify with `taste.check.ts` cases for duplicates across rows, saved titles, kind mismatch and the under-3 rule
- [x] 2.3 Add pure `outcomes(records, listItems, now)` and `appendRecords(records, picks, place, now)` (trims to the newest 300). Verify with `taste.check.ts` cases: added and rated becomes a hit with its rating, older than 7 days and not added becomes a miss, newer than 7 days stays open, trim keeps the newest

## 3. Daily home picks

- [ ] 3.1 Add `src/lib/homeai.svelte.ts`: live `ai/today`, `ai/memory` and `ai/settings` for the signed-in user. `ensureToday()` runs once per visit when `day` isn't today and a key exists. It updates outcomes, asks Gemini with `homePrompt` (`temperature: 0.8, timeoutMs: 90_000`), runs `resolveHome`, and writes `ai/today` plus `ai/memory` (refined notes, new records). Verify in dev with a real key (user): the first Home visit writes `ai/today` with `day` = today, and a reload makes no Gemini request
- [x] 3.2 Switch `HomeHero.svelte` to `ai/today.hero` (≥ 3 items, else trending) and remove its localStorage cache, clearing old `emojify:hero:*` keys. Verify in dev that without a key the hero shows trending and makes no Gemini request
- [x] 3.3 On `home/+page.svelte`, make the Movies, TV Shows and Anime rows use `ai/today.movie|tv|anime` when there are 3 or more (subtitle "✨ For you"), and the streamed TMDB section otherwise, keeping their "see more" links. Verify in dev that the rows show the saved picks with no title repeated across the hero and rows, and fall back to popular without a key

## 4. "As you liked"

- [ ] 4.1 Add `src/lib/liked.svelte.ts`, started from the app layout. It watches `list.items` for the newest item with `review.rating > 5`, debounces 10 s, and then (setting on, key present, newer than `ai/liked.at`) asks `likedPrompt`, resolves, and writes `ai/liked` and memory records. Verify in dev with a real key (user): rating a title 8 updates `ai/liked` once, rating 4 changes nothing, three quick reviews make one request
- [x] 4.2 Update `ForYouRow.svelte` on Home to show `ai/liked.items` as "As you liked <title>" when `ai/liked.from` is the newest liked title and the setting is on; otherwise keep today's TMDB similar behavior. Leave the category pages unchanged. Verify in dev that with the setting off the row shows TMDB similar titles for the newest review above 5

## 5. Settings toggle

- [x] 5.1 In `AccountSheet.svelte`'s AI section, add an "AI for As you liked" `Toggle` (shown when the device has a key) bound to `ai/settings.likedAi` (missing = on), saved on change with a toast and noted as applying to all devices. Verify in dev that turning it off writes `likedAi: false`, a review above 5 then makes no Gemini request, and turning it on makes no request by itself

## 6. Check and ship

- [x] 6.1 Run `node src/lib/taste.check.ts`, the other check scripts, and `npx svelte-check --threshold error`; all must pass. Verify `openspec validate ai-home-picks --strict` passes
- [ ] 6.2 End to end with a real key (user): over two days, confirm day 2's request includes day 1's notes and lists added picks as hits, and that a second device shows the same picks with no Gemini request. Note the daily call's duration here

## Notes

- 2.x logic lives in `src/lib/home-ai.ts` with `src/lib/home-ai.check.ts` instead of growing `taste.ts`; `taste.ts` now exports `kindOfTitle`.
- 1.2: `/api/search/resolve` already existed (cleanup change); its cap was raised to 60 and `lookup` / `suggest` are exported from `aipicks.ts`.
- Verified in dev with temporary docs (deleted after): own `ai/*` read/write allowed and another uid's read refused; the hero and the three rows switch to saved picks with "✨ For you" and keep "See all"; "As you liked" shows AI picks with the setting on and TMDB similar with it off; no key shows trending and popular.
- "As you liked" only reacts to reviews saved after the app opened (an old review never fires a call on load).
- 3.1 / 4.1 / 6.2 need a real Gemini key: left for the user.
