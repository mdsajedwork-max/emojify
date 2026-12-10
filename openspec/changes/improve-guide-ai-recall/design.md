## Context

See proposal.md (Why) and specs/guide-ai-recall. Current code:

- `src/lib/gemini.ts`: `ask(key, model, prompt, schema)` posts `generateContent` with `responseMimeType: 'application/json'`, `responseSchema`, `temperature: 0.9`, a 60 s timeout, and `JSON.parse` on the joined text (failures throw `AiError('failed')`). The model comes from `pickModel` (prefers `gemini-flash-lite-latest`). AI picks (`aipicks.ts`) and guides (`franchise.ts`) share it.
- `src/lib/franchise.ts`: `suggest()` builds one flat sentence ("… Up to 60."), with schema `{ name, year, type }`. It is used for build, add, recheck and refresh.
- `src/lib/server/franchise.ts`: `parse()` caps at `CANDIDATES_MAX = 80`. `merge()` caps at `CAP_NEW = 50` / `CAP_TOTAL = 300`. `matchAll()` searches `searchTitles(name, type)` (no year), takes the first `sameTitle` hit, and returns `{ found, missing: number }`.
- `src/lib/server/franchise-store.ts`: `preview()` returns `{ found, missing, already }`. The cover is the collection backdrop (TMDB seed) or the example title's backdrop (AI build), and is never recomputed.
- Gemini docs: Gemini 3 models can combine Structured Outputs with the built-in `google_search` tool (preview). Community reports mention empty grounding metadata and, on some 3.x Flash versions, JSON that starts mid-text when search is on.

## Goals / Non-Goals

**Goals:**
- Recall first: return every title in the continuity, using the web when the model can.
- Stay at one AI request per action (plus one retry only on failure).
- Never block a user because search is unsupported or used up.

**Non-Goals:**
- Showing sources or citations (grounding metadata is unreliable with a schema, and isn't needed).
- Server-side AI, or choosing models per user.
- Changing AI picks.

## Decisions

### 1. `ask()` gets options. Guides opt into search, low temperature and a longer timeout
`ask<T>(key, model, prompt, schema, opts?: { temperature?: number; search?: boolean; timeoutMs?: number })`, with defaults matching today (0.9, no search, 60 s), so AI picks is unchanged. With `search: true` the body adds `tools: [{ google_search: {} }]`. The guide flow passes `{ temperature: 0.2, search: true, timeoutMs: 120_000 }`.
- *Alternative:* a separate `askGrounded()`. Rejected: it would duplicate `call` and error handling for one flag.

### 2. Forgiving parse, then one retry without search
After `JSON.parse` fails, try the text between the first `[` and the last `]` (or `{` … `}` for object schemas). Then validate the shape (an array of objects with `name`). `franchise.ts` wraps the call: try with search; on `AiError` kinds `failed` or `model`, on a 400 mentioning tools or search, or on an unreadable or empty list, call again without search. `rejected` (bad key) and `offline` are not retried. `busy` (429/503) retries once without search, because a used-up search allowance shows up as 429.
- *Why not two calls (search as text, then structure)?* The user asked for one call. The fallback costs a second call only when the first fails.

### 3. Prompt as fixed sections, assembled by a pure function
Move the prompt building to a pure `guidePrompt(input)` in `src/lib/guide-prompt.ts` (no imports beyond types), so a `guide-prompt.check.ts` can assert its content (sections present, no length cap, user rules marked as overriding the defaults, known titles included, description cut to 500 and feedback to 300 characters). Sections, in order: ROLE · FRANCHISE / EXAMPLE · USER RULES (override) · RESEARCH (encyclopedia "list of … films/series" pages, the franchise fan wiki, watch-order guides) · INCLUDE · EXCLUDE · CHECKLIST (every category and era; don't stop early) · ALREADY HAVE · FEEDBACK (recheck only) · OUTPUT. The schema gains `category` (enum: `film`, `live-action series`, `animated series`, `tv film or special`, `short`, `other`): it pushes the model through the categories. The server ignores it.

### 4. Limits per call type
`CANDIDATES_MAX` 80 → 250. `merge()` takes a `capNew` argument: `CAP_REVIEWED = 150` for `build` and `add` (a human ticked every title), `CAP_NEW = 50` for `refresh`. `CAP_TOTAL` stays 300. Update `franchise.check.ts` for both caps.

### 5. Year-first matching, and unfound names
`searchTitles(query, type, year?)` passes `year` (movie) or `first_air_date_year` (tv). `matchAll` tries with the year, then without if no `sameTitle` hit. It returns `missing: Candidate[]` (name, year, type) instead of a count. The preview reply carries `missingNames`, plus `missing` (its length) for older clients. The extra searches are cached by `tmdb()`, and run 6 at a time as today.

### 6. Collection expansion and cover data from one cached details call
Add `movieInfo(id)` → `{ revenue, votes, collectionId | null, backdrop }` from `/movie/{id}` (cached `DAY`). In `preview()` (and in `build` / `add` / `refresh` before merging), call it for every matched movie (6 at a time). Then for each distinct `collectionId` not yet seen, `collection(id)` adds its parts as `from: 'tmdb'` candidates. Items store `revenue` and `votes` (series get `votes` from the search result's `vote_count`; `toTitle` already sees it in the raw result). For 150 movies this is up to 150 details calls on the first build, cached afterwards. TMDB's rate limit (~50 req/s) is respected by the batching.
- *Alternative:* expand only via AI. Rejected: collections are exact and free.

### 7. Cover recomputed on every write
A pure `pickCover(items)` in `src/lib/server/franchise.ts`: the item with the largest `revenue > 0` and a backdrop, else the item with the most `votes` and a backdrop, else null (keep the current cover). Called in `seedCollection`, `build`, `add`, `refresh`, writing `cover` (w780 backdrop URL) and `coverFrom: key`. Items saved before this change have no `revenue`/`votes`, so the next write backfills them with `movieInfo` for movies that lack them (cached, bounded by guide size).

## Risks / Trade-offs

- [Search + JSON not supported on some users' model (lite alias may not be Gemini 3)] → automatic retry without search, which still benefits from the structured prompt, low temperature and higher limits.
- [Search calls are slower, sometimes near a minute] → 120 s timeout for guide calls; the sheet already shows "Asking…" and can be closed.
- [Used-up search allowance on a key shows up as 429] → treated as "retry without search" once. If that also fails, the normal "busy" message is shown.
- [The AI returns many loosely related titles at temperature 0.2 with search] → the preview lets users untick, unfound names are visible, and refresh stays capped at 50.
- [The first build of a big franchise makes many TMDB details calls] → batched 6 at a time and cached for a day. Later builds and refreshes are nearly free.
- [Revenue missing or 0 for many older or small films] → fall back to votes, which TMDB fills for nearly everything.

## Migration Plan

Ship server (limits, matching, details, cover) and device (prompt, search, fallback, preview names) together. The server stays compatible with old clients (`missing` count kept). Existing guides get revenue, votes and a new cover on their next add or refresh. No data migration. Rollback: set `search: false` in the guide flow. The other improvements stand on their own.

## Open Questions

- Free daily search allowance on users' keys: the exact current numbers aren't known. They don't change the design, because the fallback covers both cases. Check during task 5.1.
