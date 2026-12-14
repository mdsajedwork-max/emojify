## Context

- SvelteKit app on Vercel (`emojify-psi.vercel.app`) with `ssr = false`. Sign-in is Google only, through Firebase (`signInWithPopup`, with redirect as fallback).
- The app has no manifest, no service worker and no app icons; there is only `src/lib/assets/favicon.png`.
- `kit.version.pollInterval` is 5 minutes. `bottomnav.svelte.ts` runs `updated.check()` when the app comes back on screen, and does a full load only for bottom-nav taps (`if (updated.current) return location.assign(href)`). Other links keep running the old client, which is how the leftover Anime theme and picker reached people.
- The sideloaded APK only needs to be good enough for now; the Play Store comes later.

## Goals / Non-Goals

**Goals:**
- A thin APK that never needs rebuilding for web changes.
- Google sign-in works unchanged.
- Old clients leave themselves on the next navigation.

**Non-Goals:**
- Offline mode, push notifications, Play Store listing, iOS app.
- A native sign-in plugin.
- Auto-update of the APK itself. It only changes when the icon, name or Android settings change.

## Decisions

1. **TWA with Bubblewrap, not Capacitor or a WebView wrapper.**
   - Google blocks OAuth in embedded WebViews (`disallowed_useragent`), so a WebView would need a native sign-in plugin and a second auth path.
   - A TWA runs in Chrome, so popup sign-in, Firebase persistence and the site's CSS and JS behave exactly as on the web.
   - PWABuilder was the alternative. Bubblewrap was picked because its `twa-manifest.json` lives in the repo and rebuilds can be scripted.
2. **Package `app.emojify.twa`, host `emojify-psi.vercel.app`, start URL `/home`.**
   - The host is baked into the APK and assetlinks. Moving to a custom domain later means a new APK build, but the same key and package.
3. **A service worker that passes requests through and caches nothing** (`static/sw.js`: `fetch` → `respondWith(fetch(e.request))`, plus `skipWaiting`/`clients.claim`).
   - It exists only to meet the installability check.
   - Any caching would bring back the stale-version problem.
   - It is registered from the root layout, so the skeleton in `app.html` isn't delayed.
4. **Static files under `static/`**, served as-is by Vercel:
   - the manifest
   - icons generated once from the logo: 192, 512, maskable 512
   - `.well-known/assetlinks.json`
   - `emojify.apk`
   - Vercel serves `/.well-known/*` from `static/` with `application/json`, so no config is needed. A `vercel.json` header gives the APK `Content-Type: application/vnd.android.package-archive` and `Content-Disposition: attachment`.
5. **Update reload moves to the root layout.**
   - A global `beforeNavigate` turns a navigation into `location.href = to.url` when `updated.current` is true, skipping `leave` and same-URL navigations.
   - The `visibilitychange` check moves there too.
   - The bottom nav keeps its `goto` safety net but drops its own copy of the check.
6. **Account sheet row** in the "App · this device" group: `<a href="/emojify.apk" download>`.
   - Shown when `/Android/i.test(navigator.userAgent)` and neither `matchMedia('(display-mode: standalone)')` nor `document.referrer.startsWith('android-app://')` is true.

## Risks / Trade-offs

- [The keystore is lost and users can no longer update] → Back it up with its passwords in a password manager. Ignore `*.keystore`/`*.jks` in git. TWA content updates don't depend on it, so a loss only blocks shell changes.
- [Play Protect or "unknown sources" warnings scare users] → A short note under the row, "Allow installs from your browser if asked". Play Store later.
- [assetlinks doesn't match, so the URL bar shows] → Check with Bubblewrap's `validate` and Google's Statement List tester after deploy.
- [A full load on navigation after a deploy feels slower] → It happens once per deploy, and only in an old client.
- [The service worker is registered on all browsers, including Firefox and iOS] → It's harmless because it passes requests through. It can be removed with a no-op worker if ever needed.

## Migration Plan

1. Ship the web side first: manifest, worker, update reload, assetlinks with the fingerprint, and the download row.
2. Build the APK, add it to `static/`, deploy.
3. Rollback: deleting `emojify.apk` and the row removes the download. Installed APKs keep working because they only load the site.
