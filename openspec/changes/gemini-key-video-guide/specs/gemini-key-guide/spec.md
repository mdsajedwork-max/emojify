## Purpose

Show users, inside the app, how to get a free Gemini API key from Google AI Studio and add it to Emojify, using a short silent tutorial video.

## ADDED Requirements

### Requirement: Guide is offered wherever a key is asked for
Every place that asks the user to add a Gemini key SHALL offer a "How to get one" control that opens the tutorial: the Gemini key hint, the AI page's no-key state, and the account sheet's AI picks section while no key is saved.

#### Scenario: Hint without a key
- **WHEN** a user without a saved key sees a Gemini key hint
- **THEN** a "How to get one" control is shown next to "Add my key"

#### Scenario: Key already saved
- **WHEN** the user has a working key saved
- **THEN** the account sheet does not offer the tutorial

### Requirement: Tutorial playback
The tutorial SHALL open in a dialog and play muted, inline and looping, with captions in the picture so it is understandable without sound. It SHALL be vertical (9:16), 25-30 seconds long, and identical in both themes.

#### Scenario: Open on a phone
- **WHEN** the user opens the tutorial on a phone
- **THEN** the video plays inline in the dialog (not full screen), muted, and loops

#### Scenario: Reduced motion
- **WHEN** the device asks for reduced motion
- **THEN** the video does not autoplay and shows its poster frame with playback controls

### Requirement: From the tutorial to the key form
The tutorial dialog SHALL offer an "Add my key" action that closes it and opens the account sheet at the key field.

#### Scenario: Add after watching
- **WHEN** the user taps "Add my key" in the tutorial dialog
- **THEN** the dialog closes and the account sheet opens scrolled to the Gemini key field

### Requirement: No personal data in the video
The published video SHALL NOT show any real email address, name, avatar, Google Cloud project identifier or API key.

#### Scenario: Review before publishing
- **WHEN** the rendered video is reviewed frame by frame
- **THEN** every account detail is blurred or replaced with placeholder text, and any key shown is an obvious fake
