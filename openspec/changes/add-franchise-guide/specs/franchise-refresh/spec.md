## Purpose

Keeps the shared franchise data complete and trustworthy. Movies come from TMDB collections. Series and titles TMDB leaves out come from users' own Gemini keys, and the server checks every title on TMDB before saving it. Checks run automatically once a month and on demand, without a user's key ever leaving their device.

## ADDED Requirements

### Requirement: Shared franchise data is written only by the server
Franchise data SHALL be stored once for all users. Every signed-in user MUST be able to read it. No client MUST be able to create, change or delete it directly. Every write MUST go through the server, which MUST reject requests without a valid signed-in user.

#### Scenario: Direct client write
- **WHEN** a signed-in client tries to write a franchise document directly
- **THEN** the database rejects the write

#### Scenario: Unauthenticated refresh
- **WHEN** a request to refresh or create a franchise arrives without a valid user token
- **THEN** the server rejects it and nothing changes

### Requirement: Franchises seeded from TMDB collections
Creating a franchise from a TMDB collection SHALL store that collection's movies (with posters, names, years, release dates), marked as coming from TMDB, with the collection's name and backdrop as the franchise name and thumbnail. Creating a franchise that already exists for that collection MUST return the existing one instead of a duplicate.

#### Scenario: Two users open the same collection
- **WHEN** two users open the same not-yet-stored TMDB collection at about the same time
- **THEN** exactly one franchise exists for it afterwards, and both see it

### Requirement: Every title is checked on TMDB by the server
A refresh or AI build SHALL send the AI's suggested titles (name, year, movie or series) to the server. The server MUST match each suggestion to a TMDB title itself and keep only suggestions with a match. Suggestions with no match MUST be dropped. The user's Gemini key MUST NOT be sent to the server.

#### Scenario: Made-up title
- **WHEN** the AI suggests a title that does not exist on TMDB
- **THEN** it is not added to the franchise

#### Scenario: Key stays on the device
- **WHEN** any refresh runs
- **THEN** the requests to the app's server contain the AI's suggestions and the user token, and no Gemini key

### Requirement: Merge rules
A refresh SHALL add newly matched titles and keep every existing title. Titles from TMDB collections MUST never be removed or replaced by AI results. The same title MUST NOT appear twice. A single refresh MUST NOT add more than 50 titles, and a franchise MUST NOT hold more than 300. After a refresh, the TMDB collection movies MUST also be re-read, so new movies TMDB has added appear too. Each added title MUST record that it came from AI and which user's refresh added it.

#### Scenario: New series added
- **WHEN** a refresh finds a new series in the franchise
- **THEN** it is added at its release-date position, and every earlier title is still there

#### Scenario: AI omits a TMDB movie
- **WHEN** the AI's answer leaves out a movie that came from the TMDB collection
- **THEN** that movie stays in the franchise

#### Scenario: Oversized answer
- **WHEN** a refresh would add 80 new titles
- **THEN** at most 50 are added

### Requirement: Automatic monthly check
When a user with a Gemini key opens a franchise whose last successful check is more than 30 days ago, or which has never been checked, a refresh SHALL start in the background on that user's device. The page MUST stay usable while it runs, and new titles MUST appear when it finishes. Users without a key MUST NOT trigger it.

#### Scenario: Stale franchise opened
- **WHEN** a user with a key opens a franchise last checked 35 days ago
- **THEN** a refresh runs in the background, and any new titles appear without a reload

#### Scenario: Recently checked
- **WHEN** a user with a key opens a franchise checked 10 days ago
- **THEN** no refresh runs

### Requirement: Manual check with a shared cooldown
A franchise page SHALL offer "Check for new titles" to users with a Gemini key. It MUST be refused when any user's check of that franchise succeeded in the last 24 hours, and the button MUST then say when it can be used again. A successful check MUST show how many titles were added.

#### Scenario: Manual check
- **WHEN** a user taps "Check for new titles" on a franchise last checked 3 days ago
- **THEN** a refresh runs and the user sees how many titles were added (possibly none)

#### Scenario: Cooldown
- **WHEN** another user checked the franchise 2 hours ago
- **THEN** the button is disabled and shows when it can be used again

### Requirement: One refresh at a time per franchise
Only one refresh of a franchise SHALL run at a time, across all users. A refresh MUST first claim the franchise on the server. The claim MUST be refused while another claim is active, and expire after 3 minutes if its refresh never completes. Completing a refresh without holding the claim MUST be refused.

#### Scenario: Two users at once
- **WHEN** two users with keys open the same stale franchise at the same moment
- **THEN** only one refresh runs, and the other user just sees the result when it is saved

#### Scenario: Abandoned refresh
- **WHEN** a user closes the app in the middle of a refresh
- **THEN** another user can start a refresh of that franchise 3 minutes later

### Requirement: Failed refresh changes nothing
If the AI call, TMDB matching or saving fails, the franchise data SHALL stay as it was, the last-check time MUST NOT change, and the claim MUST be released. A manual check MUST show the error. An automatic check MUST fail silently.

#### Scenario: Gemini rejects the key
- **WHEN** a manual check fails because the user's Gemini key is rejected
- **THEN** the franchise is unchanged, the user sees the key error, and another check can start right away
