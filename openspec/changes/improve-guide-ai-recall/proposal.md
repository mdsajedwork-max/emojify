## Why

AI-built guides miss most of a franchise's titles. Some of the causes are in our own code, not the AI's knowledge:
- The prompt asks for "up to 60" titles.
- The server keeps at most 80 suggestions and adds at most 50 new titles per save.
- Every call runs at temperature 0.9 on the lite model.
- The question is one flat request, with no checklist of what kinds of titles to include.
- TMDB lookup ignores the year, so some real titles count as "not found".

Users also want the AI to use community-maintained sources (Wikipedia lists, fan wikis, watch-order guides) so results are complete and current. Separately, a guide's thumbnail should be its most successful title, not whatever backdrop came first.

## What Changes

- **One web-searching AI call per build, add or refresh.** The request turns on Gemini's built-in Google Search tool and keeps the JSON list format. If the model or key refuses search, or the answer isn't valid JSON, the same request is retried once without search, and the answer is parsed more forgivingly.
- **Structured prompt.** It has fixed sections: role; franchise and example title; the user's rules, which override the defaults; research instructions pointing at community lists; default include and exclude categories; a checklist to go through every category and era; titles already in the guide; and the output format (official English title, first release year, movie or tv, category, one entry per series). There is no length limit in the prompt.
- **Guide AI calls run at temperature 0.2**, with a longer timeout for web-searching calls. AI picks keeps its current behavior.
- **Higher limits:**
  - suggestions accepted per request: 80 → 250;
  - new titles per create or "Add titles" (reviewed in the preview): 50 → 150;
  - unattended refresh: stays at 50.
- **Better TMDB matching.** Each suggestion is searched with its year first, then without, so same-name titles and remakes resolve to the right entry.
- **TMDB collection expansion (no AI cost).** For every matched movie that belongs to a TMDB collection, the collection's other movies are added to the preview.
- **The preview lists the names that weren't found**, not just a count.
- **Cover = most successful title.** The cover is the backdrop of the movie with the highest box-office revenue on TMDB. If no movie has revenue data (e.g. series-only guides), it uses the most-voted title. It is recalculated on every create, add and refresh.

Not in this change: showing sources or citations, a choice of AI model, user-picked covers, chronological order.

## Capabilities

### New Capabilities
- `guide-ai-recall`: how guide titles are gathered and checked: the web-searching AI call and its fallback, the prompt's required content, limits, TMDB matching with year and collection expansion, listing unfound names in the preview, and how the guide cover is chosen.

### Modified Capabilities
<!-- none: no specs are archived under openspec/specs/. This tunes behavior from the in-flight add-franchise-guide and add-guide-ai-builder changes (their prompts, CAP_NEW/CANDIDATES_MAX limits, preview and cover). -->

## Impact

- **Device code:** `src/lib/gemini.ts` (`ask()` gains options for temperature, Google Search and timeout, plus forgiving JSON parsing); `src/lib/franchise.ts` (structured prompt, search-then-fallback, `category` in the schema); `src/lib/app/GuideBuilder.svelte` (unfound names in the preview).
- **Server:** `src/lib/server/franchise.ts` (limits per call type, year-first matching, unfound names from `matchAll`); `src/lib/server/tmdb.ts` (year-filtered search, movie details with `revenue`, `vote_count`, `belongs_to_collection`); `src/lib/server/franchise-store.ts` (collection expansion in preview, cover recalculated on every write).
- **Data:** items may carry `revenue` and `votes`. Guide `cover` is recomputed on each write. Existing documents keep working.
- **External:** web-searching calls go to Google's Gemini API on each user's own key. Search may have its own free daily allowance on that key, and the fallback covers it running out. No new secrets or dependencies.
- **Depends on:** `add-franchise-guide` and `add-guide-ai-builder`.
