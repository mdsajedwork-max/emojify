## 1. Dead code and leftovers (no behaviour change)

- [x] 1.1 Remove the `?tapdebug` overlay (script, `<pre class="tapdbg">`, style) from `src/routes/+layout.svelte`. Verify that `npm run check` passes and that opening `/home?tapdebug` shows no overlay
- [x] 1.2 Delete `searchAll()` (`server/tmdb.ts`) and `setReview()` (`watchlist.svelte.ts`) and the unused `RATINGS` import on the title page. Drop `export` from helpers used only in their own file (`TmdbError`, `isFiltering`, `SORTS`, `kindOfTitle`, `splitGenres`, `dateOf`, `seasonDone`, `AI_MESSAGES`). Verify with `npm run check` and all `src/lib/*.check.ts` scripts passing
- [x] 1.3 Add `backup` to `.vercelignore`. Verify that `vercel deploy --prod` output no longer lists files from `backup/` (or that `vercel inspect` file count drops)

## 2. Lighter downloads

- [x] 2.1 Rewrite `src/lib/ds/controls/Toggle.svelte` as a native `<input type="checkbox" role="switch">` inside a `<label>`, keeping its props (`checked` bindable, `onchange`, `label`, rest) and the paper look in CSS (reduced motion: no transition). Verify in the browser that the section editor (My List) and the 3 Account sheet switches toggle and save, that Tab plus Space works, and that the network panel shows no `toggle.js`
- [x] 2.2 Grep for each of Card, Checkbox, EmojiTile, FieldError, Input, Nav, Radio, Rating, Slider, Tabs and `sakuga-button`/`sakuga-tooltip` outside `src/lib/ds` and `src/routes/ds`. Delete those still unused, plus their `static/sakuga-vfx/*.js`, `ds/index.ts` exports, `app.d.ts` typings and `/ds` sections, and drop their tags from `Modal`'s `FOCUSABLE`. Verify that `npm run check` passes, `/ds` renders, and `static/sakuga-vfx` holds only `toast.js` (plus anything still used)
- [x] 2.3 Replace the Phosphor icons in `HeroCarousel`, `PosterRow` and `AccountSheet` with inline SVG or paper icons, then remove `phosphor-svelte` from `package.json` and run `npm install`. Verify that `grep -r phosphor src` is empty, `npm run check` passes, and the carousel arrows, star ratings and sign-out button look right on Home and in the Account sheet

## 3. Paper icons instead of leftover emojis

- [x] 3.1 Remove `emoji` from `STATUSES` / `statusInfo` and update its users: the status empty state in `ListGrid` uses the status's paper icon, and the built-in section editor shows the paper icon instead of the disabled `EmojiPick` (custom folders keep `EmojiPick`). Verify that `npm run check` passes, an empty status section shows its icon, and editing Planning shows the pin icon with only the public switch
- [x] 3.2 Swap the remaining stray emojis for paper icons: 📺 in `ListSheet`'s Ongoing line, 🍿 in `ListGrid` / `my-list/[f]` empty states, `PersonRow` and the profile header, 🎬 on the person page, ✏️ on the guide page's "Edit titles". Verify visually on each page
- [x] 3.3 Make `badgeOf()` return `{ text, rating? }` and render `RatingFace` from the number in `PosterRow` (no `RATINGS.indexOf`). Replace `{#each RATINGS}` in `ListSheet` with a 1–10 loop. Verify that `npm run check` passes, and that a rated poster shows its face and the review sheet shows 10 faces in order

## 4. Code structure

- [x] 4.1 Move `checkSeasons`, `episodePatch`, `airedEpisodes` and `savedEpisodes` into `src/lib/season-sync.ts`, re-exported from `watchlist.svelte.ts` so callers don't change. Move the `ms` / `changed` timestamp helpers into `list.svelte.ts` and use them in `taste.ts` and `HomeHero.svelte`. Verify with `npm run check` and the `*.check.ts` scripts

## 5. Fewer TMDB calls

- [x] 5.1 Server: make `/api/seasons?ids=` return `{ id: { aired, ended } }` from the same cached `/tv/{id}` response (`ended` = status `Ended` or `Canceled`). Verify with `curl "localhost:5175/api/seasons?ids=1396,1399"` (Breaking Bad shows `ended: true`)
- [x] 5.2 Client: in `checkSeasons`, skip items with `ended: true`, accept both the old number shape and the new object, write `ended: true` in the catch-up batch, and record `emojify:seasons:<uid>` = today's date only after the whole check succeeds; skip the check when today's date is already recorded. Add `ended?: boolean` to `Saved`. Verify by adding a `seasons.check.ts` case for the shape parsing, then in the browser: open My List twice (one `/api/seasons` request in total), and confirm the request ids exclude an ended show after the first run
- [x] 5.3 Title page: when the loaded details say the show is not ended and the list item has `ended: true`, clear it. Verify by setting `ended: true` on a returning show's item, opening its title page, and checking the field is gone
- [x] 5.4 Save genres on add: when `setStatus` / `saveProgress` create an item from a title that has `genres`, include them. Add `genres?: string[]` to `Saved`. The folder page uses `item.genres` before its device cache and only fetches the rest. Verify that adding a title from its page stores `genres` (Firestore console or `list.items`), and that the folder page makes no `/api/genres` request for it

## 6. Fewer AI round trips and repeat calls

- [x] 6.1 Add `POST /api/search/resolve` taking `{ picks: [{ name, type, year? }] }` (max 30, validated) and returning results per pick in order, using the same per-kind searches as AI picks today. Verify with a `curl -X POST` of 3 picks returning 3 arrays
- [x] 6.2 Change `resolve()` in `taste.ts` to take a batch search, and point `aipicks.ts` at the new endpoint. Keep the matching rules (kind, year, saved filter, order). Verify that `taste.check.ts` still passes (update its fake search), and that one AI run in the browser shows a single `/api/search/resolve` request and the same kind of picks as before
- [x] 6.3 Add the same-day AI answer cache in `aipicks.ts` (key = uid plus a hash of mood, kinds, filters and the list signature; value `{ day, taste, picks }`; other days' entries pruned on write; errors not stored). The AI page uses it, and the home hero keeps its own daily key. Verify in the browser: run a mood twice (one Gemini request), then rate a title and run it again (a new Gemini request)

## 7. Ship

- [ ] 7.1 Run `npm run check`, all `*.check.ts` scripts and `vite build`. In `.svelte-kit/output/client`, confirm that no chunk contains `phosphor` and that the My List route loads no file over 100 KB from `sakuga-vfx`. Click through Home, a title, My List (edit a section, review a dropped title), AI picks and the Account sheet with no console errors, then deploy with `vercel deploy --prod --yes`
  - Blocked: the production deploy (`vercel deploy --prod --yes`) is not run, as you asked. Checks, build and bundle checks pass.
