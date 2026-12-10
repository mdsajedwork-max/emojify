## Why

The title page's AI button gives one fixed answer ("Will I like it?"). People also pick what to watch from how they feel right now, and when torn between two titles. Both can reuse the taste profile and answer layout the fit check already has.

## What Changes

- Tapping the AI button on the title page opens a bottom sheet with three choices instead of asking right away:
  - **Will I like it?**: today's answer, unchanged.
  - **Good for my mood now?**: the person types their mood (or speaks it) and picks feeling chips; AI judges whether this title suits that mood right now, why, and when it would suit better.
  - **Compare with…**: the person picks a second title (search, or from My List); AI compares the two for this person and names which suits them more and where each one wins.
- Mood answers are never reused across moods; compare answers are reused per pair for the visit.
- The no-spoiler rule and backup-key fallbacks apply to the new answers as they do today.

## Capabilities

### New Capabilities
- `ai-title-help`: the title page's AI sheet: the choice of question, the mood check, and the two-title compare.

### Modified Capabilities
<!-- none: no existing spec covers the fit check -->

## Impact

- `src/lib/app/FitButton.svelte`: becomes the chooser sheet plus the three answer views.
- `src/lib/fit.ts`: new mood and compare prompts, schemas and ask functions next to `askFit`.
- Reuses `/api/search` for picking the second title, the AI picks page's voice input, and `AiOrb` while waiting.
- One Gemini request per answer; compare sends two titles, so its prompt is a little larger.
