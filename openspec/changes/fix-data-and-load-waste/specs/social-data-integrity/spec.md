## Purpose

Keeps the people-related data in Firestore correct: every signed-in user has their records, the public saved count matches the real list, and follow relationships never end up half-written.

## ADDED Requirements

### Requirement: Sign-in record for every sign-in method
After any successful sign-in (popup or redirect), the system SHALL write the user's private record (user id, name, email, photo, creation time, last sign-in time) and public profile (name, photo). These records MUST be written once per actual sign-in, not on every app load, and MUST NOT need a database read first. Redirect sign-in errors MUST be shown to the user.

#### Scenario: Redirect sign-in
- **WHEN** the sign-in popup is blocked and the user completes sign-in by redirect
- **THEN** their private record and public profile exist afterwards

#### Scenario: Reopening the app
- **WHEN** a signed-in user reloads the app without signing in again
- **THEN** the private record is not written again

#### Scenario: Creation time is stable
- **WHEN** an existing user signs in again
- **THEN** their creation time is unchanged and their last sign-in time is updated

#### Scenario: Redirect sign-in fails
- **WHEN** sign-in by redirect returns an error
- **THEN** the sign-in page shows a "Sign-in failed" message

### Requirement: Saved count matches the list
The public saved count on a person's profile SHALL equal the number of titles in their list once the owner's app has seen the latest list.

#### Scenario: Saving from two devices
- **WHEN** a user saves the same title on two devices at about the same time
- **THEN** their list holds it once and their saved count goes up by one

#### Scenario: Missing or drifted count
- **WHEN** a user whose stored count is missing or wrong opens the app
- **THEN** the count is corrected to their list length

#### Scenario: Community and profile agree
- **WHEN** someone views a person in Community and then opens their profile
- **THEN** both show the same saved number

### Requirement: Follow records change together
Following and unfollowing SHALL update both sides of the relationship (who I follow, who follows them) together: both change or neither does.

#### Scenario: Unfollow fails midway
- **WHEN** an unfollow cannot be completed
- **THEN** both records remain, the button still shows "Following", and an error toast appears

### Requirement: Friends list loads efficiently and reports failure
The Friends tab SHALL fetch profiles in groups of up to 30, refetch only when the set of people changes, ignore responses for an outdated set, and show an error message when loading fails.

#### Scenario: Following someone from the Friends tab
- **WHEN** a user follows one more person while on the Friends tab
- **THEN** the list updates, and the profiles that were already loaded are not fetched one by one again

#### Scenario: Loading fails
- **WHEN** profile loading fails on the Friends tab
- **THEN** the tab shows "Couldn't load your friends. Try again in a moment." instead of an empty list
