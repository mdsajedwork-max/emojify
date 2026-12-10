## 1. Prefs marker

- [x] 1.1 Add `picked: number` (default 0) and exported `PICK_VERSION = 1` to prefs in `src/lib/ds/motion.svelte.ts`, persisted with the other prefs. Verify: `npm run check` passes and old saved prefs read as `picked: 0`.

## 2. Preview assets

- [x] 2.1 Capture phone (375x812) home-page screenshots for Anime, Emojify light and Emojify dark into `static/onboarding/{anime,emojify-light,emojify-dark}.webp`. Verify: the three files exist and open.

## 3. Picker

- [x] 3.1 Create `src/lib/app/ThemePicker.svelte`: neutral full-screen page, Anime/Emojify options (Emojify preselected), phone-framed preview, Light/Dark toggle only for Emojify (initially the device scheme), preloads all three images. Verify: `npm run check` passes.
- [x] 3.2 Confirm writes `prefs.theme`, `prefs.mode` (`light`/`dark`) and `prefs.picked = PICK_VERSION`; selecting before Confirm does not touch prefs. Verify: review of the handler.

## 4. Gate

- [x] 4.1 In `src/routes/+layout.svelte`, render `ThemePicker` instead of the page while `prefs.picked < PICK_VERSION`. Verify: with `emojify:prefs` cleared, any URL shows the picker; after Confirm the requested page shows in the chosen theme and a reload skips the picker.
- [x] 4.2 Update the `app.html` boot script to show the neutral dark skeleton when `picked` is missing or old. Verify: no app skeleton flash before the picker in a cleared browser.
