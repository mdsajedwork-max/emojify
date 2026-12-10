## Context

My List data lives per account. `src/lib/watchlist.svelte.ts` listens live to all three of these:
- `users/{uid}/list/{type-id}` (status, folders, `addedAt`)
- `users/{uid}/reviews/{type-id}` (rating and note; kept separate so they can be private through `profiles/{uid}.reviewsPublic`)
- `users/{uid}/folders/{id}` (name, emoji)

It also keeps `profiles/{uid}.count` in step with the list. Public lists are read by `listOf(uid)` in `src/lib/social.svelte.ts`. The `emails/{email}` lookup only exists while a person is discoverable. The account sheet is `src/lib/app/AccountSheet.svelte`. See proposal.md for the reasons, and specs/linked-accounts/spec.md for the requirements.

## Goals / Non-Goals

**Goals:**
- No data migration: the inviter's existing `users/{owner}/…` data becomes the shared list in place.
- Stay on the free Spark plan: client-side only, with access enforced by the database rules.

**Non-Goals:**
- Unlinking, or groups of more than two accounts.
- Separate reviews for each account.
- Sharing with other people. This feature is for one person's own accounts.

## Decisions

1. **The inviter's data is the shared list; the member points at it.**
   - The invited account (the member) gets `profiles/{member}.listOwner = ownerUid`. Its app then reads and writes `users/{owner}/…` instead of its own.
   - Alternative: moving everything to a new `libraries/{id}` collection. That would need every existing list migrated and every rule rewritten, for no gain with only two accounts.
   - The link lives on the public profile so that `listOf` and the profile page can follow it for anyone.

2. **Membership is a document that only a valid invite can create.**
   - `invites/{toEmailLowercased}` holds `{ from: ownerUid, fromName, fromEmail, at }`, created by the sender.
   - The recipient reads it by its own sign-in email (`request.auth.token.email.lower()`), so the recipient doesn't need to be discoverable.
   - Accepting creates `users/{owner}/members/{member}` as `{ email, name, at }`. The rule only allows that create when `get(invites/<caller's email>).data.from == owner`.
   - List, review and folder writes are then allowed with `isMe(uid) || exists(users/uid/members/request.auth.uid)`.
   - Members can't be deleted, so the link is permanent.
   - Setting `profiles/{me}.listOwner` is only allowed when that membership exists.

3. **One link per account, checked by the client.** Before inviting or accepting, the client checks that:
   - the user has no `listOwner`
   - the user has no `members` documents
   - the other side passes the same checks, read at accept time

   The rules enforce that you can only join with a valid invite. "At most one" is the client's job.
   - Alternative: a counter in the rules. It's more complex, and accepting a second invite only affects the person's own two accounts.

4. **"Newest" is an `updatedAt` stamp on every change.**
   - `setStatus`, `setReview`, `toggleFolder` and folder renames write `updatedAt: serverTimestamp()` on the list item, and on the review document.
   - The review rule's `hasOnly` gains `updatedAt`.
   - Merge compares `updatedAt ?? addedAt` per title, covering both the list document and the review. Whichever side wins supplies the whole title (status, review, folders).

5. **The merge runs on the accepting client, in batches of at most 450 writes.** Order:
   1. Create the membership. This makes the owner's reviews and writes accessible.
   2. Read the owner's list, reviews and folders.
   3. Build the merged result. Folders match by lowercase name, and the member's folder ids are remapped to the owner's ids. New folders are created up to the 20-folder limit.
   4. Write only the titles where the member's version wins or is missing from the owner's list.
   5. Set `profiles/{me}.listOwner` and delete the invite.

   If it fails partway, retrying Accept is safe: the membership already exists and the writes are idempotent upserts. The member's own `users/{member}/…` data is never touched.

6. **`watchlist.svelte.ts` targets `owner = myProfile.listOwner ?? myUid`.**
   - Its listeners restart when `listOwner` changes, using the same restart-on-user-change effect it has today.
   - `syncCount` keeps updating the signed-in user's own `profiles/{me}.count` with the shared list's size, so both profiles show the same count.

7. **UI goes in the account sheet.**
   - **Not linked:** a "Link another account" field, then the invite warning `Modal`, then a pending-invite row with Cancel.
   - **Incoming invite:** a card with Accept and Decline. Accept opens the counts warning, then shows progress while merging.
   - **Linked:** "Shared with <email>".
   - **TopBar:** a dot on the avatar while an invite is waiting. The invite is watched live by `link.svelte.ts`.

## Risks / Trade-offs

- **[An old item edited before `updatedAt` existed loses to an older-but-stamped item]** → Falling back to `addedAt` is the best available signal. The accept warning says the newest change wins.
- **[Both accounts invite each other at the same time]** → The client refuses to accept while you have a pending sent invite (cancel it first), and refuses if the inviter already has `listOwner` set.
- **[Rules cost an extra document read per shared write (`exists` on members)]** → This is one read per write, small on Spark quotas.
- **[No unlink]** → This is the user's choice. The member's original data stays untouched in `users/{member}/…`, so an unlink can be added later.

## Migration Plan

1. Ship the code. With no links, `owner == me`, so behaviour is unchanged. Items gain `updatedAt` as they're edited.
2. Publish `firestore.rules`.
3. Link the accounts.

Rollback: restore the previous rules and code. A member would then see its own old list again.
