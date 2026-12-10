## Why

Only the home hero is personal. The Movies, TV Shows and Anime rows are TMDB's popular lists, the same for everyone, and "As you liked X" is TMDB's generic "similar" list. The AI also forgets everything between calls: each prompt starts from the raw list, so it never gets better at reading one person. The home page should feel picked for you, and should get sharper the longer you use it.

## What Changes

- **One daily AI answer for the whole home page.** On the first home visit of the day, one Gemini call returns the hero picks plus a Movies, a TV Shows and an Anime row, all from your list and your vibe. No title appears in two places. The answer is stored on your account, so your phone and PC show the same picks and only the first visit of the day costs a call.
- **"As you liked" refreshes when you review.** Rating a title above 5 asks the AI for titles like that one, using your rating, your note and what it knows about you. The row keeps those picks until your next review above 5. Rapid reviews are batched: only the last one within a short wait triggers a call.
- **A settings toggle for "As you liked".** The account sheet's AI section gets an "AI for As you liked" toggle, saved on your account. Off: the row uses TMDB's similar titles, as it does today. On (the default): it uses AI picks.
- **A memory that grows.** Your account keeps short taste notes the AI rewrites each day from yesterday's notes and what changed. It also keeps a record of past picks and what happened to them: added, rated (and how), or shown and ignored. Each prompt includes the notes, the hits and the misses, so the picks adjust to you over time.
- **Sharper prompts.** The prompt asks for picks by row with a clear role, your notes first, then your list, hits and misses, and rules for variety, avoiding what you dropped or disliked, and nothing you already have.
- **Fallbacks stay.** With no Gemini key, or when the AI fails, the home page shows what it does today: trending in the hero, popular rows, and TMDB similar titles for "As you liked".

Not in this change: the category pages (/movies, /tv, /anime) keep their current "As you liked" and rows. There's no "not for me" button on picks yet: ignored picks already count as misses.

## Capabilities

### New Capabilities
- `ai-home-picks`: AI-made home rows (hero, Movies, TV Shows, Anime) once a day per account, the "As you liked" row on reviews above 5 with its settings toggle, the taste memory and pick outcomes the prompts use, and the TMDB fallbacks.

### Modified Capabilities
<!-- none: no specs are archived under openspec/specs/ -->

## Impact

- **Code:**
  - `src/lib/aipicks.ts`, `src/lib/taste.ts`: the prompt, schema and resolve.
  - `src/lib/app/HomeHero.svelte`, `src/lib/app/ForYouRow.svelte`, `src/routes/(app)/home/+page.svelte`: rows read the daily answer.
  - `src/lib/app/AccountSheet.svelte`: the new toggle.
  - New modules for the daily answer and the memory.
- **Firestore:**
  - New owner-only docs under `users/{uid}/ai/` (today, liked, memory, settings).
  - A new rule block in `firestore.rules`, deployed with the change.
- **Dependency:** the batched title lookup (`POST /api/search/resolve`) from `cleanup-and-trim-api-calls`. If that change hasn't landed, its endpoint is built here first, sized for this change's larger batch.
- **Gemini use per account:**
  - About 1 call a day for the home page, plus 1 per review above 5 while the toggle is on.
  - Today it's 1 a day per device for the hero.
- **Privacy:** taste notes and pick history stay in your private `users/{uid}` area. They're sent only to Google with your own key, like your list is today.
