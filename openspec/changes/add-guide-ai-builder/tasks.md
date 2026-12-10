## 1. Server: data and pure helpers

- [x] 1.1 In `src/lib/server/franchise.ts`, add `'user'` to `Item.from` (kept first by `merge`, records `by`) and a `keysOf(items)` helper. Extend `src/lib/franchise.check.ts` to assert that a `'user'` item survives the caps and that `keysOf` lists every `type-id`. Verify with `node src/lib/franchise.check.ts`
- [x] 1.2 In `src/lib/server/tmdb.ts`, add `titleById(type, id)` → `Part | null` (cached `DAY`, null on 404). Verify with a dev call that a known movie and a known series return name, year, date and poster, and that a bad id returns null
- [x] 1.3 In `src/lib/server/franchise-store.ts`, write `keys` (from `keysOf`) on every create, refresh and merge, and read `about` in `claim` (returned with the name and starting title). Verify with `npm run check` and a manual refresh in dev that the document gains `keys`

## 2. Server: endpoints

- [x] 2.1 `POST /api/franchise/preview { suggestions, guideId? }` → `{ found, missing, already }` (match only, no write, sign-in required). Verify with a dev call that made-up names count in `missing` and no Firestore write happens
- [x] 2.2 Change `POST /api/franchise/build` to take `{ name, about, start, suggestions }`: verify `start` via `titleById` (400 if missing), re-match the suggestions, refuse with 409 `{ existingId }` if the slug exists, and otherwise create the guide with `about`, `aboutBy`, `aboutAt`, `startedFrom`, the starting title's backdrop as cover, and `keys`. Verify by dev calls that a duplicate name gets 409 and the document is unchanged
- [x] 2.3 `POST /api/franchise/[id]/add { about, suggestions }`: re-match, then in a transaction refuse with 409 if someone else holds a live claim, merge, and save `items`, `keys`, `count`, `updatedAt` and (if changed) `about` / `aboutBy` / `aboutAt`, leaving `checkedAt` untouched. Verify with a dev call that existing titles are kept, `checkedAt` doesn't change, and a held claim gets 409
- [x] 2.4 `GET /api/franchise/containing?type=&id=` → guides whose `keys` contains the title (id, name, cover). Verify that "Return of the Jedi" returns Star Wars Collection after the backfill

## 3. Device side

- [x] 3.1 In `src/lib/franchise.ts`, change `suggest` to take `{ name, about, start?, known }` (description in quotes, max 500), and add `preview()`, `create()`, `addTo()`, `containing()`. `refresh()` passes the claim's `about` and starting title. Verify in the network panel that a refresh of a guide with a description sends it to Gemini and no request to the app's server carries the key

## 4. UI

- [x] 4.1 Add `src/lib/app/GuideBuilder.svelte` (Modal sheet, modes `new` / `add`): form with name, title picker (inline `/api/search`, 300 ms debounce, 8 results) and description (500 limit), disabled "Ask AI" until complete, then asking, preview (ticked poster grid, starting title locked, "N not found", "already in the guide" tags), then saving, with errors kept on the current step. Verify in dev that cancel at every step saves nothing
- [x] 4.2 Duplicate handling in new mode: after picking the starting title, list containing guides with "Add to <guide>" (switches to add mode for it, keeps the description) and "Create a separate guide". On 409 from create, show a link to the existing guide. Verify both paths in dev with Star Wars Collection
- [x] 4.3 `GuidesTab.svelte`: a "+" button right of the search box (opens new mode prefilled with the search text, or the no-key hint), and the empty-state "Build with AI" opens the same sheet. Verify on desktop and mobile widths that the button sits beside the search box and opens the sheet
- [x] 4.4 Guide page: "Add titles with AI" next to the check button (add mode, prefilled with the saved description, or the no-key hint), and the saved description shown under the title. `guides.svelte.ts` reads `about`. Verify that adding the Star Wars series to Star Wars Collection keeps its 9 movies and shows the new series in release order

## 5. Rollout and end-to-end

- [ ] 5.1 Backfill `keys` on existing `franchises` documents with a one-off Admin SDK script kept in the scratchpad (not committed). Verify that every document has `keys` with a length equal to `count`
- [ ] 5.2 On a preview deployment: create a new guide from "+" (starting title + description), untick one title, confirm, then add titles to Star Wars Collection, and run "Check for new titles" on the new guide. Verify that the unticked title is absent, the description is shown and sent with the refresh, and no app-server request contains the Gemini key
