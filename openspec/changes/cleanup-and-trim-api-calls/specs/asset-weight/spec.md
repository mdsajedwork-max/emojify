## Purpose

Keeps the app's downloads lean by limiting control scripts and leaving out code and packages that no user-facing page needs, so pages open quickly on phones.

## ADDED Requirements

### Requirement: No control script over 100 KB
No interactive control the app uses (switches, buttons, sheets) SHALL download a script larger than 100 KB. The toggle switch on My List and in the account sheet SHALL work without one, and SHALL keep its look, its label, keyboard use (Space toggles, Tab reaches it) and its on/off state for screen readers.

#### Scenario: Opening a section editor on My List
- **WHEN** a user opens the edit dialog of a My List section
- **THEN** the public/private switch appears and works, and no script larger than 100 KB is downloaded

#### Scenario: Keyboard and screen reader
- **WHEN** a keyboard user tabs to the switch and presses Space
- **THEN** it toggles, and a screen reader announces it as a switch with its new state

### Requirement: App pages carry only what they use
Production pages SHALL NOT download controls, effect scripts or icon packages that only the design-system showcase uses. Leftover debug UI SHALL NOT be part of production pages.

#### Scenario: Home page download
- **WHEN** the home page loads in production
- **THEN** no showcase-only control script and no icon-package code is downloaded

#### Scenario: Debug overlay gone
- **WHEN** any page is opened with `?tapdebug` in the URL
- **THEN** no debug overlay appears

### Requirement: Paper icons instead of leftover emojis
Places where the app shows a status, a list count, an empty list, or an edit action SHALL use the paper icon set, not emojis. Emojis that are user content (folder emojis, review notes) are not affected.

#### Scenario: Empty status section
- **WHEN** a user opens a status section with no titles
- **THEN** the empty state shows that status's paper icon

#### Scenario: Built-in section editor
- **WHEN** a user opens the editor for a built-in section (Planning, Ongoing, Watched, Dropped)
- **THEN** it shows the section's paper icon, not an emoji picker
