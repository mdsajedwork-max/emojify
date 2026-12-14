## Why

People want Emojify as an installable app on their phones. The quickest way to get that without building a second app is a thin Android APK (a Trusted Web Activity) that opens the live site full screen. We share the APK as a download link on the Account page, so people install it outside the Play Store for now. Installing makes old app versions more likely to keep running on a device, so the app also needs to reload itself when a new version is deployed.

## What Changes

- Add a web app manifest (name, icons, colours, `display: standalone`, start URL `/home`) and app icons, so the site can be installed and the Android wrapper can be built from it.
- Add a minimal service worker that only passes requests through to the network, with no offline cache. Chrome needs one before it offers to install the site.
- Add `/.well-known/assetlinks.json` with the signing key's SHA-256 fingerprint, so the app opens with no browser URL bar.
- Build a signed release APK with Bubblewrap, package `app.emojify.twa`, from the manifest. The keystore stays outside the repo, and `*.keystore` / `*.jks` are added to `.gitignore`.
- Serve the APK at `/emojify.apk`.
- Add a "Get the Android app" row to the Account sheet. It shows only on Android, and not when the app is already open as the installed app.
- Reload to the new version when one is deployed: on any in-app navigation, and when the app comes back on screen, not only on bottom-nav taps.

## Capabilities

### New Capabilities
- `android-app`: the app can be installed (manifest, icons, service worker), the APK and the domain link that lets it open full screen, the download row on the Account sheet, and reloading to new versions.

### Modified Capabilities
<!-- none: there are no main specs yet -->

## Impact

- New files:
  - `static/manifest.webmanifest`
  - `static/icons/*`
  - `static/sw.js`
  - `static/.well-known/assetlinks.json`
  - `static/emojify.apk`
  - `android/` (Bubblewrap project, `twa-manifest.json`; keystore ignored)
- Edited files:
  - `src/app.html`: manifest link, theme-color
  - `src/routes/+layout.svelte`: registers the service worker; a global `beforeNavigate` reload when `updated.current`
  - `src/lib/app/bottomnav.svelte.ts`: its own update check moves to the layout
  - `src/lib/app/AccountSheet.svelte`: the download row
  - `.gitignore`
- No new runtime npm dependencies. Bubblewrap CLI and the JDK/Android SDK are build-time tools on the developer machine only.
- Google sign-in (popup, with redirect as fallback) is unchanged: the TWA runs inside Chrome, where Google allows OAuth.
