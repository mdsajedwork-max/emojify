## Purpose

Keep the app from spending the person's AI quota, battery or download size on work that repeats or is never used.

## ADDED Requirements

### Requirement: Fit answer reused for a day
The "Will I like it?" answer for a title SHALL be kept on the device for 24 hours for the signed-in account, and choosing "Will I like it?" for that title within that time SHALL show the kept answer without an AI request. After 24 hours, or for a different account on the same device, a new request SHALL be sent. Signing out SHALL remove the kept answers.

#### Scenario: Next visit
- **WHEN** a person got the fit answer for a title, reloads the app the same day and asks again
- **THEN** the same answer shows and no AI request is sent

#### Scenario: Expired
- **WHEN** more than 24 hours passed since the answer
- **THEN** asking again sends a new AI request

#### Scenario: Signed out
- **WHEN** the person signs out
- **THEN** no kept fit answer remains on the device

### Requirement: Idle AI orb draws slowly
The AI orb SHALL draw at no more than about 15 frames a second while it is idle (not thinking, no pointer over or on it, no typing pulse and no voice level in the last 2 seconds), and SHALL return to full frame rate within one frame when any of those starts. With reduced motion it SHALL keep showing one still frame.

#### Scenario: Idle on a title page
- **WHEN** the orb is on screen and untouched for 2 seconds
- **THEN** it keeps moving, at a low frame rate

#### Scenario: Touched
- **WHEN** a pointer moves over the idle orb
- **THEN** it draws at full frame rate again

### Requirement: No unused assets or modules
The deploy SHALL NOT include the voice model runtime build the app never requests, nor the unused account sheet dispatcher, the empty library index, or the Emojify account styles no markup uses. Removing them SHALL NOT change any page's look or behaviour.

#### Scenario: Voice model still loads
- **WHEN** a browser without its own speech-to-text records a voice note
- **THEN** the on-device model loads and returns text as before
