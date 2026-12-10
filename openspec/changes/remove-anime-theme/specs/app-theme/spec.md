## Purpose

Defines the single visual theme the app offers, its light, dark and system color modes, and how a person's earlier theme choice is carried over now that only one theme remains.

## ADDED Requirements

### Requirement: Single theme
The app SHALL offer one visual theme, Emojify, and SHALL NOT offer or render any other theme.

#### Scenario: Theme choice is not offered
- **WHEN** a person opens the app settings
- **THEN** the app shows no option to choose a theme

#### Scenario: No theme picker on first visit
- **WHEN** a person opens the app for the first time on a device
- **THEN** the app shows no theme picker and renders Emojify in the system color mode

#### Scenario: Every screen uses Emojify
- **WHEN** a person opens any page of the app
- **THEN** the page renders with Emojify styling and icons

### Requirement: Light, dark and system color modes
The app SHALL support light, dark and system color modes for Emojify. In system mode, the app SHALL follow the operating system's current color scheme and update when it changes.

#### Scenario: Explicit mode is kept
- **WHEN** a person selects light or dark mode
- **THEN** the app uses that mode regardless of the operating system setting

#### Scenario: System mode follows the OS
- **WHEN** a person selects system mode and the operating system switches between light and dark
- **THEN** the app switches to the matching mode without a reload

### Requirement: Stored Anime preference is migrated
When a person's saved preferences name the removed Anime theme, the app SHALL treat the theme as Emojify and keep the person's color mode choice. The app SHALL NOT show the theme onboarding again only because of this migration.

#### Scenario: Saved Anime theme becomes Emojify
- **WHEN** the app loads saved preferences with the theme set to Anime
- **THEN** the app uses Emojify and no longer stores a theme choice

#### Scenario: Color mode is kept on migration
- **WHEN** the saved preferences have the theme set to Anime and the mode set to dark
- **THEN** the app uses Emojify in dark mode

#### Scenario: No theme reset for people who never chose
- **WHEN** a person has no saved theme
- **THEN** the app uses Emojify as the default theme
