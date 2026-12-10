## Context

See proposal.md - Why. Today: `/preview` matches suggestions (`matchAll` + `expand`) and writes nothing; `/build` re-matches the ticked titles by name, looks up the starting title with `titleById` (unprotected), fetches `movieInfo` per movie for the cover, then writes in a transaction. `describe()` runs on the phone between preview and save. `/[id]/add` does the same re-matching. Guides are shared, so the server must not trust titles sent from a phone.

## Goals / Non-Goals

**Goals:** Create and Add never call TMDB or Gemini; no silently dropped titles; tamper-proof titles without a database round trip.

**Non-Goals:** changing the AI prompts, the preview UI layout beyond showing cover and description, the monthly refresh (`refresh` keeps its own matching), collection-based guides (`/api/franchise` POST).

## Decisions

- **Signed items, not a stored preview.** `/preview` returns every item (starting title included) with `sig = HMAC-SHA256(secret, stableJSON(item) + exp)` and one `exp` (now + 1 h). Save verifies each item and refuses the whole request if any fails. Per-item signatures keep unticking free. *Alternative:* store previews in Firestore and send an id: extra writes, cleanup and a read on save; rejected.
- **Secret** = SHA-256 of the service account's `private_key` (already a server secret), so no new env var. Rotating the service account invalidates open previews, which is acceptable (1 h lifetime).
- **Info in the preview.** `/preview` runs `infoOf` over the found movies and puts `revenue`/`votes` on the items before signing; `pickCover` runs on the phone for display and again on the server at save over the ticked items (pure, no lookups).
- **Description in the preview step.** `GuideBuilder` calls `describe()` after each successful preview (ask and recheck) and shows it; save sends that text. Still unverified text as today (it was never signable: it comes from the person's own Gemini key); it stays capped by `cleanSummary`.
- **Starting title** travels in the preview request; `/preview` resolves it with `titleById` and returns it signed and marked `from: 'user'`. `build` no longer calls TMDB.
- **TMDB retry** in `tmdb.ts get()`: on 429, 5xx or timeout, retry up to 2 times with 400 ms then 1200 ms waits (respect `Retry-After` when present, capped at 2 s). `matchAll` reports TMDB failures as missing instead of dropping them.
- **Messages:** `TmdbError` in preview → 503 "TMDB is busy, try again"; bad or expired signature on save → 400 "This preview expired, ask again".

## Risks / Trade-offs

- Larger preview responses (items now carry revenue/votes and a signature): a few KB for 150 titles; fine.
- Preview takes longer (box office lookups moved into it). Acceptable: it is already the "thinking" step, and those lookups are cached a day.
- Signed data can go stale within the hour (TMDB edits): negligible for posters and dates.
