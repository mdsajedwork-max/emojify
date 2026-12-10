## Why

"Add to My List" is a single on/off save, and "Mark watched" is a separate toggle with no way to say what you thought of a title. People want to track where they are with a title (planning, watched, dropped), give a quick personal review, and group titles their own way.

## What Changes

- The detail page's "Add to My List" button opens a sheet of options instead of toggling:
  - three fixed statuses: 📌 Planning to watch, ✅ Watched, 🗑️ Dropped (exactly one per title)
  - your folders, as checkboxes, plus "New folder"
  - Remove from My List
- Choosing **Watched** asks for a personal review: pick one of 10 emoji on a worst-to-best scale (🤮 😖 😴 😕 😐 🙂 😊 😄 🤩 🤯) and add an optional note. The review can be skipped and edited later.
- My List page: status and folder chips (All · Planning · Watched · Dropped · your folders · ＋ New) filter the poster grid. You can create, rename and delete folders, and add titles from your list into a folder.
- **BREAKING (UI):** the separate "Mark watched" button and the "Watched" tab are removed; Watched becomes a status and a chip inside My List. The tabs go back to My List · Social.
- Statuses, reviews and folders are public to signed-in users, like the existing list.
- Titles already saved show as **Planning**. No data migration is needed: the `watched` collection was never writable because its rules were never published.

## Capabilities

### New Capabilities
- `my-list`: personal title tracking. Covers one status per title, emoji reviews for watched titles, user-created folders, and filtering and viewing them on My List and public profiles.

### Modified Capabilities
<!-- none: no specs exist yet in openspec/specs -->

## Impact

- Code:
  - `src/lib/watchlist.svelte.ts` gains status, review and folder fields, plus folder state.
  - `src/lib/watched.svelte.ts` is deleted.
  - The detail page `src/routes/(app)/title/[type]/[id]/+page.svelte` gets the new sheet and review picker.
  - `src/routes/(app)/my-list/+page.svelte` gets the chips and folder management.
  - `src/routes/(app)/u/[uid]/+page.svelte` shows status and review on public lists.
  - `src/lib/social.svelte.ts` (`listOf`) also returns the new fields.
- Firestore:
  - `users/{uid}/list/{type-id}` gains `status`, `review` and `folders` fields.
  - New `users/{uid}/folders/{id}` collection.
  - `firestore.rules` gets field validation and drops the `watched` block. The rules must be republished.
- The public saved count stays the total number of titles in the list, across all statuses.
