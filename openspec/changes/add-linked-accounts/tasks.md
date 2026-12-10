## 1. Change times

- [ ] 1.1 In `src/lib/watchlist.svelte.ts`, write `updatedAt: serverTimestamp()` on every list-item write (`setStatus`, `toggleFolder`) and every review write (`setReview`, and reviews written by `setStatus`). Verify: after changing a title's status in the app, its Firestore document has `updatedAt`.

## 2. Shared-list targeting

- [ ] 2.1 In `watchlist.svelte.ts`, resolve `owner = profiles/{me}.listOwner ?? me`, listen to it live, and point every listener and write (list, reviews, folders, folder delete) at `users/{owner}/…`. Restart the listeners when the owner changes. Verify: with no link, My List behaves exactly as before, and `svelte-check` passes.
- [x] 2.2 Make `listOf(uid)` in `src/lib/social.svelte.ts` follow `profiles/{uid}.listOwner`. Verify: `svelte-check` passes. Checked end to end in 6.2.

## 3. Firestore rules

- [ ] 3.1 Update `firestore.rules`:
  - `invites/{email}`: the sender creates, updates and deletes; the recipient reads and deletes by matching `request.auth.token.email.lower()`.
  - `users/{uid}/members/{member}`: create only with a valid invite from `uid`; readable by `uid` and `member`; no delete.
  - list, reviews and folders: writable by the owner or a member; the reviews `hasOnly` gains `updatedAt`.
  - profiles: `listOwner` only when that membership exists.

  Verify: the rules editor accepts the file.
- [ ] 3.2 Publish the rules after the user confirms. Verify in the browser:
  - joining someone's list without an invite is rejected
  - a member's write to the owner's list succeeds

## 4. Invites and merge (`src/lib/link.svelte.ts`)

- [ ] 4.1 Add live state for my sent invite, an incoming invite (`invites/{my email}`) and my link status (`listOwner`, members). Add `sendInvite(email)`, with checks for your own email, a bad email and already being linked; `cancelInvite()`; and `declineInvite()`. Verify: sending creates the document, and cancelling or declining removes it.
- [x] 4.2 `preview(invite)` returns the title counts for mine, theirs and both. `acceptInvite(invite)` creates the membership, reads the owner's data, merges with newest-wins and folders by name with remapped ids, writes in batches of at most 450, then sets `listOwner` and deletes the invite. Verify with a small `demo()` assert check on the pure merge function, covering:
  - newer wins
  - only in one list
  - same-name folders
  - the folder limit

## 5. UI

- [ ] 5.1 In `AccountSheet.svelte`, add the "Link another account" field, the invite warning popup, a pending row with Cancel, and a "Shared with <email>" view when linked. Verify visually on a phone (375px).
- [ ] 5.2 Add the incoming-invite card with Accept and Decline. Accept opens the counts warning popup, then shows merge progress with a success or error toast. In `TopBar.svelte`, show a dot on the avatar while an invite is waiting. Verify visually.

## 6. End-to-end

- [ ] 6.1 With both of the user's accounts, have one invite the other, check the second sees the invite and the counts, then accept. Verify:
  - a title in both lists keeps the newer version
  - same-name folders merge
- [ ] 6.2 After linking, check that:
  - a status change on one account appears on the other without a reload
  - both public profiles show the shared list
  - an already-linked account sees no invite controls
