## Why

The app knows each person's taste in detail — every saved title, its status, their emoji rating and their notes — but suggestions today only come from TMDB "similar to" lists of a single title. A language model can read the whole list plus a stated mood ("cozy and short, nothing sad") and pick titles that fit both. Each person brings their own Google Gemini API key, so the app pays nothing, holds no shared quota to protect, and never stores anyone's secret.

## What Changes

- New **AI** tab: type a mood or tap a mood chip, optionally narrow to Movies / TV / Anime, and get a row of about 12 picks, each with a one-line reason tied to the person's own taste.
- Every pick Gemini names is checked against TMDB through the existing `/api/search`; titles that don't exist, can't be matched, or are already in the person's list are dropped. Only real, tappable titles are shown.
- New **AI picks** section in the Account sheet: paste a Gemini API key, test it on save, remove it. The key is kept **on that device only** (browser storage) and is sent only to Google's Gemini API — never to Firebase, Vercel, `.env` or the app's code.
- Without a key, the AI tab explains how to get a free key and links to the Account sheet; nothing else changes.
- **BREAKING (navigation):** the bottom nav becomes **Home | AI | My List**, with AI larger in the center. Movies, TV and Anime leave the nav; their pages stay reachable from Home's "See all" links.

## Capabilities

### New Capabilities
- `ai-picks`: bring-your-own Gemini key (store on device, test, remove), mood-based picks from the person's list and reviews, TMDB verification of every pick, and the no-key state.
- `main-navigation`: which destinations the bottom nav shows, in what order, and that the category pages remain reachable without it.

### Modified Capabilities
<!-- none: no specs exist yet under openspec/specs/ -->

## Impact

- **New UI:** `src/routes/(app)/ai/+page.svelte`; an AI section in `src/lib/app/AccountSheet.svelte`.
- **Changed UI:** `src/lib/app/BottomNav.svelte` (3 items, centered AI).
- **New client module:** builds the taste profile from `watchlist.svelte.ts` data, calls the Gemini REST API from the browser with the user's key, resolves picks via `/api/search`.
- **Server:** no new endpoints and no new secrets; `/api/search` is reused as-is (already CDN-cached).
- **Dependencies:** none required — Gemini is called with `fetch` against its REST API.
- **Privacy:** the person's titles, ratings and notes are sent to Google under their own key and Google's terms for it; the Account sheet says so.
