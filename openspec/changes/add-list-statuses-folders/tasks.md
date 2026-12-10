## 1. Data layer

- [x] 1.1 In `src/lib/watchlist.svelte.ts`:
  - Add `status`, `review` and `folders` to the saved type, reading a missing status as `'planning'`.
  - Export the `RATINGS` emoji array (🤮 … 🤯).
  - Add `setStatus(t, status, review?)` (leaving Watched clears the review), `setReview(t, review | null)`, `remove(t)` and `toggleFolder(t, folderId)` (saves as planning if not already saved).

  Verify: `npx svelte-check` passes.
- [x] 1.2 Add folder state to the same module:
  - a live `folders` listener on `users/{uid}/folders` ordered by `createdAt`
  - `createFolder(name)`, which refuses when there are already 20 folders or the trimmed name is outside 1–40 characters
  - `renameFolder(id, name)`
  - `deleteFolder(id)`, a batched write that removes the id from member titles

  Verify: `svelte-check` passes.
- [x] 1.3 Update `listOf` in `src/lib/social.svelte.ts` to return status and review, with the same planning default. Verify: `svelte-check` passes.
- [x] 1.4 Delete `src/lib/watched.svelte.ts` and its imports. Verify: `grep -r watched.svelte src` finds nothing.

## 2. Firestore rules

- [x] 2.1 Update `firestore.rules`:
  - `list/{item}` validation for status, review and folders, per design decision 6
  - a new `folders/{id}` block (name 1–40 characters, owner writes, signed-in users read)
  - remove the `watched` block

  Verify: the file parses on the rules page in the Firebase console.
- [ ] 2.2 Publish the rules to project `emojify-d669a`, after the user confirms. Verify in the browser:
  - writing status `'finished'` and review `11` is rejected with permission-denied
  - a valid write succeeds

## 3. Detail page

- [x] 3.1 Replace the "Add to My List" and "Mark watched" buttons with one My List button whose label reflects the state (Add to My List / 📌 Planning / ✅ Watched + emoji / 🗑️ Dropped). Verify visually on `/title/tv/1396`.
- [x] 3.2 Build the options sheet (`Modal`):
  - three status rows with the current one marked
  - folder toggles and a "New folder" inline input
  - "Remove from My List" (only when the title is saved)

  Verify: each action updates the button and shows a toast.
- [x] 3.3 Review step, opened after picking Watched (and from "Edit review"):
  - 5×2 emoji radiogroup
  - optional note with `maxlength=500`
  - Save and Skip

  Verify: Watched + 🤩 + note persists after a reload, and switching to Dropped clears it.

## 4. My List page

- [x] 4.1 Remove the Watched tab, so the tabs are My List · Social. Verify: `?tab=watched` falls back to My List.
- [x] 4.2 Add the chip row (All · Planning · Watched · Dropped · folders · ＋ New) with `?f=` in the URL, filtering the grid and giving each chip an empty state. Verify: each chip shows only the matching titles.
- [x] 4.3 Add the review emoji badge on Watched posters in the grid. Verify visually.
- [ ] 4.4 Folder management on a folder chip: rename, delete (with confirm), and "Add titles", a picker of My List titles that toggles membership. Verify:
  - create, rename and delete work
  - deleting a folder keeps its titles

## 5. Public profile and final check

- [ ] 5.1 On `/u/[uid]`, show the status chips filter and review emoji on the other user's list. Verify with the second account `6Ad6vqvjnbdWwciNUvsIfGRIQfN2`.
- [ ] 5.2 Do a phone (375px) and laptop pass of the detail sheet, review picker and My List chips: no horizontal scroll, and the sheet is usable with the keyboard. Verify with screenshots.
