## Why

Users who follow big franchises (Marvel, Star Wars, DC, Harry Potter…) have no way to see a franchise's titles in one place, in order, together with their own progress. TMDB groups only movies into "collections" and has none for TV or for universes that span many collections, such as the MCU. The app already has bring-your-own Gemini keys and a way to check AI answers against TMDB. Users' AI keys can fill those gaps, and the result is stored once and shared, so every user benefits, including users without a key.

## What Changes

- New **Guides** tab on My List (Mine | Social | Guides). It shows franchise folders with a thumbnail, name and the user's progress ("12/48 watched"), and a search box for franchises.
- New **franchise page** (`/guide/[id]`): every title in the franchise in **release order** (movies and series), shown with the existing poster cards and the user's status and review badges.
- **Search**: matches franchises already in the shared database first, then TMDB collections. Opening a TMDB collection that isn't stored yet creates its franchise from TMDB's movie list.
- **Build with AI**: when a search finds nothing, a user with a Gemini key can create the franchise. The AI lists its titles, and only titles found on TMDB are kept.
- **Shared franchise data in Firestore** (`franchises/{id}`): readable by every signed-in user, and written **only by the server**.
- **Refresh**: the user's device asks Gemini (with their own key) for the franchise's movies and series and sends the suggested titles to a new server endpoint. The server matches each suggestion to a TMDB title itself, drops the ones it can't find, merges it with the TMDB collection movies (TMDB items are never removed by AI), sorts by release date and saves.
  - **Automatic**: when a user with a key opens a franchise last checked more than 30 days ago, a refresh runs in the background.
  - **Manual**: a "Check for new titles" button, limited to once per 24 hours per franchise across all users.
  - Only one refresh runs per franchise at a time (a server-held lock).
- Users without a Gemini key can read every guide. Instead of refresh and "Build with AI", they see a short hint to add a key.
- The Gemini key never leaves the device: only the AI's answer (title names, years, movie or series) is sent to the server.

Not in this change: chronological (story) order, per-entry notes, adding guides to the bottom nav, and editing or removing titles by hand.

## Capabilities

### New Capabilities
- `franchise-guide`: the Guides tab, franchise folders with progress, franchise search (database then TMDB collections), the franchise page in release order with the user's badges, and the no-key state.
- `franchise-refresh`: how shared franchise data is created and updated: TMDB collection seeding, AI candidates checked on TMDB by the server, merge rules, the 30-day automatic check, the 24-hour manual cooldown, the single-refresh lock, and server-only writes.

### Modified Capabilities
<!-- none: no specs are archived under openspec/specs/. The My List tabs from add-list-statuses-folders gain a third tab without changing the existing two. -->

## Impact

- **New UI:** a Guides tab in `src/routes/(app)/my-list/+page.svelte`; new route `src/routes/(app)/guide/[id]/` (detail page: added to `isDetail` / `kindFor` in `PageSkeleton.svelte`).
- **New server code:** TMDB collection helpers in `src/lib/server/tmdb.ts` (`/search/collection`, `/collection/{id}`); franchise endpoints under `src/routes/api/franchise/` that verify the caller's Firebase ID token, match AI suggestions to TMDB (reusing `sameTitle` from `taste.ts`), and enforce the cooldown and lock.
- **New client code:** a franchise refresh module that reuses `gemini.ts` and `aikey.svelte.ts`.
- **Firestore:** new top-level `franchises` collection. Rules: read for signed-in users, no client writes.
- **New dependency:** `firebase-admin` (server only).
- **New secret:** a Firebase service account for the server (Vercel environment variable, kept out of the repo).
- **Cost:** each refresh is one Gemini call on the refreshing user's own key, plus a handful of cached TMDB calls.
