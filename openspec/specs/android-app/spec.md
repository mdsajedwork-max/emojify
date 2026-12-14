# android-app Specification

## Purpose

Lets people install Emojify on their phones: the site can be installed as an app, there is a sideloaded Android APK that opens it full screen, and installed copies always move to the latest deployed version.

## Requirements

### Requirement: Site is installable
The site SHALL serve a web app manifest with the app name "Emojify", the start URL `/home`, standalone display, a theme and background colour that match the light theme, and icons at 192px and 512px, including a maskable one. Every page SHALL link to the manifest. The site SHALL register a service worker that serves nothing from a cache: every request still goes to the network.

#### Scenario: Chrome offers install
- **WHEN** a person opens the site in Chrome on Android
- **THEN** Chrome considers the site installable, and installing it opens `/home` without browser controls

#### Scenario: No stale cache
- **WHEN** a new version is deployed and the page is loaded again
- **THEN** the new version's files are fetched from the network, not served from a service-worker cache

### Requirement: Android APK opens the site full screen
A signed Android APK SHALL open the production site in a Trusted Web Activity. The site SHALL serve `/.well-known/assetlinks.json` declaring the APK's package name and signing certificate SHA-256 fingerprint, so the app opens without a browser URL bar. Google sign-in SHALL work inside the app.

#### Scenario: Verified full screen
- **WHEN** the installed APK is opened on a phone with Chrome
- **THEN** Emojify shows full screen with no URL bar

#### Scenario: Sign in inside the app
- **WHEN** a signed-out person taps "Sign in with Google" in the app
- **THEN** the Google sign-in completes and they land in the app signed in

#### Scenario: No Trusted Web Activity browser
- **WHEN** the phone has no browser that supports Trusted Web Activities
- **THEN** the app still opens the site, in a Custom Tab or the default browser

### Requirement: APK download from the Account sheet
The Account sheet SHALL show a "Get the Android app" row that downloads the APK from `/emojify.apk`. The row SHALL show only on Android, and SHALL be hidden when the page is already running as an installed app (standalone display mode, or launched by the APK).

#### Scenario: Android browser
- **WHEN** a signed-in person opens the Account sheet in a browser on Android
- **THEN** the "Get the Android app" row shows, and tapping it downloads `emojify.apk`

#### Scenario: Not Android
- **WHEN** the Account sheet is opened on iOS or desktop
- **THEN** the row does not show

#### Scenario: Already installed
- **WHEN** the Account sheet is opened inside the installed app
- **THEN** the row does not show

### Requirement: Installed copies move to new versions
When a newer deployed version is detected, the app SHALL load the new version on the next in-app navigation, as a full page load to the destination. When the app returns to the screen, it SHALL check for a newer version.

#### Scenario: Navigate after a deploy
- **WHEN** a new version was deployed while the app stayed open, and the person follows any in-app link
- **THEN** the destination loads as a full page load running the new version

#### Scenario: Resume after a deploy
- **WHEN** the app comes back on screen after a deploy
- **THEN** it checks for the new version, and the next navigation loads it

### Requirement: Signing key never in the repository
The APK signing keystore and its passwords MUST NOT be committed to the repository. The repository SHALL ignore keystore files.

#### Scenario: Keystore ignored
- **WHEN** a keystore file exists in the project folder
- **THEN** git does not list it as a file to commit
