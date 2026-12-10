## Purpose

Lets a signed-in user track titles in My List with one status each (planning, watched, dropped), give watched titles a 10-step emoji review, and group titles into their own folders.

## ADDED Requirements

### Requirement: One status per saved title
Every title in My List SHALL have exactly one status: Planning to watch, Watched or Dropped. These three statuses are fixed, and users cannot add, rename or delete them. Titles saved before this change SHALL be treated as Planning to watch.

#### Scenario: Save with a status
- **WHEN** the user opens the My List options on a title not in their list and picks "Planning to watch"
- **THEN** the title is added to My List with status Planning to watch

#### Scenario: Change status
- **WHEN** a title is Planning to watch and the user picks "Dropped"
- **THEN** the title's status becomes Dropped and it stays in My List once, not twice

#### Scenario: Legacy saved title
- **WHEN** a title was saved before statuses existed
- **THEN** it shows as Planning to watch

### Requirement: Options sheet on the detail page
The detail page's My List button SHALL open a sheet that offers:
- the three statuses, with the current one marked
- the user's folders as toggles, plus "New folder"
- "Remove from My List" when the title is saved

The button label SHALL reflect the current state: "Add to My List" when the title isn't saved, otherwise the status, plus the review emoji when the title is Watched.

#### Scenario: Unsaved title
- **WHEN** the title is not in My List
- **THEN** the button reads "Add to My List" and the sheet does not offer Remove

#### Scenario: Remove
- **WHEN** the user picks "Remove from My List"
- **THEN** the title, its status, its review and its folder memberships are removed

#### Scenario: Add to a folder from the sheet
- **WHEN** the user toggles a folder on for a title that isn't saved yet
- **THEN** the title is saved as Planning to watch and added to that folder

### Requirement: Emoji review for watched titles
When a user sets a title to Watched, the system SHALL ask for a review. The review is a choice of exactly one of 10 emoji on a worst-to-best scale, in this order: 🤮 😖 😴 😕 😐 🙂 😊 😄 🤩 🤯 (stored as 1–10). It can include an optional note of at most 500 characters. The user MAY skip the review and add or edit it later. Leaving the Watched status SHALL clear the review.

#### Scenario: Review on watched
- **WHEN** the user picks Watched, taps 🤩 and saves with the note "rewatching soon"
- **THEN** the title is Watched with review 9 (🤩) and that note

#### Scenario: Skip the review
- **WHEN** the user picks Watched and skips the review
- **THEN** the title is Watched with no review, and the review can be added later from the sheet

#### Scenario: Note too long
- **WHEN** the note is over 500 characters
- **THEN** the review is not saved and the user is told the limit

#### Scenario: Leaving Watched clears the review
- **WHEN** a Watched title with a review is changed to Dropped
- **THEN** the review is removed

### Requirement: User folders
A user SHALL be able to create, rename and delete their own folders. Each folder has a name of 1–40 characters, and a user can have at most 20 folders. A title can be in any number of folders, independent of its status. Deleting a folder SHALL NOT remove its titles from My List.

#### Scenario: Create a folder
- **WHEN** the user creates a folder named "Date night"
- **THEN** it appears as a chip on My List and as a toggle in the detail sheet

#### Scenario: Delete a folder
- **WHEN** the user deletes "Date night", which holds 3 titles
- **THEN** the folder is gone and the 3 titles stay in My List with their statuses

#### Scenario: Folder limit
- **WHEN** the user already has 20 folders and tries to create another
- **THEN** creation is refused with a message

#### Scenario: Add titles from the folder view
- **WHEN** the user opens a folder on My List and chooses "Add titles"
- **THEN** they can pick from titles already in My List, and the picked titles join the folder

### Requirement: Filter My List by status and folder
The My List tab SHALL show chips in this order:
- All
- Planning to watch
- Watched
- Dropped
- each of the user's folders
- New folder

Selecting a chip SHALL show only the matching titles in the poster grid. The page tabs SHALL be My List and Social, and there is no separate Watched tab.

#### Scenario: Filter to Watched
- **WHEN** the user selects the Watched chip
- **THEN** only Watched titles are shown, each with its review emoji

#### Scenario: Empty filter
- **WHEN** a chip matches no titles
- **THEN** an empty state explains how to add titles to it

### Requirement: Public visibility and ownership
Statuses, reviews and folders SHALL be readable by any signed-in user and writable only by their owner. Writes with an unknown status, a review outside 1–10, a note over 500 characters, or a folder name outside 1–40 characters SHALL be rejected by the database rules. Another user's public list SHALL show each title's status and review emoji.

#### Scenario: Viewing someone's list
- **WHEN** a signed-in user opens another user's profile
- **THEN** they see that user's titles with status and review emoji, and can filter by status

#### Scenario: Invalid write rejected
- **WHEN** a client writes a status of "finished" or a review of 11
- **THEN** the database rejects the write

#### Scenario: Writing someone else's list
- **WHEN** a user tries to change another user's status, review or folders
- **THEN** the database rejects the write
