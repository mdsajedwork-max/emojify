## Why

Creating an AI guide sometimes fails with "Could not create the guide" right after a good preview. On Create the server repeats the preview's TMDB work: it looks up the starting title without protection, searches every ticked title again (silently dropping any that fail), fetches each movie's box office for the cover, and the phone asks Gemini for the description. One TMDB hiccup in that burst fails the whole save.

## What Changes

- The preview (first ask and every "Try again" / recheck) does all the heavy work: TMDB matching, the starting title, box office and votes, the cover choice and the AI description. The preview shows the cover and description.
- The server signs each preview result so Create can trust it without looking anything up again.
- Create (and "Add to guide") sends the signed titles that are still ticked plus the description, and only writes: no TMDB or Gemini calls. Unticking the top earner moves the cover to the next one, using data the preview already has.
- TMDB lookups that remain in the preview are retried once or twice on a rate limit or timeout.
- Clear messages instead of the generic one: "TMDB is busy, try again" for TMDB trouble, and "This preview expired, ask again" for an old preview.

## Capabilities

### New Capabilities
- `guide-creation`: building a shared guide with AI, from the preview to a saved guide, including how its cover and description are chosen.

### Modified Capabilities

## Impact

- Server: `src/lib/server/franchise-store.ts` (`preview`, `build`, `add`), `src/routes/api/franchise/{preview,build,[id]/add}/+server.ts`, `src/lib/server/tmdb.ts` (retry).
- Client: `src/lib/franchise.ts` (`preview`, `create`, `addTo`, `describe`), `src/lib/themes/anime/GuideBuilder.svelte` (description and cover in the preview step).
- No new dependency. The signing key is derived from the existing service account secret, so no new environment variable.
