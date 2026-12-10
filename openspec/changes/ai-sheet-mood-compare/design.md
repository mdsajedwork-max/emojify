## Context

`FitButton.svelte` is the title page's floating AI orb; tapping it opens a `Modal` and calls `askFit(title)` from `fit.ts`. `askFit` builds a prompt from `profile(list.items)` (the taste summary), tries Gemini with web search, then without, then the other Gemini model, or the backup key alone; it caches per title in a module `Map`. Title search exists at `/api/search?q=`. The AI picks page has voice input (browser speech recognition, on-device Whisper fallback) and `AiOrb`.

## Goals / Non-Goals

**Goals:**
- One AI entry point on the title page with three questions.
- Reuse the fit request chain (search, fallbacks, backup key) for the new answers.

**Non-Goals:**
- Comparing more than two titles.
- Saving mood or compare answers to Firestore (visit only).
- A compare entry point outside the title page.

## Decisions

- **One sheet with views, not three modals.** `FitButton` keeps its `Modal` and adds a `view` state (`menu | fit | mood | compare`) with a back control. Separate buttons on the page were rejected: the page's bottom bar is already full.
- **Shared request runner.** Extract the try-chain from `askFit` into one helper used by `askFit`, `askMood` and `askCompare`, so the fallback logic exists once.
- **Mood: no web search.** Mood fit depends on tone and pacing the model already knows; skipping search is faster and saves the small free search quota. The prompt has the title, synopsis, genres, taste profile, mood text and chip labels.
- **Compare: web search on, like fit.** Cache key is the two `type-id` keys sorted, so A vs B equals B vs A.
- **Second-title picker:** a search box calling `/api/search?q=` (debounced), showing My List items while empty; the current title is filtered out. Search results carry no synopsis, so the prompt relies on the model's knowledge or web search for the second title.
- **Voice for mood:** move the AI picks page's mic logic into `#lib/voice.ts` and use it in both places, rather than copying it.
- **Schemas** (normalised like `fitOf`: scores clamped 1-10, strings trimmed, at most 3 points each):
  - mood: `{ verdict: yes|maybe|no, score, why, better }`
  - compare: `{ winner: a|b|tie, scoreA, scoreB, summary, aWins[], bWins[] }`
- **Feeling chips:** 😌 Calm, 😴 Tired, 🥳 Hyped, 😢 Low, 🤯 Want to think, 💞 Cozy, 😂 Need a laugh, 😱 Want a thrill.

## Risks / Trade-offs

- [Compare prompt is larger] -> the taste profile is already a compact summary; a second title adds little.
- [Moving voice code could break the AI picks page] -> move it without behaviour change and re-check that page.
- [Second title has no synopsis] -> acceptable for a comparison; web search fills it in when available.
