## Why

You use two Google accounts and want both to manage the same My List: the same Planning, Watched and Dropped titles, the same reviews and the same folders. Firebase can't attach two Google logins to one user, so the two accounts have to share their data instead.

## What Changes

- **Account sheet: link another account.**
  - Type your other account's email and send an invite.
  - A warning popup explains the merge before the invite is sent.
  - A sent invite shows as pending and can be cancelled.
- **Receiving an invite.** The invited account sees it in its account sheet (with a dot on the avatar) and can Accept or Decline. Before accepting, a warning popup shows the real numbers: how many titles each list has, and how many are in both.
- **Merge on accept.**
  - The invited account's list, reviews and folders merge into the inviter's.
  - When a title is in both lists with a different status or review, the **newest change wins**.
  - Folders with the same name become one folder holding every title from both.
- **Live sync afterwards.** Both accounts read and write the one shared list, and every change appears on the other account automatically within about a second. There is no sync button.
- **Item times.** Every status, review and folder change now records when it happened, so "newest" can be decided. Items changed before this ships fall back to the time they were added.
- **Linking is permanent.**
  - There is no unlink in this change.
  - An account can be linked to only one other account.
  - An account that is already linked can't send or accept invites.
- **Profiles.** Both accounts' public profiles show the shared list. The inviter's review-privacy setting applies to it.

## Capabilities

### New Capabilities
- `linked-accounts`: inviting a second account by email, the warnings before inviting and accepting, merging with newest-wins, shared live access afterwards, and the one-link limit.

### Modified Capabilities
<!-- none: no specs have been archived to openspec/specs yet. This builds on the in-flight add-list-statuses-folders change (statuses, reviews, folders). -->

## Impact

- **Code:**
  - `src/lib/watchlist.svelte.ts`:
    - reads and writes the list owner's data, which is yours or the linked owner's
    - stamps `updatedAt` on every change
  - New `src/lib/link.svelte.ts`: invites, accepting and merging.
  - `src/lib/app/AccountSheet.svelte`: the link section and both warning popups.
  - `src/lib/app/TopBar.svelte`: a dot on the avatar while an invite is waiting.
  - `src/lib/social.svelte.ts`: `listOf` follows the link.
- **Firestore:**
  - New `invites/{email}` documents and `users/{owner}/members/{uid}` documents.
  - New `profiles/{uid}.listOwner` field.
  - List, review and folder writes are allowed for the owner's linked member.
  - Reviews accept an `updatedAt` field.
  - `firestore.rules` must be republished.
- **Data:** the invited account's own `users/{uid}/…` data is left untouched after merging, as an unused backup. Nothing is deleted.
