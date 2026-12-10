## Purpose

Let every visitor choose their UI theme (and Emojify's color mode) once, before using the app, with a preview of how the home page will look.

## ADDED Requirements

### Requirement: Show the picker once per browser
The system SHALL show the theme picker instead of any page when the browser has no record of a theme having been picked, whether or not the user is signed in. Browsers that used the app before this change SHALL be treated as not having picked.

#### Scenario: First visit
- **WHEN** a visitor opens any URL in a browser with no picked record
- **THEN** the theme picker is shown full screen and the requested page is not shown

#### Scenario: Existing signed-in user after deploy
- **WHEN** a signed-in user who used the app before this change opens it
- **THEN** the theme picker is shown once before the app

#### Scenario: Already picked
- **WHEN** a visitor whose browser has a picked record opens the app
- **THEN** the picker is not shown

### Requirement: Theme options with preview
The picker SHALL offer Anime and Emojify and show a phone-sized screenshot of the home page for the selected option. Emojify SHALL be selected initially.

#### Scenario: Choose Anime
- **WHEN** the visitor selects Anime
- **THEN** the preview shows the Anime home page and no Light/Dark toggle is shown

### Requirement: Emojify mode toggle
When Emojify is selected, the picker SHALL show a Light / Dark toggle, initially matching the device's color scheme; changing it SHALL swap the preview between the light and dark screenshots.

#### Scenario: Toggle dark
- **WHEN** Emojify is selected and the visitor switches the toggle to Dark
- **THEN** the preview shows the Emojify dark home page

### Requirement: Confirm saves and continues
Selecting options SHALL NOT change the app's theme. Confirm SHALL save the selected theme and mode, record that a theme was picked, and continue to the page the visitor requested (the login page when signed out).

#### Scenario: Confirm while signed out
- **WHEN** a signed-out visitor confirms Emojify Dark
- **THEN** the theme and mode are saved, the login page is shown in Emojify Dark, and the picker does not appear again on reload

#### Scenario: Confirm while signed in
- **WHEN** a signed-in user confirms a theme
- **THEN** the app page they opened is shown in that theme
