## 1. AI requests

- [x] 1.1 In `src/lib/fit.ts`, extract `askFit`'s try-chain into a shared helper, keeping `askFit` behaviour identical (verify: `npm run check` passes; the fit answer still works on a title page)
- [x] 1.2 Add `askMood(title, mood, chips)` with its prompt, schema and normaliser; no web search, no reuse across moods (verify: `npm run check`)
- [x] 1.3 Add `askCompare(a, b)` with its prompt, schema and normaliser; web search with fallbacks; reused per sorted pair for the visit (verify: `npm run check`)

## 2. Shared voice input

- [x] 2.1 Move the AI picks page's mic logic (speech recognition, Whisper fallback, bar levels) into `src/lib/voice.svelte.ts` and use it there with no behaviour change (verify: `npm run check`; the mic still fills the mood on the AI picks page)

## 3. AI sheet

- [x] 3.1 In `FitButton.svelte`, tapping the orb opens the sheet on a three-choice menu; the no-key hint stays (verify: the three choices show and no AI request is sent)
- [x] 3.2 "Will I like it?" view: today's fit answer with a back control (verify: same answer as before; asking again reuses it)
- [x] 3.3 "Good for my mood now?" view: mood text with mic, feeling chips, Ask (disabled when empty), answer with verdict, mood score, why and better moment; an error with retry keeps the input (verify: an answer shows; changing the mood asks again)
- [x] 3.4 "Compare with…" view: debounced search, My List while empty, current title excluded; answer with both posters, winner, both scores and where each wins (verify: an answer shows; the same pair reuses it)
- [x] 3.5 Emojify styling per the design system (flat, logo yellow, phone first); Anime keeps its look (verify: `npm run check` passes)
