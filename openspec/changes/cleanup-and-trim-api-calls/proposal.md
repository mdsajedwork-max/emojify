## Why

A code review found avoidable TMDB and Gemini traffic, a few very heavy downloads, and leftover code from earlier versions that still ships or runs. Opening My List calls TMDB once for every tracked show on each visit. Each AI run sends up to ~20 separate lookup requests from the phone. My List downloads a 506 KB script for a single toggle. None of this is needed, and it costs speed on phones as well as API quota.

## What Changes

**Fewer TMDB calls**
- The new-season check runs at most once a day per account (not on every My List open), and skips shows TMDB marks as ended or canceled. An ended show is remembered on its list item so it is never checked again.
- A title's genres are saved on its list item when it is added from a page that already knows them (the title page). The folder page uses those first, and only looks up titles that have none, as today (device cache, then `/api/genres`).

**Fewer AI round trips and repeat calls**
- AI picks resolve all suggested titles in one request to the server instead of one request per title.
- An AI answer is kept on the device for the rest of the day, keyed by mood, kinds, filters and the list. Running the same request again shows it without calling Gemini. The home hero reuses the same store.

**Lighter downloads**
- The `Toggle` control (`sakuga-vfx/toggle.js`, 506 KB, mostly an inline image) is replaced with a styled native checkbox switch that keeps the same props and look.
- The design-system controls used only by the `/ds` showcase (Card, Checkbox, EmojiTile, FieldError, Input, Nav, Radio, Rating, Slider, Tabs) are removed with their sakuga scripts, and `/ds` keeps only what the app uses. `Modal`'s focus selector drops their tags.
- The remaining Phosphor icons (arrows, star, sign-out) become inline SVG or paper icons, and `phosphor-svelte` is removed.

**Dead and legacy code removed**
- Unused code: `searchAll()`, `setReview()`, the unused `RATINGS` import on the title page, and needless exports.
- The temporary `?tapdebug` overlay in the root layout.
- Status emojis in `STATUSES` and the places that still show them (status empty state, the locked emoji picker in the built-in section editor). Paper icons are used instead.
- Ratings are passed to the poster badge as a number instead of being encoded as an emoji and decoded again.
- Remaining stray emojis next to paper icons (📺 in the Ongoing line, 🍿 / 🎬 in empty states and headers, ✏️ on "Edit titles") become paper icons.
- `backup/` is added to `.vercelignore` so the data export is no longer uploaded with each deploy.

**Code structure**
- The season sync (`checkSeasons`, `episodePatch`, episode fetches) moves out of `watchlist.svelte.ts` into its own module, and shared helpers (`ms` / `changed` timestamps) live in one place.

Not in this change: the legacy-data paths (`fillStatus` backfill, `catchUp` for shows watched before season tracking, the old review field on list items). They stay until old data has been converted; removing them early would break older lists. Also not here: page streaming, server caching and the Firestore lazy-load, which are covered by `fix-data-and-load-waste` and `speed-up-initial-load`.

## Capabilities

### New Capabilities
- `api-call-budget`: when the app may call TMDB and Gemini for list upkeep and AI picks: the daily season check, skipping ended shows, saved genres, a single lookup request per AI run, and same-day reuse of AI answers.
- `asset-weight`: limits on what a page downloads: no control script over 100 KB, no showcase-only controls or icon packages in the app bundle, and no leftover debug UI.

### Modified Capabilities
<!-- none: no specs are archived under openspec/specs/. -->

## Impact

- **List upkeep:** `src/lib/watchlist.svelte.ts` (season sync split out into a new `src/lib/season-sync.ts`), `src/routes/api/seasons/+server.ts` (returns ended status), `src/lib/server/tmdb.ts`, `src/lib/list.svelte.ts` (`Saved` gains `ended?` and `genres?`).
- **AI:** `src/lib/aipicks.ts`, `src/lib/taste.ts`, a batch lookup in `src/routes/api/search/+server.ts`, `src/lib/app/HomeHero.svelte`, `src/routes/(app)/ai/+page.svelte`.
- **UI:** `src/lib/ds/controls/Toggle.svelte`, `src/lib/ds/index.ts`, `src/lib/ds/Modal.svelte`, `src/routes/ds/+page.svelte`, `PosterRow`, `HeroCarousel`, `AccountSheet`, `ListGrid`, `ListSheet`, `PersonRow`, title, person, guide and profile pages, `src/routes/+layout.svelte`.
- **Removed:** `static/sakuga-vfx/{toggle,checkbox,input,radio,rating,slider,tabs,tooltip}.js` (`button.js` stays only if something still uses it), the `phosphor-svelte` dependency.
- **Firestore:** list items may carry `ended` (bool) and `genres` (list of strings). The current list rule has no key allowlist, so no rule change is needed.
- **Risk:** the native toggle must keep keyboard and screen-reader behaviour, and the Account and My List sheets must look the same.
