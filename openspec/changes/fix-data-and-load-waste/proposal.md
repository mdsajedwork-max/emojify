## Why

A code review found the app making many more TMDB calls than it needs, loading pages slower than necessary, and keeping Firestore data that can be wrong or never written. These are the six highest-impact fixes; each is small.

## What Changes

- **TMDB calls are cached on the server.** The same request within a few minutes is answered from memory, the genre lists are kept for a day, and identical requests that are already running are shared. Hovering a poster no longer fetches its detail page; hovering nav links still preloads.
- **Pages load in one step.** On Home, Movies, TV and Anime, the rows that don't depend on the trending list start at the same time as it.
- **The sign-in record is written for every sign-in method.** Today the private `users/{uid}` record is only written after popup sign-in, so redirect sign-ins (popup blocked, common on phones) never get one, and redirect errors are lost. Sign-in records are written in one place, once per actual sign-in, and the creation time comes from Firebase Auth instead of an extra read.
- **The public "saved" count always matches the list.** The count is no longer adjusted +1/−1 on each save. Instead it is set to the real list length whenever the owner's list changes, which also repairs counts that have drifted or are missing.
- **Follow data stays consistent, and Friends loads efficiently.** Unfollow removes both follow records together or not at all. The Friends tab fetches profiles in groups instead of one read per person, only refetches when the set of people changes, ignores outdated responses, and shows an error when loading fails.
- **Only the effects code the app uses loads on every page.** `toast.js` (which includes the effects engine) is the only global sakuga script; button, input and tooltip load only where they are used (the `/ds` showcase).

Not in this change (review items 7–17): skipping unchanged profile/email writes on app open, sharing the duplicated TMDB helpers, the Home vs Movies "popular" mismatch, anime search returning few results, lazy-loading Firestore on the sign-in page, the logo's idle animation, and the profile page re-reading lists.

## Capabilities

### New Capabilities
- `catalog-loading`: how catalog pages fetch TMDB data: caching, parallel loading, and what preloads on hover.
- `social-data-integrity`: correctness of the sign-in record, the public saved count, follow records, and loading the Friends list.

### Modified Capabilities
<!-- none: user-profile (add-sveltekit-firebase-auth) and media-catalog (add-tmdb-catalog) are not archived yet. This change makes user-profile's "Profile created on first sign-in" hold for redirect sign-in too, without changing that requirement. -->

## Impact

- `src/lib/server/tmdb.ts` (cache inside `tmdb()`), `src/lib/server/category.ts` and `src/routes/(app)/home/+page.server.ts` (parallel loading).
- `src/lib/app/PosterRow.svelte`, `src/lib/app/HeroCarousel.svelte`: preload on tap instead of hover.
- `src/lib/firebase.svelte.ts`, `src/lib/social.svelte.ts`: one sign-in writer, redirect result handled.
- `src/lib/watchlist.svelte.ts`: count set from the list; no `increment`.
- `src/lib/social.svelte.ts`, `src/routes/(app)/my-list/+page.svelte`: batched unfollow, grouped profile reads.
- `src/app.html`, `src/routes/ds/+page.svelte`: global scripts. This supersedes the "four global scripts" line in add-sakuga-design-system's design.md.
- No new dependencies. No Firestore rule changes needed.
