## Context

See proposal.md for why. The facts that shape the approach:

- **Season check:** `checkSeasons()` in `watchlist.svelte.ts` runs from My List's `$effect`, guarded only by an in-memory `checkedFor` (resets on every reload). It sends `/api/seasons?ids=` in chunks of 50. The server calls `tvSeasons(id)` (TMDB `/tv/{id}`, cached 60 min per server instance) for each id and returns aired counts. TMDB's `/tv/{id}` response already includes `status` ("Returning Series", "Ended", "Canceled", "In Production", ...), so ended detection costs no extra call.
- **List items:** written with `fresh(t)` (no genres). The Firestore list rule (`validItem`) checks known fields but has no key allowlist, so new optional fields need no rule change.
- **Folder page genres:** `my-list/[f]/+page.svelte` keeps a per-device `localStorage` map and fetches missing ones from `/api/genres` (one TMDB detail call per title, server-cached).
- **AI picks:** `aipicks.ts` calls Gemini once, then `resolve()` in `taste.ts` searches each suggestion via `/api/search?q=&type=` in batches of 6 from the browser.
- **Toggle:** `ds/controls/Toggle.svelte` wraps `<sakuga-toggle>` and loads `toggle.js` (506 KB). It is used 4 times: `ListGrid` (section public switch) and `AccountSheet` (3 preferences), all with `label`, `bind:checked` and an optional `onchange(v)`.
- **Other sessions** are working in this folder (`speed-up-initial-load`, `add-guide-ai-builder`, ...). `list.svelte.ts` was already split out of `watchlist.svelte.ts` by `speed-up-initial-load`.

## Goals / Non-Goals

**Goals:**
- Cut the season check to at most one run a day, without the lookups for ended shows.
- One browser request per AI run for the TMDB lookups, and no repeat Gemini call for an identical same-day request.
- Remove the 506 KB toggle script and everything only `/ds` uses from the app.
- Remove dead code and leftover emoji UI without changing any behaviour users rely on.

**Non-Goals:**
- Converting legacy data or removing `fillStatus` / `catchUp` / the old review field.
- A shared server cache (KV) for TMDB, or changing server-side TTLs.
- Redesigning `/ds`. It stays as a page showing the components that remain.

## Decisions

### 1. Daily check: a per-account `localStorage` date, recorded only on success
Key `emojify:seasons:<uid>` = local `YYYY-MM-DD`, set after the whole check succeeds. The in-memory `checkedFor` guard stays for the same visit.
*Alternative:* store the date in Firestore (cross-device). Rejected: an extra read and write for a check that is cheap to repeat once per device per day.

### 2. Ended shows: the server returns status, the client stores `ended: true`
`/api/seasons?ids=` returns `{ "<id>": { aired: number, ended: boolean } }`. `ended` is true for `Ended` or `Canceled`. `tvSeasons` gains a sibling that returns both from the same cached `/tv/{id}` response. The client skips items with `ended === true` when building the id list, and writes `ended: true` in the same batch that catches up seasons.
*Edge case:* a show marked ended that gets revived. It would never be re-checked automatically. Mitigation: opening the title page (which loads fresh details) clears `ended` if its status is no longer ended. That is cheap because the title page already has the data.
*Compatibility:* during a deploy, an old client may get the new response shape. The client is deployed together with the server (one Vercel deploy), and the old in-memory app reloads on version change. The new client accepts a bare number too, so a cached old-shape response still works.

### 3. Genres: saved on add when the caller has them
`setStatus` / `saveProgress` add `genres` to `fresh(t)` when `t` has a `genres` array (the title page's `Details` does; poster rows don't). The folder page reads `item.genres ?? localCache[key]`, then fetches only what's still missing. No backfill writes: older items keep using the device cache, so there are no mass Firestore writes.

