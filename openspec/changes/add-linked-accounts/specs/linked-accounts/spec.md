## Purpose

Lets one person link two of their own Google accounts so both manage a single shared My List (statuses, reviews and folders), merged once with newest-wins and kept in sync live afterwards.

## ADDED Requirements

### Requirement: Invite another account by email
A signed-in user who is not linked SHALL be able to invite another account by typing its email in the account sheet. The system SHALL refuse:
- the user's own email
- an invalid email
- any invite from an account that is already linked

Each user can have at most one pending sent invite, and the sender MAY cancel it. The invite SHALL NOT depend on the other account being discoverable.

#### Scenario: Send an invite
- **WHEN** the user enters their other account's email and confirms the warning
- **THEN** an invite is created and the sheet shows it as pending, with Cancel

#### Scenario: Own email
- **WHEN** the user enters their own email
- **THEN** no invite is sent and the user is told they can't invite themselves

#### Scenario: Cancel
- **WHEN** the sender cancels a pending invite
- **THEN** the invite is removed and the other account no longer sees it

### Requirement: Warning before inviting
Before an invite is sent, the system SHALL show a confirmation popup. It explains that:
- accepting merges both lists into one
- when a title differs between the two lists, the newest change is kept and the other is lost
- both accounts can then edit everything
- linking can't be undone

The invite SHALL be sent only after the user confirms.

#### Scenario: Back out
- **WHEN** the user taps Cancel in the warning
- **THEN** no invite is sent

### Requirement: Receive and answer an invite
An account with a pending invite addressed to its sign-in email SHALL see the invite in its account sheet, with the sender's name and email, and a marker on its avatar. It SHALL be able to Accept or Decline. Declining removes the invite.

#### Scenario: Invite appears
- **WHEN** account B signs in while account A's invite to B's email is pending
- **THEN** B's avatar shows a marker and the account sheet shows "A wants to share a list with you", with Accept and Decline

#### Scenario: Decline
- **WHEN** B declines
- **THEN** the invite is removed and both lists stay as they were

### Requirement: Warning before accepting
Before merging, the system SHALL show a confirmation popup. It states:
- the number of titles in each list
- the number of titles that are in both
- that differing titles keep the newest change
- that folders merge by name
- that this can't be undone

The merge SHALL start only after the user confirms.

#### Scenario: Counts shown
- **WHEN** B taps Accept on an invite from A, where B has 12 titles, A has 30, and 4 are in both
- **THEN** the popup says 12 and 30 titles, 4 in both, before anything changes

### Requirement: Merge with newest-wins
On a confirmed accept, the system SHALL merge the invited account's titles, reviews and folders into the inviter's list:
- A title in only one list is kept.
- For a title in both, the version with the later change time is kept, covering its status, its review and its folders. An item with no change time uses the time it was added.
- Folders with the same name, ignoring case, become one folder whose titles are the union.
- The combined folder count SHALL NOT exceed the folder limit. Extra folders beyond the limit are dropped, and their titles stay in the list.

The invited account's original data SHALL be left untouched.

#### Scenario: Newer review wins
- **WHEN** A has Dune as Watched 😐, changed last week, and B has Dune as Watched 🤩 "loved it", changed today
- **THEN** after the merge, Dune is Watched 🤩 "loved it" for both accounts

#### Scenario: Only in one list
- **WHEN** B has Inception as Planning and A doesn't have it
- **THEN** after the merge, Inception is Planning in the shared list

#### Scenario: Same-name folders
- **WHEN** both have a folder named "Date night"
- **THEN** the shared list has one "Date night" folder containing all the titles from both

### Requirement: Shared live list
After linking, both accounts SHALL read and write the same list, reviews and folders. A change made on either account SHALL appear on the other automatically, without a manual sync. Both accounts' public profiles SHALL show the shared list, and the inviter's review-privacy setting SHALL apply to its reviews.

#### Scenario: Live update
- **WHEN** A marks a title Watched on the phone while B has My List open on the laptop
- **THEN** B's My List shows it as Watched within a few seconds, without a reload

### Requirement: One permanent link
An account SHALL be linked to at most one other account. Linking is permanent: no unlink is offered. An account that is linked, or that already has a linked member, SHALL NOT be able to send or accept invites. The database rules SHALL let only the list's owner and its one linked member write the shared data, and only an account holding a valid invite SHALL be able to join.

#### Scenario: Already linked
- **WHEN** a linked account opens the account sheet
- **THEN** it shows "Shared with <other email>" and no invite controls

#### Scenario: Join without an invite
- **WHEN** a client tries to add itself as a member of someone's list without a pending invite to its email from that person
- **THEN** the database rejects the write
