## 1. Picks with mentions

- [x] 1.1 Add a `Mention` type and a `mentions` argument to `aiPicks` / `aiPicksToday` in `src/lib/aipicks.ts`; verify `npm run check` passes and calls without mentions are unchanged
- [x] 1.2 Add the mentioned-titles block to the prompt and drop mentioned titles from the answer; verify by logging the prompt for "like @X but sadder" and seeing X named with year and kind
- [x] 1.3 Include sorted mention ids in the day-cache key; verify two requests with the same text but different mentioned ids get different keys

## 2. @ input

- [x] 2.1 Track mention ranges on the mood input, shifting them on edits and dropping one when the edit cuts into it; verify that Backspace after a mention removes the whole mention
- [x] 2.2 Add the highlight layer behind the input, with mentions drawn blue and aligned to the typed text; verify on a 375px-wide screen that the blue text lines up while typing and scrolling
- [x] 2.3 Add the `@` dropdown: own-list matches first, then debounced `/api/search`, at most 8 rows with poster, name, year and kind; closes with Escape or when the `@` is deleted; verify it opens on `@` and filters while typing
- [x] 2.4 Picking a row inserts the mention and puts the cursor after it; at 3 mentions no dropdown opens and a short note shows; verify both
- [x] 2.5 Pass the mentions into `go()` / `aiPicksToday`, and clear them on "New mood"; verify that picks for "like @Your Name but sadder" don't include Your Name

## 3. Check

- [x] 3.1 Run `npm run check` with 0 errors, and confirm that mood-only requests (no `@`) still work as before
