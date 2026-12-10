## Context

My List currently lives in `users/{uid}/list/{type-id}`, one doc per saved title. A live listener in `src/lib/watchlist.svelte.ts` keeps `profiles/{uid}.count` in sync with the list size. A separate `src/lib/watched.svelte.ts` was added for the "Mark watched" toggle, but its rules were never published, so that collection holds no data. Public lists are read through `listOf` in `src/lib/social.svelte.ts` and shown on `/u/[uid]`. See proposal.md for the reasons behind this change, and specs/my-list/spec.md for the requirements.

## Goals / Non-Goals

**Goals:**
- Keep one doc per title, with status, review and folders as fields on it.
- Stay on the free Spark plan: no Cloud Functions, everything client-side with rules validation.

**Non-Goals:**
- Aggregate "Emojify scores" across users (the rating scale makes this possible later).
- Reordering titles inside a folder, or nested folders.
- Commenting on or reacting to other people's reviews.

## Decisions

1. **Status, review and folders are fields on the existing list doc.**
   - Shape: `{ ...title, addedAt, status, review?: { rating: 1-10, note?, at }, folders: string[] }`.
   - Why: one listener, one write per change, and status exclusivity comes for free.
   - Alternatives:
     - A collection per status (like `watched`): this makes "exactly one status" a multi-doc transaction and needs three listeners.
     - Folder membership as subcollection docs: needs N reads to show a title's folders.
   - `folders` is an array of folder ids, updated with `arrayUnion`/`arrayRemove`.

2. **Folders are docs at `users/{uid}/folders/{id}`, as `{ name, createdAt }`.**
   - The ids come from Firestore auto-ids, so renaming a folder never touches titles.
   - Deleting a folder is a batched write: delete the folder doc, then `arrayRemove` its id from each title that holds it. The titles are already loaded client-side.
   - The 20-folder limit is checked on the client. The rules can't count docs cheaply; this is acceptable because the folders are per-user and the only cost is the user's own clutter.

3. **Missing `status` reads as `'planning'`.**
   - Titles saved before this change are defaulted when read, so no migration writes are needed.
   - The next status change writes the field.

4. **The review stores a number (1–10), not the emoji character.**
   - The emoji scale lives in one constant array, so it can be restyled later without rewriting data, and it sorts naturally.

5. **UI**
   - The sheet reuses the design system's `Modal`. A two-step view inside the same Modal is used: options, then the review picker shown after Watched is picked.
   - The emoji picker is a 5×2 grid of radio buttons (`role=radiogroup`) with the `pick` effect, which keeps it keyboard-accessible.
   - The note is a `<textarea maxlength=500>`.
   - The chips on My List replace the Watched tab. The selected chip is kept in the URL (`?f=watched` or `?f=<folderId>`), matching the existing `?tab=` pattern.

6. **Rules validate the shape.** In `list/{item}`:
   - `status in ['planning','watched','dropped']`
   - `review` absent, or `review.rating` an int from 1 to 10 and `review.note` (if present) a string of at most 500 characters
   - `folders` a list of at most 20 entries

   In `folders/{id}`:
   - `name` a string of 1–40 characters
   - only the owner can write

   The `watched` block is removed.

7. **`profiles/{uid}.count` stays the total number of titles in the list**, so the existing `syncCount` is unchanged.

## Risks / Trade-offs

- **[Old clients still running "Add to My List"]** They write docs without `status`. → Missing status reads as planning, and the rules allow `status` to be absent on create.
- **[Deleting a folder that holds many titles]** This costs one batched write of up to 500 operations. → The list size is personal and well under 500; the batch is chunked if that ever changes.
- **[Rules must be republished]** If the rules are stale, status writes are denied. → The publish is a task; the UI shows the existing "Couldn't update" toast on failure.

## Migration Plan

1. Ship the code, which reads a missing status as planning.
2. Publish the new `firestore.rules`.
3. Delete `src/lib/watched.svelte.ts` and its UI. No data needs moving.

Rollback: restore the previous rules and code. Extra fields on list docs are ignored by the old code.
