## Purpose

Stores a profile record for each signed-in user in the database, so later features can attach data to a known user.

## ADDED Requirements

### Requirement: Profile created on first sign-in
The system SHALL create a profile record for a user on their first successful sign-in, containing their user id, display name, email, photo URL and creation time.

#### Scenario: First sign-in
- **WHEN** a user signs in for the first time
- **THEN** a profile record keyed by their user id exists with those fields

#### Scenario: Returning user
- **WHEN** an existing user signs in again
- **THEN** their existing profile is kept (creation time unchanged) and the last sign-in time is updated

### Requirement: Owner-only access
The system MUST allow a user to read and write only their own profile record.

#### Scenario: Reading another user's profile
- **WHEN** a signed-in user requests another user's profile record
- **THEN** the request is denied

#### Scenario: Signed-out access
- **WHEN** an unauthenticated client requests any profile record
- **THEN** the request is denied
