## Why

TMDB collections hold only movies, so a guide like "Star Wars Collection" lacks every series (The Mandalorian, Andor, The Clone Wars…). Today the AI can only be pointed at a franchise by its name: "Build with AI" appears only when a search finds nothing, and refreshes send just the guide's name. Users can't say what they mean ("live-action and animated series, no LEGO specials") or anchor the AI to the right franchise. Users need a direct way to create or extend a guide with AI, giving it an example title and a description, and to check the result before it is shared with everyone.

## What Changes

- New **"+" button** to the right of the Guides search box. It opens a "New guide" form with:
  - **Name**: required. Prefilled with the search text, if any.
  - **Example title**: required. Picked from a TMDB title search, movie or series. This pins down which franchise is meant, and the title is always part of the guide.
  - **Description**: required, up to 500 characters. Tells the AI what to include and leave out.
- **Preview before saving.** The AI runs on the user's device with their own Gemini key, and the server matches every suggestion on TMDB without saving anything. The user sees the matched titles (and how many weren't found), can untick any, then confirms. Only then is the guide saved. The server re-checks the kept titles.
- **Duplicate check.** If the example title is already in one or more guides, the form says so and offers **"Add to <guide>"** (merge into it) or **"Create a separate guide"**. If the name is already taken, creating a guide with that name is refused, and the existing guide is linked instead.
- New **"Add titles with AI"** on every guide page (for users with a key). It is the same form, without the name and example title, prefilled with the guide's saved description, with the same preview. Kept titles are merged into the guide. This is how "Star Wars Collection" gets its series.
- **The description is saved on the guide** and is used by every later refresh (automatic monthly and "Check for new titles"), so the AI keeps following it.
- The empty-search **"Build with AI"** button now opens the same form, prefilled with the search text, instead of building from the name alone. **BREAKING (in-flight behavior):** building no longer silently merges into an existing guide that has the same name.
- Users without a Gemini key see the "+" button and "Add titles with AI" replaced by the existing add-a-key hint.

Not in this change: removing or reordering titles in an existing guide, editing a guide's name, or chronological order.

## Capabilities

### New Capabilities
- `guide-ai-builder`: the "+" new-guide form (name, example title, description), "Add titles with AI" on a guide, AI preview with untick before saving, server re-checks on save, duplicate handling, the saved description and its use in refreshes, and the no-key state.

### Modified Capabilities
<!-- none: no specs are archived under openspec/specs/. This builds on the in-flight add-franchise-guide change (franchise-guide, franchise-refresh). It replaces that change's "Build with AI from the name" flow and adds the saved description to its refresh prompt. -->

## Impact

- **UI:** `src/lib/app/GuidesTab.svelte` ("+" button, the empty-state button opens the form); new form/sheet component (e.g. `src/lib/app/GuideBuilder.svelte`) with a title picker and preview; `src/routes/(app)/guide/[id]/+page.svelte` ("Add titles with AI").
- **Device code:** `src/lib/franchise.ts`: a prompt built from name, example title and description; preview and save calls; the refresh prompt includes the saved description.
- **Server:** `src/lib/server/franchise-store.ts` and `src/lib/server/franchise.ts`: preview (match only, no write), create with an example title (no silent merge), add-to-guide merge with the description, `about` and `startedFrom` fields, and a `from: 'user'` item source for the example title. New or changed endpoints under `src/routes/api/franchise/`.
- **Data:** `franchises/{id}` gains `about` (description), `aboutBy` and `aboutAt`. Existing documents work without them.
- **No new dependencies or secrets.** Reuses `FIREBASE_SERVICE_ACCOUNT`, the Gemini helpers and `/api/search`.
- **Depends on:** `add-franchise-guide` (its endpoints, document shape and refresh flow).
