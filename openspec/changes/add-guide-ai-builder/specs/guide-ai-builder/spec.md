## Purpose

Lets users create a franchise guide, or extend an existing one, with AI. They anchor it to a real example title and describe what to include, then review the AI's titles before anything is saved for everyone. The description is remembered so later refreshes follow it.

## ADDED Requirements

### Requirement: New guide form from the "+" button
The Guides tab SHALL show a "+" button to the right of the search box. For a user with a Gemini key, it MUST open a "New guide" form with three fields:
- a name (required, up to 100 characters, prefilled with the current search text);
- an example title (required, chosen from a search of movies and series);
- a description of what the guide should include (required, up to 500 characters).

"Ask AI" MUST stay disabled until all three are filled. The empty-search "Build with AI" button MUST open the same form, prefilled with the search text.

#### Scenario: Opening the form
- **WHEN** a user with a key types "star wars" in the Guides search and taps "+"
- **THEN** the New guide form opens with the name "star wars", an empty example title and an empty description

#### Scenario: Incomplete form
- **WHEN** the form has a name and a description but no example title
- **THEN** "Ask AI" is disabled

#### Scenario: From an empty search
- **WHEN** a search finds nothing and the user taps "Build with AI"
- **THEN** the New guide form opens prefilled with the search text instead of building right away

### Requirement: Preview before saving
After "Ask AI", the system SHALL show the titles the AI suggested that were found on TMDB (poster, name, year, movie or series) and the number of suggestions that were not found. It MUST NOT save anything at this point. Every found title MUST start ticked. The user MAY untick any title except the example title, which is always included. Confirming MUST save only the ticked titles plus the example title. Cancelling MUST save nothing. If no title other than the example title is found, the preview MUST say so, and the user can still create the guide with just the example title, or go back and edit the description.

#### Scenario: Unticking a wrong pick
- **WHEN** the preview lists 31 titles and the user unticks "LEGO Star Wars: The Freemaker Adventures" before confirming
- **THEN** the saved guide has the other 30 titles plus the example title, and not the unticked one

#### Scenario: Cancelled preview
- **WHEN** the user closes the preview without confirming
- **THEN** no guide is created or changed

#### Scenario: Made-up titles
- **WHEN** the AI suggests 3 titles that don't exist on TMDB
- **THEN** they are not in the preview, and the preview shows "3 not found"

### Requirement: Ask again from the preview
The preview SHALL offer a text box (up to 300 characters) where the user can say what is missing, plus "Ask AI again". Asking again MUST send the AI the guide's name, the description, the example title (for a new guide), the user's note, and the titles already in the preview, so they aren't repeated. New titles found on TMDB MUST be added to the preview, ticked, and marked as new. Titles already in the preview MUST keep their ticks. Nothing MUST be saved by asking again. A failed recheck MUST leave the preview as it was and show the error.

#### Scenario: Missing series
- **WHEN** the preview lacks the animated series and the user writes "the animated series are missing, like The Clone Wars" and taps "Ask AI again"
- **THEN** the series found on TMDB are added to the preview, ticked and marked "New", and the titles the user had unticked stay unticked

#### Scenario: Nothing new
- **WHEN** a recheck finds no title that isn't already in the preview
- **THEN** the preview is unchanged and the user is told nothing new was found

### Requirement: The server re-checks what is saved
Saving SHALL send the kept titles to the server, which MUST match each one on TMDB again and keep only matches. The example title MUST be confirmed to exist on TMDB by its id. Saving MUST be refused if the example title doesn't exist. The user's Gemini key MUST NOT be sent to the app's server at any step.

#### Scenario: Tampered save
- **WHEN** a save request includes a title name that doesn't exist on TMDB
- **THEN** that title is not saved, and the rest are

#### Scenario: Key stays on the device
- **WHEN** a user previews and saves a guide
- **THEN** no request to the app's server contains their Gemini key

### Requirement: Duplicate handling for new guides
Once an example title is chosen, the form SHALL list any existing guides that already contain it. For each, it MUST offer "Add to <guide name>", which switches to adding titles to that guide (keeping the description). The user MAY instead choose to create a separate guide. Creating a guide whose name matches an existing guide's name (ignoring case, accents and punctuation) MUST be refused with a link to that guide. It MUST never silently merge into it.

#### Scenario: Example title already in a guide
- **WHEN** the user picks "Return of the Jedi" as the example title and "Star Wars Collection" contains it
- **THEN** the form shows "Already in Star Wars Collection" with "Add to Star Wars Collection" and "Create a separate guide"

#### Scenario: Name taken
- **WHEN** the user tries to create "Star Wars Collection" again
- **THEN** creation is refused, the form links to the existing guide, and nothing is changed

### Requirement: Add titles with AI to an existing guide
A guide page SHALL offer "Add titles with AI" to users with a Gemini key. It MUST open the form with only the description, prefilled with the guide's saved description if it has one. It goes through the same preview. Confirming MUST add the ticked titles to the guide, keeping every title it already has, under the same per-run (50) and total (300) limits as refreshes. It MUST be refused while a refresh of that guide is running, and MUST NOT be subject to the 24-hour "Check for new titles" cooldown. Titles already in the guide MUST be shown in the preview as "already in the guide" and not counted as new.

#### Scenario: Adding the Star Wars series
- **WHEN** a user opens "Star Wars Collection", taps "Add titles with AI", describes "all live-action and animated Star Wars series", and confirms the preview
- **THEN** the series are added at their release-date positions and the 9 movies are still there

#### Scenario: A refresh is running
- **WHEN** another user's refresh of the guide is in progress and the user confirms an addition
- **THEN** the addition is refused with a message to try again in a few minutes, and the preview stays open

### Requirement: Saved description guides later refreshes
The description used to create a guide, or the edited description used to add titles to it, SHALL be saved on the guide and shown on its page. Every later refresh of that guide (automatic or "Check for new titles") MUST give the AI the saved description together with the guide's name. Guides without a description MUST keep working as before.

#### Scenario: Refresh follows the description
- **WHEN** a guide saved with "no LEGO or parody specials" is refreshed a month later
- **THEN** the AI request for that refresh includes that description

#### Scenario: Description edited when adding
- **WHEN** a user changes the prefilled description while adding titles and confirms
- **THEN** the guide's saved description becomes the new text

### Requirement: No-key state
For users without a Gemini key, the "+" button and "Add titles with AI" SHALL show the existing hint that links to adding a key in the Account sheet, instead of the form.

#### Scenario: Tapping "+" without a key
- **WHEN** a user without a key taps "+"
- **THEN** they see the add-a-key hint and no form opens
