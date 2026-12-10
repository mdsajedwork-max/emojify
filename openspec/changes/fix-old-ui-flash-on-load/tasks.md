## 1. Boot skeleton

- [x] 1.1 Add `html[data-theme='emojify']` rules for `.boot-bar` and `.boot-f` in `src/app.html` (no border, no shadow, full opacity, Emojify radius) (verify: with Emojify saved in `emojify:prefs`, the page before the app loads shows flat cards; Anime unchanged)

## 2. No sign-in flash

- [x] 2.1 In `src/lib/firebase.svelte.ts`, set `emojify:in` when a user is reported and remove it when none is (verify: `npm run check`)
- [x] 2.2 In `src/app.html`, add `booting` on `/` when the hint is set (verify: the boot skeleton shows on `/` for a signed-in device)
- [x] 2.3 In `src/routes/+page.svelte`, render nothing while the session is unknown and the hint is set; when it is known with no user, remove `booting` and show the sign-in screen (verify: signed in, `/` goes skeleton -> Home with no sign-in screen; signed out, the sign-in screen shows)

## 3. Logo and favicon

- [x] 3.1 Capture a transparent still of the bot's resting pose and save it as WebP (about 128px) and a 64px PNG (verify: both have a transparent background)
- [x] 3.2 In `src/lib/themes/emojify/Logo.svelte`, show the still instead of Anime's flat mark until the live bot is ready, and keep it if 3D fails (verify: `npm run check`; Anime's mark no longer appears in Emojify)
- [x] 3.3 Point the favicon in `src/routes/+layout.svelte` at the bot PNG (verify: the tab shows the bot)

## 4. Ship

- [x] 4.1 Run `npm run check` and `npm run build`, then deploy when asked (verify: both pass)
