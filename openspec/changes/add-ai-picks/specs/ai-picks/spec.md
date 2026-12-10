## Purpose

Lets each person get title suggestions that fit both their stated mood and their own list and reviews, using a Google Gemini API key they bring themselves and that stays on their device.

## ADDED Requirements

### Requirement: Bring-your-own Gemini key in the Account sheet
The Account sheet SHALL have an AI picks section where the signed-in person can paste a Gemini API key, save it, and remove it. The section SHALL link to where a free key can be created and SHALL state that their titles, ratings and notes are sent to Google when they ask for picks.

#### Scenario: Valid key is saved
- **WHEN** the person pastes a key and taps Save, and Google accepts the key
- **THEN** the key is stored and the section shows that the key works

#### Scenario: Rejected key is not saved
- **WHEN** the person saves a key that Google rejects
- **THEN** the key is not stored and the section shows that the key was rejected

#### Scenario: Google unreachable while saving
- **WHEN** the person saves a key and Google cannot be reached
- **THEN** the key is not stored and the section says Google couldn't be reached

#### Scenario: Key removed
- **WHEN** the person taps Remove key
- **THEN** the key is deleted from the device and the AI tab returns to its no-key state

### Requirement: The key stays on the device
The key SHALL be stored only on the device where it was entered and SHALL be sent only to Google's Gemini API. It MUST NOT be sent to or stored in the app's database, the app's server, server logs, URLs or the app's source code. Signing out SHALL delete the key from the device.

#### Scenario: Another device has no key
- **WHEN** the person signs in on a second device after saving a key on the first
- **THEN** the second device shows the no-key state until a key is entered there

#### Scenario: Key never reaches the app's backend
- **WHEN** the person saves a key and requests picks
- **THEN** no request to the app's own server or database contains the key

#### Scenario: Sign out clears the key
- **WHEN** the person signs out
- **THEN** the key is no longer stored on that device

### Requirement: No-key state
Without a stored key, the AI tab SHALL explain that picks need the person's own Gemini key, how to get one for free, and SHALL offer a way to open the Account sheet's AI picks section. No request to Gemini SHALL be made.

#### Scenario: AI tab without a key
- **WHEN** the person opens the AI tab with no key on this device
- **THEN** they see the explanation and an action that opens the AI picks section of the Account sheet

### Requirement: Mood-based picks
With a key stored, the AI tab SHALL let the person enter a free-text mood or tap a mood chip, choose any of Movies, TV and Anime (all selected by default, at least one required), and request picks. Each request SHALL send Gemini the person's mood, chosen kinds and a profile of their list: titles they rated with rating and note, titles they dropped, and titles they are watching or planning. While a request runs, requesting again SHALL be disabled.

#### Scenario: Picks for a typed mood
- **WHEN** the person types "cozy and short, nothing sad" and taps Go
- **THEN** a row of up to 12 titles appears, each with a short reason tied to the person's own taste

#### Scenario: Kinds narrow the picks
- **WHEN** only Anime is selected and the person requests picks
- **THEN** every pick shown is anime

#### Scenario: No kind selected
- **WHEN** the person deselects Movies, TV and Anime
- **THEN** the request cannot be sent until at least one kind is selected

#### Scenario: Empty list
- **WHEN** the person has nothing in My List and requests picks
- **THEN** picks are still made from the mood alone

### Requirement: Only real, new titles are shown
Every title Gemini suggests SHALL be matched to a TMDB title of the requested kind before it is shown. Suggestions with no confident match, duplicates, and titles already in the person's list SHALL NOT be shown. Each shown pick SHALL open that title's page like any other poster.

#### Scenario: Invented title dropped
- **WHEN** Gemini suggests a title that has no matching TMDB title
- **THEN** that suggestion is not shown

#### Scenario: Already-saved title dropped
- **WHEN** Gemini suggests a title already in the person's list
- **THEN** that suggestion is not shown

#### Scenario: Nothing survives
- **WHEN** no suggestion matches a new TMDB title
- **THEN** the tab says nothing new matched and suggests trying another mood

### Requirement: Readable failures
Failures of a picks request SHALL show a readable message and leave the rest of the app working, distinguishing at least: key no longer accepted, rate limit reached, AI model unavailable, and Google unreachable.

#### Scenario: Key revoked after saving
- **WHEN** a request fails because Google no longer accepts the stored key
- **THEN** the tab says the key was rejected and offers to open the AI picks section

#### Scenario: Rate limited
- **WHEN** Google answers that the key's rate limit is reached
- **THEN** the tab says Gemini is busy and to try again shortly, without retrying on its own

### Requirement: Picks follow the person's vibe, not just genre
Each request SHALL ask Gemini to work out the person's taste beyond genre (tone, emotional weight, pacing, themes, storytelling and art style) from their ratings and notes, treating low ratings and dropped titles as things to avoid. The AI tab SHALL show that read of their taste above the picks, with how many titles it was based on, and each pick's reason SHALL name a title from their list it resembles.

#### Scenario: Taste summary shown
- **WHEN** picks arrive
- **THEN** a short "How the AI reads your taste" summary appears above them, saying how many list titles it used

#### Scenario: Reason names a title from the list
- **WHEN** a pick is shown
- **THEN** its reason refers to a title in the person's list and how the pick feels like it
