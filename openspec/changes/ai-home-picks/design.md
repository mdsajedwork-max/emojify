## Context

See proposal.md (Why) and specs/ai-home-picks (requirements). Current code:

- **Home** (`src/routes/(app)/home/+page.server.ts`, `+page.svelte`):
  - The hero is awaited from TMDB trending.
  - `forYou`, `movies`, `tv` and `anime` stream in as `Section` promises (TMDB recommendations of trending #1, and popular lists).
- **`HomeHero.svelte`:** calls `aiPicks()` once a day per device. It caches the result in `localStorage` (`emojify:hero:<uid>`) and falls back to trending.
- **`ForYouRow.svelte`:**
  - Picks the newest list item with status `watched` and rating > 5, and shows `/api/similar` for it.
  - Before that loads, it shows the streamed fallback.
  - It's also used by `CategoryPage.svelte`, which stays unchanged.
- **`aipicks.ts` / `taste.ts`:**
  - `profile(list.items)` gives the grouped list text, and `prompt()` adds the curator instructions.
  - `SCHEMA` is `{ taste, picks[{ name, year, type, why }] }`.
  - `resolve()` runs a TMDB search per pick (6 at a time from the browser), keeping at most `PICKS_MAX = 12`.
- **Gemini** (`gemini.ts`): `ask(key, model, prompt, schema, opts)`. The key lives only in this browser (`aikey.svelte.ts`).
- **Firestore:**
  - `users/{uid}` and its subcollections are owner-only, rule by rule.
  - There's no `ai` subcollection or rule yet.
  - List items carry `review.rating` (1–10) and `updatedAt`.
- **`AccountSheet.svelte`:** has an "AI picks · this device" section (the key) and `Toggle` rows elsewhere.
- **`cleanup-and-trim-api-calls`** (0/18 done): plans `POST /api/search/resolve` (at most 30 picks) and same-day reuse of AI answers.

## Goals / Non-Goals

**Goals:**
- At most 1 daily Gemini call per account for the home page, plus 1 per qualifying review.
- Picks stored resolved (with posters and backdrops), so other devices render them with no TMDB or AI calls.
- Memory and outcomes computed by pure, check-script-tested functions.

**Non-Goals:**
- A server-side AI, or a shared key.
- Category pages.
- A "not for me" button.
- Tuning the model choice (it stays `pickModel`).

## Decisions

### 1. Data: four owner-only docs under `users/{uid}/ai/`
- `today`: `{ day: 'YYYY-MM-DD', madeAt, taste, hero: Title[], movie: Title[], tv: Title[], anime: Title[] }`
- `liked`: `{ from: { type, id, name }, at, items: Title[] }`
- `memory`: `{ notes: string, picks: Record[] }`. Each record is `{ key, name, place: 'hero'|'movie'|'tv'|'anime'|'liked', shownAt, outcome?: 'hit'|'miss', rating? }`. The newest 300 are kept.
- `settings`: `{ likedAi: boolean }`. A missing value means on.

Rule: `match /ai/{doc} { allow read, write: if isMe(uid); }` inside `users/{uid}`.

The person's local day decides `day`, as the hero does now (`toLocaleDateString('en-CA')`).
- *Alternative:* fields on the private `users/{uid}` doc. Rejected: that doc is read by the top bar and social code on every page, and these docs reach ~60 KB.
- *Alternative:* localStorage. Rejected: the picks would be per device and the memory would never travel between devices (see the spec).

### 2. Who makes the daily call
The home page listens to `ai/today`. If its `day` isn't today, and this device has a key, the device makes the call and writes the doc. Two devices opening Home in the same second could both call. The second write simply replaces the first.
- `ponytail:` no cross-device lock. Add a `pending` claim field if double calls show up in practice.

The device remembers it tried today, so it attempts at most once per visit (spec: Fallbacks).

### 3. One prompt and schema for the whole page
`homePrompt(input)` is a new pure function in `taste.ts`. Its sections:
- ROLE
- TASTE NOTES (from memory; "none yet" on day one)
- LIST (existing `profile()`)
- HITS (last 15: name, place, rating)
- MISSES (last 15)
- ALREADY SUGGESTED (names of the last 80 records, not to repeat)
- TODAY (date, plus the last mood from the AI page, if any)
- RULES: no listed or suggested titles; each row only its kind; no title in two places; mix well-known and lesser-known; steer away from disliked, dropped and missed; the hero holds the strongest, most visual picks
- OUTPUT

The schema is `{ notes, taste, hero[12], movie[14], tv[14], anime[14] }`, each item `{ name, year, type, why }`. The model returns a few more picks than shown, so unmatched names don't leave a row short.

The NOTES instruction: "Rewrite your notes about this person: keep what their ratings confirm, correct what new ratings or misses contradict, add what's new. Plain facts about taste, at most 1,500 characters."

Call options: `{ temperature: 0.8, timeoutMs: 90_000 }`, with no search (picks come from the model's knowledge, and search would add latency and quota).
- *Alternative:* four calls, one per place. Rejected: 4× the quota, and duplicates across rows can't be prevented.

### 4. Resolve: one batched request, deduped across places
This uses `POST /api/search/resolve` from `cleanup-and-trim-api-calls`, with its cap raised from 30 to 60. If that change hasn't landed, its endpoint task is done here first.

`resolveHome(answer, saved)` (pure, with an injected search) matches every place in one batch, then drops repeats:
- in the order hero, movie, tv, anime;
- titles already saved on the list;
- hero items without a backdrop.

It keeps 10 for the hero and 12 per row. A place with fewer than 3 is stored as empty, so it falls back.

### 5. Outcomes and memory: pure functions, updated at the daily run
`outcomes(records, listItems, now)` (pure):
- A record whose key is on the list becomes a `hit`, with `rating` if the item is reviewed.
- A record with no outcome whose `shownAt` is more than 7 days old becomes a `miss`.

It runs before each daily prompt. The daily write appends the new picks as records (`shownAt` = now) and trims to the newest 300. The "As you liked" call appends its picks with place `liked`. Both are written in the same `memory` update as the notes.

### 6. "As you liked" trigger: a list watcher, debounced
A small module, `liked.svelte.ts`, is started from the app layout, so reviews from any page count. It watches `list.items` for the newest item with `review.rating > 5` (by `updatedAt`), any status. When that item's key or `updatedAt` is newer than `ai/liked.at` and the setting is on, it waits 10 s (restarting on each newer review), then:
- asks `likedPrompt(title, rating, note, notes, profile)`, with schema `{ picks[16] }`;
- resolves the picks;
- writes `ai/liked` and the memory records.

Without a key on that device, it does nothing. In that case, and while the setting is off, `ForYouRow` keeps today's behavior for the newest liked title.

The row reads `ai/liked` when its `from` is the newest liked title. Otherwise it shows TMDB similar for that title.
- *Alternative:* hook `setStatus()` where reviews are saved. Rejected: reviews can also change from other devices and paths, and the watcher sees them all.

### 7. Home rows
- `HomeHero` reads `ai/today.hero` (its localStorage cache is removed).
- The Movies / TV Shows / Anime rows render `today.movie|tv|anime` when there are 3 or more, and the streamed TMDB `Section` otherwise. The row title stays the same and gets a "✨ For you" subtitle when it comes from AI. "See more" links stay.
- The server load is unchanged: it still streams the TMDB fallbacks, so the page is never empty while the AI answer loads.

### 8. Settings toggle
`AccountSheet`'s AI section gets `<Toggle label="AI for As you liked">`, bound to `ai/settings.likedAi` (default on) and saved on change with a toast.
- It's shown only when the device has a key, since there's nothing to toggle without one.
- The section's "this device" label applies to the key only. The toggle line notes "all your devices".

## Risks / Trade-offs

- [The daily prompt is long: list + notes + history] → History is capped at 15 hits, 15 misses and 80 names; notes at 1,500 characters; `profile()` already caps the list.
- [Notes drift or hallucinate over time] → The notes instruction asks the model to correct them against ratings and misses each day, and the list is always sent alongside, as ground truth.
- [Rare double daily call across devices] → Accepted (Decision 2). The second answer just replaces the first.
- [A key on one device only] → Picks are made wherever the key is and shown everywhere. Keyless devices read the saved docs.
- [Lite model returns fewer than 14 matchable names for a row] → Fallback per place (fewer than 3), and the over-ask gives margin.
- [Firestore doc size] → `today` holds about 46 Title objects (~15 KB) and `memory` 300 short records (~40 KB). Both are well under 1 MiB.

## Migration Plan

1. Deploy the `firestore.rules` block before or with the app (`firebase deploy --only firestore:rules`).
2. Ship the app. The first home visit of the day creates `ai/today`; existing `emojify:hero:*` localStorage entries are ignored and removed.
3. Rollback: revert the app. The `ai/*` docs are harmless if left in place.
