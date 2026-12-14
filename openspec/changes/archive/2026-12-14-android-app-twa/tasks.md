## 1. Installable site

- [x] 1.1 Generate app icons from the logo (`static/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`). Verify the maskable one keeps the logo inside the 80% safe zone.
- [x] 1.2 Add `static/manifest.webmanifest` (name/short_name "Emojify", start_url `/home`, display standalone, theme/background `#fafafa`, the icons). Link it plus `<meta name="theme-color">` in `src/app.html`. Verify `/manifest.webmanifest` loads in `npm run dev`.
- [x] 1.3 Add `static/sw.js` (network passthrough, no cache, skipWaiting/claim) and register it from `src/routes/+layout.svelte`. Verify with `npm run check`, and that the worker shows as activated in DevTools → Application.

## 2. Load new versions

- [x] 2.1 In `src/routes/+layout.svelte`, add a global `beforeNavigate` that does a full load to `to.url` when `updated.current` is true (not for leave or same URL), plus the `visibilitychange` → `updated.check()`. Remove the duplicate check from `src/lib/app/bottomnav.svelte.ts`. Verify with `npm run check`.

## 3. Android APK

- [x] 3.1 Add `*.keystore`, `*.jks` and `android/app/build/` to `.gitignore`. Verify `git check-ignore android/emojify.keystore` matches.
- [x] 3.2 Run `bubblewrap init --manifest https://emojify-psi.vercel.app/manifest.webmanifest` into `android/` (package `app.emojify.twa`). The user creates and backs up the keystore and passwords themself. Verify `android/twa-manifest.json` exists.
- [x] 3.3 Get the SHA-256 fingerprint (`bubblewrap fingerprint` / `keytool -list`), write `static/.well-known/assetlinks.json`, and deploy. Verify `curl https://emojify-psi.vercel.app/.well-known/assetlinks.json` returns it as JSON.
- [x] 3.4 Run `bubblewrap build`, copy the signed `app-release-signed.apk` to `static/emojify.apk`, and add a `vercel.json` header for its content type and download. Verify `curl -I /emojify.apk` shows `application/vnd.android.package-archive`.

## 4. Download row

- [x] 4.1 Add a "Get the Android app" row (`<a href="/emojify.apk" download>`) to the "App · this device" group in `src/lib/app/AccountSheet.svelte`, shown only on Android and not in standalone mode or when launched by the APK, with a short "allow installs if asked" hint. Verify with `npm run check`.

## 5. Ship and check

- [ ] 5.1 Deploy to production. On an Android phone: download from the Account sheet, install, open. Verify: full screen with no URL bar, Google sign-in works, and the row is hidden inside the app.
- [ ] 5.2 Deploy any small change while the app is open, then tap a non-nav link. Verify it does a full load onto the new version.
