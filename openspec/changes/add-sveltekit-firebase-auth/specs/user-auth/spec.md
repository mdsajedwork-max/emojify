## Purpose

Lets people sign in to Emojify with their Google account in one click and keeps protected pages limited to signed-in users.

## ADDED Requirements

### Requirement: One-click Google sign-in
The system SHALL let a signed-out user sign in with their Google account from a single "Sign in with Google" button.

#### Scenario: Successful sign-in
- **WHEN** a signed-out user clicks "Sign in with Google" and completes the Google consent
- **THEN** the user is signed in and sees their display name and avatar

#### Scenario: Sign-in cancelled
- **WHEN** the user closes the Google popup without completing it
- **THEN** the user stays signed out and sees no error page, only a dismissible message

### Requirement: Sign-out
The system SHALL let a signed-in user sign out.

#### Scenario: User signs out
- **WHEN** a signed-in user clicks "Sign out"
- **THEN** the user is signed out and returned to the home page

### Requirement: Session persistence
The system SHALL keep the user signed in across page reloads until they sign out.

#### Scenario: Reload while signed in
- **WHEN** a signed-in user reloads the page
- **THEN** the user is still signed in

### Requirement: Protected pages
The system SHALL show protected pages only to signed-in users.

#### Scenario: Signed-out user opens a protected page
- **WHEN** a signed-out user navigates to a signed-in page such as `/home`
- **THEN** the user is redirected to the home page with the sign-in button
