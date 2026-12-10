## Purpose

Lets a person pick the app's UI theme (Anime or Emojify) and, for Emojify, a light, dark or system color mode, and makes every screen render in that theme.

## ADDED Requirements

### Requirement: Theme and mode selection
The app SHALL offer the themes `anime` and `emojify`, and for `emojify` the modes `light`, `dark` and `system`. The default theme SHALL be `anime`. The default mode SHALL be `system`.

#### Scenario: First visit
- **WHEN** a person opens the app with no saved preference
- **THEN** the app renders in the Anime theme

#### Scenario: Pick Emojify dark
- **WHEN** the person selects Emojify and Dark in Preferences
- **THEN** the app re-renders in Emojify dark immediately, without a reload

#### Scenario: Mode follows the system
- **WHEN** the theme is Emojify, the mode is System, and the OS switches between light and dark
- **THEN** the app follows the OS setting

#### Scenario: Mode is not offered for Anime
- **WHEN** the theme is Anime
- **THEN** the mode control is hidden or disabled and Anime renders its single look

### Requirement: Persistence without flash
The chosen theme and mode SHALL persist on the device and SHALL be applied before the first paint on every load, including the boot skeleton.

#### Scenario: Reload keeps the choice
- **WHEN** the person reloads after choosing Emojify dark
- **THEN** the first painted frame, including the boot skeleton, is already Emojify dark

#### Scenario: Storage blocked
- **WHEN** local storage is unavailable
- **THEN** the choice lasts for the current visit and the app does not error

### Requirement: Anime theme is unchanged
The Anime theme SHALL look and behave exactly as the app did before this change.

#### Scenario: Visual parity
- **WHEN** the app is viewed in the Anime theme on any route
- **THEN** layout, colors, shapes, motion and effects match the pre-change app

### Requirement: Theme-specific components with fallback
A theme SHALL be able to provide its own version of any shared component, including the page frame. When the active theme has no version of a component, the Anime version SHALL be rendered.

#### Scenario: Missing component falls back
- **WHEN** the theme is Emojify and Emojify has no version of a component
- **THEN** the Anime version of that component is rendered, styled by Emojify tokens

#### Scenario: Theme replaces the page frame
- **WHEN** a theme provides its own page frame
- **THEN** every route renders inside that frame, with the same page content and navigation destinations
