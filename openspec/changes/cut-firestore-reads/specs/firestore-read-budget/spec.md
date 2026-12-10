## Purpose

Keeps the app's Firestore reads within the free daily quota. Reopening and reloading pages reuses data already on the device, open lists read only what they show, and development never spends the production quota.

## ADDED Requirements

### Requirement: Reloads reuse data already on the device
The app SHALL keep a local copy of the signed-in user's Firestore data on the device. When a page is reloaded or opened in another tab, the app SHALL show the local copy at once and fetch only documents that changed on the server, as long as the device was last in sync within Firestore's resume window (30 minutes). Live updates SHALL keep working as today.

#### Scenario: Reload with an unchanged list
- **WHEN** a signed-in user with 150 saved titles reloads My List within a few minutes of the last load, and nothing in the list changed
- **THEN** the list shows immediately from the device, and the reload is not charged a read per saved title

#### Scenario: A change made on another device
- **WHEN** the user rates a title on their phone and then reloads the app on their laptop
- **THEN** the laptop shows the new rating

#### Scenario: Second tab
- **WHEN** the user opens the app in a second tab while the first is open
- **THEN** both tabs work, and both show live updates

#### Scenario: Browser without local storage
- **WHEN** the browser refuses persistent storage (for example, some private modes)
- **THEN** the app still works, reading from the server as it does today

### Requirement: Signing out removes the local copy
When a user signs out, the app SHALL delete the local copy of their Firestore data from the device before another account can use the app there.

#### Scenario: Shared device
- **WHEN** a user signs out and another person signs in on the same browser
- **THEN** none of the first user's list, reviews or folders are read from the device, and only the second user's data appears

### Requirement: Guides tab reads only what it shows
The Guides tab SHALL first load at most 30 guides, the most recently changed. It SHALL load more only when the user asks ("Show more"). Started guides stay first among the guides loaded. Guide search is unchanged.

#### Scenario: Opening the Guides tab
- **WHEN** a user opens the Guides tab and 100 or more guides exist
- **THEN** at most 30 guides are read and shown, with a "Show more" control

#### Scenario: Show more
- **WHEN** the user taps "Show more"
- **THEN** up to 30 more guides appear, and the ones already shown stay in place

### Requirement: Community list reads a small page once per visit
The community list SHALL read at most 20 profiles, once per visit to the tab, and SHALL NOT read again when the user switches tabs and back during the same visit.

#### Scenario: Opening Community twice in one visit
- **WHEN** a user opens the Community tab, switches to Mine, then back to Community
- **THEN** profiles are read once, at most 20 of them

### Requirement: Development never uses the production database
When the app runs in local development with the emulator setting on, the browser and the server SHALL use the local Firebase emulators for sign-in and the database, and SHALL NOT read or write the production Firestore. Production builds SHALL ignore the setting.

#### Scenario: Local dev with the emulator on
- **WHEN** a developer runs the app locally with the emulator setting on and signs in
- **THEN** sign-in, list reads and writes and server API calls (such as guide creation) all go to the emulators, and the production read count does not change

#### Scenario: Emulator data kept between runs
- **WHEN** the developer stops the emulators and starts them again
- **THEN** the test accounts and lists from the last run are still there

#### Scenario: Setting left on in a deploy
- **WHEN** a production build is made with the emulator setting present
- **THEN** the deployed app uses the production Firebase project
