## Why

The AI picks page only takes a free-text mood. People often think "something like *this* title", and describing a title in words is vague. Gemini can't tell which title they mean. Letting them mention a title by name, inline, makes "similar to X, but sadder" an exact request. It still uses their own taste, unlike a plain "similar titles" list.

## What Changes

- Typing `@` in the AI picks mood box opens a dropdown of matching titles (poster, name, year, kind) that filters as the person types, with titles from their own list first.
- Choosing a title inserts it as a blue mention inside the text. The rest of the prompt stays free text. No extra button.
- Up to 3 mentions per request. Backspacing into a mention removes the whole mention.
- When the request has mentions, Gemini is told exactly which titles they are (name, year, kind, id) and asked for picks similar to them that fit the rest of the text and the person's list and reviews.
- Picks come from Gemini only. TMDB is used just to fill the dropdown, not to choose picks.
- The day's kept answer is keyed on the mentioned titles too, so two different titles with the same name don't share an answer.

## Capabilities

### New Capabilities
- `ai-picks-mentions`: mentioning titles with `@` in the AI picks request, and getting picks similar to them, shaped by the mood text and the person's taste.

### Modified Capabilities

## Impact

- `src/routes/(app)/ai/+page.svelte`: the mood input gains the `@` dropdown and the mention highlight.
- `src/lib/aipicks.ts`: `aiPicks` / `aiPicksToday` take mentions; the prompt names them; the cache key includes their ids.
- Uses the existing `/api/search` for the dropdown; no new API, dependency or stored data.
- Gemini calls stay one per request (same cost as today).
