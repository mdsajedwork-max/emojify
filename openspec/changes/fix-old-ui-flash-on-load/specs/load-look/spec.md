## Purpose

What a person sees between opening the app and its first page: nothing from another theme or an older design.

## ADDED Requirements

### Requirement: Boot skeleton in the active theme
The skeleton painted before the app's code loads SHALL use the active theme's look. For Emojify it SHALL have no outlines and no offset shadows, and use the Emojify light or dark colours from the person's saved mode. For Anime it SHALL stay as it is.

#### Scenario: Emojify hard load
- **WHEN** a person using Emojify reloads an app page
- **THEN** the first paint shows flat Emojify placeholder cards, without dark outlines or offset shadows

#### Scenario: Anime hard load
- **WHEN** a person using Anime reloads an app page
- **THEN** the boot skeleton looks as it does today

### Requirement: No sign-in screen while signed in
When this device last had a signed-in session, opening `/` SHALL show the boot skeleton until the session is known, and SHALL NOT show the sign-in screen if the session is restored. The sign-in screen SHALL show only once the app knows nobody is signed in. Signing out SHALL clear the device's signed-in hint.

#### Scenario: Signed in, opening the root
- **WHEN** a signed-in person opens `/`
- **THEN** they see the boot skeleton and then Home, never the sign-in screen

#### Scenario: Signed out
- **WHEN** a signed-out person opens `/`
- **THEN** the sign-in screen shows

#### Scenario: Session expired
- **WHEN** the hint is set but the session cannot be restored
- **THEN** the boot skeleton gives way to the sign-in screen

### Requirement: Logo without old artwork
In Emojify, the logo SHALL show a still image of the 3D bot until the live bot is ready, and keep that still image when 3D cannot run. Anime's flat mark SHALL NOT appear in Emojify. The browser tab icon SHALL be the bot.

#### Scenario: Page load in Emojify
- **WHEN** a page with the logo loads in Emojify
- **THEN** the bot's still image shows first and the live bot replaces it without a change of artwork
