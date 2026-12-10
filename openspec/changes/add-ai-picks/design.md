## Context

- Rendering is client-only (`ssr = false`); the signed-in user's list, statuses, reviews (rating 1-10 + note) and folders live in Firestore and are already mirrored in `list.items` (`src/lib/watchlist.svelte.ts`).
- The server has no notion of who is signed in; its only secret is the TMDB token. `/api/search?q=…&type=movies|tv|anime` returns verified TMDB `Title`s and is CDN-cached.
- The Account sheet already has a "this device's preferences" section stored in browser storage (`src/lib/ds/motion.svelte.ts` prefs pattern).
- Motivation and scope: see proposal.md. Behavior contract: see `specs/ai-picks` and `specs/main-navigation`.

## Goals / Non-Goals

**Goals:**
- The Gemini key never leaves the device except in requests to Google's Gemini API.
- No new server endpoint, secret or dependency.
- A pick is shown only if it resolves to a real TMDB title not already in the list.

**Non-Goals:**
- Chat / follow-up refinement ("less violent", "more like #3").
- Syncing the key across devices or accounts (incl. linked accounts).
- Picks for other people's lists, or using a shared/app-owned key.
- Removing the Movies / TV / Anime routes.

## Decisions

### 1. Key stored in device browser storage, not Firestore
Saved under one `localStorage` key, read through a small `$state` wrapper like the existing device prefs; every access wrapped in try/catch (private mode can throw).
- *Alternative:* `users/{uid}` private Firestore doc — syncs across devices, but the app owner (Firebase admin) could read every user's secret. Rejected: the app should not hold other people's billing credentials.
- *Consequence:* paste once per device; clearing site data removes it. Signing out removes it too (shared devices).

### 2. Browser calls Gemini directly
`fetch` to the Gemini REST `generateContent` endpoint with the key in the `x-goog-api-key` header (not the URL, so it doesn't land in logs or history).
- *Alternative:* proxy through a Vercel endpoint — would put the key on our server and in our logs. Rejected.
- *Alternative:* the `@google/genai` SDK — adds a dependency for one request type. Rejected; plain `fetch` is enough.
- Model: picked when the key is saved, from the models that key can use: Google's `gemini-flash-lite-latest` alias first (about 1 s per reply in testing; the full `gemini-flash-latest` took ~40 s and hit the timeout), then `gemini-flash-latest`, then the newest plain `gemini-<n>-flash`. Stored with the key. On a 404 the AI tab re-picks once and retries; 429, 503 ("high demand") and timeouts show "Gemini is busy".

### 3. Structured output, then TMDB verification
Request JSON with a response schema: `[{ name, year, type: "movie"|"tv"|"anime", why }]`, asking for ~20 so that ~12 survive filtering.
Each pick → `/api/search?q=<name>&type=<movies|tv|anime>` (≤6 in parallel). Match = first result whose normalized name equals the pick's (or starts with it) and whose year is within ±1 when a year is given; otherwise drop. Then drop anything in `list.items`, de-duplicate by `type-id`, keep the first 12 in Gemini's order. The `why` from Gemini is shown with the matched TMDB title.
- *Alternative:* trust Gemini's names and link to search results — shows invented or wrong titles. Rejected.

### 4. Taste profile sent to Gemini
Built on the device from `list.items`, one compact line per title, grouped:
`Loved (9-10)`, `Liked (6-8)`, `Meh (5)`, `Disliked (1-4)`, `Dropped`, `Watching`, `Planning` (names only).
Line format: `Name (year, Movie|TV|Anime) 8/10 "note"`. Caps: rated + dropped titles first (all, newest first, up to 300 lines), then up to 100 planning/watching names; notes trimmed to 200 chars. Instruction text: suggest only titles not in the profile, honor the mood and the chosen kinds, explain each pick against the person's own loves/dislikes in ≤ 15 words.
- *Alternative:* send folders and seasons too — little signal, more tokens. Rejected for v1.

### 5. Key test on save
Saving calls the lightweight Gemini "list models" endpoint with the key; 200 → saved and "Key works"; 400/401/403 → not saved, "Key rejected"; network error → not saved, "Couldn't reach Google". 

### 6. Navigation
`BottomNav.svelte` links become Home, AI, My List; the AI item gets a larger raised pill in the center. Routes `/movies`, `/tv`, `/anime` stay, linked from Home's row "See all".

## Risks / Trade-offs

- [Gemini names a real title with a different TMDB spelling, so it's dropped] → ask for ~20, match on normalized/prefix name with year tolerance; accept fewer than 12.
- [Key visible to browser extensions / devtools on that device] → inherent to bring-your-own-key in the browser; documented in the Account sheet copy; the key is the user's own.
- [Free-tier rate limits (429)] → show "Gemini is busy, try again in a minute"; no automatic retry loop.
- [Large lists cost tokens and time] → line caps in Decision 4; one request per tap; disable Go while running.
- [Google CORS or endpoint changes] → isolated in one client module; failure shows a readable error, the rest of the app is untouched.
- [Privacy: titles, ratings and notes go to Google] → stated next to the key field; nothing is sent until the user adds a key and taps Go.

## Migration Plan

Client-only release. Deploy; no data migration. Rollback = redeploy the previous build (keys stored on devices are simply unused).

## Open Questions

- Mood chip wording — can be tuned after first use.
