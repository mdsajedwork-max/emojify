## Context

The AI picks page (`src/routes/(app)/ai/+page.svelte`) has one `<input>` bound to `mood` (200 characters max), plus voice input that fills it. `aiPicksToday(uid, mood, kinds, filters)` in `src/lib/aipicks.ts` caches the day's answer on the device under a hash of `[mood, kinds, filters, list signature]`. It then calls `aiPicks`, which builds a prompt from the mood, the kinds and `profile(list.items)` and asks Gemini once with the person's key. `/api/search?q=` already returns `Title[]` with posters.

## Goals / Non-Goals

**Goals:**
- Inline `@` mentions with a poster dropdown, shown in blue, on phones first.
- Gemini gets exact title identities and picks similar titles using the person's taste.

**Non-Goals:**
- TMDB "similar" lookups for choosing picks (decided: Gemini only, since TMDB doesn't know the person's taste).
- Mentions on the search page's "AI search" link (`/ai?mood=`) or in voice input. Those stay plain text.
- Mentions of people, genres or folders.

## Decisions

**Plain input plus a highlight layer, not contenteditable.** The text box stays a real input or textarea. A layer behind it, aligned to it, repeats the same text with the mention ranges drawn blue, and the input's own text is transparent where the layer shows. Mentions are kept as `{start, end, title}` ranges, shifted on each edit. Why: contenteditable on Android (IME composition, autocorrect, caret jumps) is a known source of bugs, and the plain box keeps voice input and `maxlength` working. Alternative considered: contenteditable chips. They look slightly richer but are much riskier on mobile.

**Range bookkeeping on input.** On each `input` event, compare the old and new value to find the edited span. Ranges after it shift by the length difference. A range the edit cuts into is dropped whole: Backspace right after a mention removes all of it, and typing inside one breaks it back to plain text. Ponytail ceiling: a diff of prefix and suffix is enough for typing and pasting. Multi-cursor editing doesn't exist on these devices.

**Dropdown source.** Matches from `list.items` (by name, case-insensitive) come first, then `/api/search?q=` results, debounced at about 250 ms with duplicates removed by `type-id`, at most 8 rows. With fewer than 2 characters after `@`, only list matches show.

**Prompt.** `aiPicks` takes `mentions: {type, id, name, year, kind}[]`. When there are any, the prompt adds a block like "The person mentioned these exact titles: Your Name (2016, anime film, tmdb movie 372058). Suggest titles similar to them that fit the rest of the request and their taste. Never suggest the mentioned titles." The request text itself is sent with mentions written as plain names. The picks still go through the existing filter that drops titles already in the list. The mentioned titles are also dropped from the answer, in case Gemini returns one anyway.

**Cache key.** Add the sorted mention ids to the hashed array in `aiPicksToday`.

## Risks / Trade-offs

- [The highlight layer drifts from the input text (font, scroll, wrapping)] → Use the same font, padding and letter spacing on both, sync `scrollLeft`, and use a single-line box as today. Check on a narrow phone width.
- [Gemini suggests the mentioned title anyway] → It's filtered out after the answer.
- [Search requests while typing] → Debounce plus the existing CDN cache on `/api/search`.
- [A mention name eats into the 200-character limit] → Accepted. Names are short, and 3 mentions at most.
