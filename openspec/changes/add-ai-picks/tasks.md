## 1. Key storage and Gemini client

- [x] 1.1 Add a device-only key store (`$state` wrapper over one `localStorage` entry, all access in try/catch) with get / set / clear; verify in the browser that the value survives a reload and that a private window without storage still renders the app
- [x] 1.2 Clear the stored key on sign-out; verify the entry is gone from localStorage after signing out
- [x] 1.3 Pick the current fast Gemini "flash" model id from Google's model list and add a Gemini client: `testKey(key)` via the list-models endpoint and `ask(key, prompt, schema)` via `generateContent`, key in the `x-goog-api-key` header; map 400/401/403 → key rejected, 404 → model unavailable, 429 → busy, network error → unreachable; verify each mapping with a small `*.check.ts` using stubbed `fetch` responses
- [x] 1.4 Verify with the browser network panel that no request to the app's own origin or Firebase carries the key

## 2. Taste profile and pick verification

- [x] 2.1 Build the taste profile from `list.items` per design Decision 4 (groups, line format, 300 + 100 line caps, 200-char notes); verify with a `*.check.ts` covering grouping, caps and an empty list
- [x] 2.2 Write the prompt + JSON response schema (`name, year, type, why`, ~20 picks, honor mood and kinds, skip listed titles); verify a real request with a test key returns parseable JSON
- [x] 2.3 Resolve picks through `/api/search` (≤6 parallel): normalized/prefix name match, year ±1, kind filter, drop saved titles and duplicates, keep first 12 in order; verify with a `*.check.ts` using stubbed search results (invented title dropped, saved title dropped, year mismatch dropped)

## 3. Account sheet

- [x] 3.1 Add the AI picks section to `AccountSheet.svelte`: key input (password-style), Save (runs `testKey`), Remove, link to aistudio.google.com, privacy note; verify valid / rejected / unreachable states each show the right message and only a valid key is stored
- [x] 3.2 Make the section openable directly (used by the AI tab's no-key and key-rejected actions); verify the action scrolls/opens to it

## 4. AI tab

- [x] 4.1 Add `src/routes/(app)/ai/+page.svelte` with the no-key state (explanation + open-Account action); verify it shows when no key is stored and makes no Gemini request
- [x] 4.2 Add mood input, mood chips, Movies/TV/Anime toggles (all on, at least one required) and Go (disabled while running); verify Go is blocked with no kind selected
- [x] 4.3 Show results as a poster row with each pick's reason, the "nothing new matched" state, and readable errors for rejected / busy / model unavailable / unreachable; verify each state by forcing it (bad key, stubbed 429, offline)

## 5. Navigation

- [x] 5.1 Change `BottomNav.svelte` to Home | AI | My List with a larger centered AI item and correct current marking; verify on phone width and desktop that three items show and AI is marked on /ai
- [x] 5.2 Verify Home's Movies / TV Shows / Anime "See all" links and direct /movies, /tv, /anime URLs still open their pages

## 6. Wrap-up

- [x] 6.1 Run `npm run check` and all `*.check.ts` scripts with no errors
- [ ] 6.2 End-to-end on a phone with a real key: save key, request picks for a mood, open a pick, remove key, sign out; confirm every scenario in `specs/ai-picks` and `specs/main-navigation`