### 4. One AI lookup request: `POST /api/search/resolve`
Body: `{ picks: [{ name, type, year? }] }` (at most 30). The server runs the same per-kind searches as today (`category.search`) in parallel through the cached `tmdb()` client, and returns `Title[][]` in input order. `resolve()` in `taste.ts` keeps its matching rules but takes a batch search function. The browser makes one call; the TMDB call count stays the same but each one is server-cached.
*Alternative:* keep GET with a long query string. Rejected: names contain commas and quotes, and long URLs hurt CDN caching anyway. POST responses are not CDN-cached, which is fine because each AI answer is unique.

### 5. AI answer cache: `localStorage`, keyed by a hash of the request and the list
Key = `emojify:ai:<uid>:<hash>`, where `hash` covers mood (trimmed and lower-cased), sorted kinds, filters, and a list signature: sorted `type-id:status:rating` of every item. Value = `{ day, taste, picks }`. Only today's entries are read; on each write, entries from other days are deleted so storage stays small. Errors are never stored. The home hero keeps its own daily key, unchanged.
*Alternative:* `sessionStorage`. Rejected: the requirement is the rest of the day, across reloads.

### 6. Native toggle: `<input type="checkbox" role="switch">` with CSS
`Toggle.svelte` keeps its props (`checked` bindable, `onchange`, `label`, `...rest`) and renders a `<label>` with a visually styled checkbox (track and knob in the paper style, a squash on press via CSS). No script loads. `role="switch"` plus the native checkbox gives keyboard support and correct screen-reader announcements.
*Alternative:* strip the inline image from `toggle.js`. Rejected: it still carries a 45 KB copy of the engine for one switch.

### 7. Showcase-only controls deleted, not tree-shaken
Card, Checkbox, EmojiTile, FieldError, Input, Nav, Radio, Rating, Slider and Tabs and their scripts are removed from `ds/index.ts`, the repo, and `/ds`. `Modal`'s `FOCUSABLE` selector drops the `sakuga-*` tags. `app.d.ts` drops their element typings. `button.js` and `tooltip.js` are removed too if nothing outside `/ds` uses them (grep shows nothing does today). `toast.js` stays.

### 8. Phosphor icons → paper icons and inline SVG
Caret arrows and the star in `HeroCarousel` / `PosterRow` become small inline SVGs (or the existing paper `star`), and sign-out in `AccountSheet` becomes an inline SVG. Then `phosphor-svelte` is removed from `package.json`.

### 9. Ratings as numbers in badges
`badgeOf()` returns `{ text, rating? }` instead of a joined string ending in an emoji, and `PosterRow` renders `RatingFace` from `rating`. `RATINGS` stays only as the source of the review count (10) and the face order; `ListSheet`'s `{#each RATINGS}` becomes `{#each {length: 10}}`.

### 10. Season sync module
New `src/lib/season-sync.ts` holds `checkSeasons`, `episodePatch`, `airedEpisodes` and `savedEpisodes`. `watchlist.svelte.ts` re-exports what callers import today, so imports don't change. Shared `ms` / `changed` move into `list.svelte.ts` and are used by `taste.ts` and `HomeHero`.

## Risks / Trade-offs

- **[Another session edits the same files]** → Do the work in small, separately verifiable tasks, re-read each file before editing, and leave files owned by in-flight guide changes (`GuideBuilder`, `franchise*`) untouched except for the shared icon swap.
- **[Native toggle looks different]** → Compare screenshots of the Account sheet and the section editor before and after, in both effects-on and reduced-motion modes.
- **[AI cache shows stale picks after the user changes taste in other ways]** → The key includes every item's status and rating, so any list change makes a new call. A mood that is not exactly the same also misses.
- **[`ended` wrongly set]** → Only `Ended` and `Canceled` count, and the title page clears it.
- **[Removing a control another session just started using]** → Grep right before deleting. If something new uses one, keep that control.

## Migration Plan

One deploy, no data migration. Rollback is a redeploy of the previous build. `ended` and `genres` are optional and ignored by older code.
