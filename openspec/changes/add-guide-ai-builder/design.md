## Context

See proposal.md (Why) and specs/guide-ai-builder for the required behavior. Current state, from the code of the in-flight `add-franchise-guide` change:

- `franchises/{id}` documents are written only by the server (`src/lib/server/franchise-store.ts`, Admin SDK, transactions). Ids are `c<collectionId>` (TMDB) and `a-<slug of norm(name)>` (AI).
- `src/lib/server/franchise.ts` is pure: `parse` (max 80 candidates), `match(raw, searchTitles)` (`sameTitle`, 6 at a time, `from: 'ai'`), `merge(existing, incoming, uid)` (keeps existing, dedupes, at most 50 new / 300 total, TMDB items first when capped, sorted by date). `franchise.check.ts` covers it.
- `build(name, uid, suggestions)` creates `a-<slug>` **or silently merges into it** if it exists. The device side (`src/lib/franchise.ts`) calls `suggest(name, [])`, using the name only.
- Refresh: `claim` (3-min lock, 24 h manual / 30 d auto cooldown) → device `suggest(claimed.name, known titles)` → `refresh` (match + re-read collections + merge, in a transaction holding the claim).
- `/api/search` returns `Title[]` for the app's search overlay (movies, TV, anime). `searchTitles(q, type)` returns `Part` (Title + full `date`).
- UI: `GuidesTab.svelte` (search, results, empty state with "Build with AI"), `GuideCheck.svelte` (check button and cooldown), guide page `routes/(app)/guide/[id]/+page.svelte`. `Modal` (sheet variant) exists in the design system.

## Goals / Non-Goals

**Goals:**
- One form, used three ways: new guide, add to a guide, and from an empty search.
- Nothing is written before the user confirms. On save, the server re-checks everything (same trust model as add-franchise-guide: no client-supplied ids are trusted except the example title, which is verified by id).
- The saved description makes future refreshes better without changing their flow.

**Non-Goals:**
- Server-side Gemini calls. Keys stay on devices.
- Editing or removing existing titles, or renaming guides.
- Keeping preview state across reloads.

## Decisions

### 1. Two-step flow: preview (no write) then save (re-match + write)
- `POST /api/franchise/preview { suggestions, guideId? }` → `{ found: Item[], missing: number, already: string[] }`. It runs `match()` only. With `guideId`, it also returns which found keys are already in that guide. No claim, no write. Sign-in required (`verifyUser`).
- Save sends back the **kept titles as candidates** (`{ name, year, type }` taken from the preview's matched TMDB titles), and the server runs `match()` again. Re-matching costs nothing extra in practice (the `tmdb()` cache holds the searches from the preview), and it keeps "the server never trusts client ids" true.
- *Alternative:* sign the preview result (HMAC) and accept signed ids on save. Rejected: it adds a secret and expiry handling for no user-visible gain.

### 2. Example title is verified by id and stored as `from: 'user'`
The form sends `start: { type, id }` (from the title picker, which uses `/api/search`). On save, the server fetches `/${type}/${id}` through `tmdb()` (`DAY` TTL, the same cache key `genresOf` uses) and maps it to a `Part`, refusing with 400 if it doesn't exist. `Item.from` gains `'user'`. `merge` already treats any non-`'ai'` item as kept-first, so the example title survives the caps. It records `by: uid` like AI items. The guide stores `startedFrom: '<type>-<id>'`.

### 3. Create never merges silently. Duplicates are found by example title
- `POST /api/franchise/build { name, about, start, suggestions }`: the transaction refuses with 409 `{ message, existingId }` if `a-<slug>` exists. Otherwise it creates the guide with `about`, `aboutBy`, `aboutAt`, `startedFrom`, `cover` = example title's backdrop, `checkedAt = now`.
- Duplicate lookup: `GET /api/franchise/containing?type=&id=` → guides whose `keys` array contains `<type>-<id>`. Add a `keys: string[]` field (all item keys) maintained on every write, so this is one `array-contains` query. Existing documents get `keys` on their next write. A one-off backfill script covers the few stored now (task).
- *Alternative:* scan the 100 guides on the device. Rejected: the Guides tab may not have loaded, and it doesn't scale.

### 4. "Add titles with AI" merges without the cooldown, but respects the lock
`POST /api/franchise/[id]/add { about, suggestions }`: re-match, then in one transaction refuse with 409 if a live claim belongs to someone else, then `merge`, write `items`, `keys`, `count`, `updatedAt`, and `about` / `aboutBy` / `aboutAt` when `about` changed. It does **not** touch `checkedAt` (the monthly check still runs on schedule) and needs no claim of its own: the Gemini call already happened before preview, and the write is a single transaction.
- *Why no cooldown?* Every addition is previewed by a person and re-checked by the server. The 50-per-run and 300-total caps bound it.

### 5. Prompt built on the device from name + example title + description
`src/lib/franchise.ts`: `suggest({ name, about, start?, known })` →

> List the movies and TV series that belong to the franchise "{name}" One example title from it (not necessarily the first): "{start.name}" ({start.year}), a {movie|series}.. What the user wants: "{about}". {Already listed …}. Real titles only, with release year and "movie" or "tv". Up to 60.

`about` is cut to 500 characters and put inside quotes in the prompt. Refresh: `claim` now also returns `about` (and the example title's name and year when known), and `refresh()` passes them to `suggest`, which is how the saved description guides later refreshes.

### 6. One `GuideBuilder.svelte` sheet with three modes
Props: `mode: 'new' | 'add'`, `guide?` (for add), `name?` (prefill). Steps: **form** (name + title picker + description, or only description for add) → **asking** (spinner, cancellable) → **preview** (checkbox grid using the existing poster card styling; example title ticked and locked; "N not found"; "already in the guide" tags in add mode) → **saving**. Errors stay on the current step with a message. The title picker is a small inline search calling `/api/search?q=` (debounced 300 ms) that shows up to 8 results. A Modal `sheet` hosts it. Opened from: "+" in `GuidesTab` (new), the empty-state button (new, prefilled), and the guide page next to `GuideCheck` (add).

### 7. Data fields added to `franchises/{id}`
`about: string | null` (≤ 500), `aboutBy: uid | null`, `aboutAt: Timestamp | null`, `startedFrom: string | null`, `keys: string[]`. All optional for readers. `guides.svelte.ts` `toGuide` reads `about`, and the guide page shows it under the title.

## Risks / Trade-offs

- [A long preview hides a refresh that runs meanwhile] → the save is merged in a transaction, so nothing is lost. If a claim is live, the add is refused and can be retried (spec).
- [Bad descriptions steer future refreshes ("add every Marvel movie" on a Star Wars guide)] → refresh results still go through TMDB matching and the caps, `aboutBy` records who changed it, and only titles are ever added. Accepted for a small community, same stance as `by` on AI items.
- [Prompt injection through the description] → it only affects the AI's suggestion list on the author's own device. The server accepts nothing but TMDB-matched titles.
- [Re-match on save differs from the preview (TMDB search order changed)] → rare. The saved set can only be a subset of the preview, never new titles. The save reply returns `added`, and the sheet shows the real count.
- [Old documents lack `keys`] → the duplicate check misses them until their next write or the backfill. The backfill task runs right after deploy.

## Migration Plan

1. Deploy server changes (new endpoints, `keys` maintained on every write, `build` no longer merges).
2. Run the one-off backfill that sets `keys` on existing `franchises` documents (Admin SDK script in the scratchpad, not committed).
3. Ship the UI.

Rollback: hide the "+" button and "Add titles with AI". The extra fields are harmless.
