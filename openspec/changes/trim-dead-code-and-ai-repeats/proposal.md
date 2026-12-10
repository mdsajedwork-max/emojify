## Why

An audit of database reads, API calls, AI calls and unused code found a few low-risk savings: leftover files and styles from the Emojify account redesign, a 14 MB runtime file the voice model never loads, a "Will I like it?" answer that is asked again on every visit, and the AI orb redrawing about 60 times a second on every title page.

## What Changes

- **Dead code removed:** the unused `src/lib/app/AccountSheet.svelte` dispatcher, the empty `src/lib/index.ts`, the old Emojify section styles in `themes/anime/AccountSheet.svelte` that the redesigned list no longer uses, and the voice model runtime build that is never requested (`static/ort/ort-wasm-simd-threaded.wasm` and `.mjs`; the app loads the `asyncify` build).
- **"Will I like it?" kept for a day:** the answer is saved on the device per title and account for 24 hours, so reopening a title the next visit shows it without a new AI request. Mood answers stay unsaved; compare answers stay per visit.
- **AI orb idles:** when nobody is touching or speaking to it and it is not thinking, the orb draws at a low frame rate; it returns to full speed on touch, typing, voice or thinking.

## Capabilities

### New Capabilities
- `resource-budget`: limits on repeated AI requests and idle animation work, and keeping unused assets out of the deploy.

### Modified Capabilities
<!-- none -->

## Impact

- Code: `src/lib/fit.ts`, `src/lib/themes/emojify/AiOrb.svelte`, `src/lib/themes/anime/AccountSheet.svelte` (CSS only); deletes `src/lib/app/AccountSheet.svelte`, `src/lib/index.ts`, two files in `static/ort/`.
- No Firestore, rules or API changes. No data migration.
- Out of scope (separate change): merging reviews and statuses into the list documents, which would cut cold-start list reads by about two thirds but needs a production data migration.
