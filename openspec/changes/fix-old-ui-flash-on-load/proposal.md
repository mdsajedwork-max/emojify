## Why

On a hard load, people using the Emojify theme briefly see old Anime-style UI: a skeleton with thick outlines and offset shadows, the sign-in screen even though they are signed in, and the old flat logo before the 3D bot appears. It makes the app look broken and older than it is.

## What Changes

- **Boot skeleton matches the theme:** the skeleton `app.html` paints before any JS or CSS gets an Emojify style (no borders, no shadows, Emojify card shapes), chosen from `data-theme`, which the boot script already sets before first paint.
- **No sign-in screen for signed-in people:** the device remembers that someone is signed in. On `/` it then shows the boot skeleton until Firebase restores the session and moves on to `/home`; the sign-in screen appears only once the app knows nobody is signed in.
- **Logo placeholder is the bot:** the Emojify logo shows a still image of the 3D bot (instead of Anime's flat mark) until the live bot is ready, so the swap is not visible.
- **Favicon is the bot:** the browser tab icon becomes the bot.

Assumption: the Anime theme stays a choice in the picker; retiring it is a separate, larger change.

## Capabilities

### New Capabilities
- `load-look`: what a person sees between opening the app and the first page: theme-matching boot skeleton, no sign-in flash when signed in, logo and favicon without old artwork.

### Modified Capabilities
<!-- none -->

## Impact

- `src/app.html` (boot styles and boot script), `src/routes/+page.svelte`, `src/lib/firebase.svelte.ts` (signed-in hint), `src/lib/themes/emojify/Logo.svelte`, `src/routes/+layout.svelte` (favicon), new images in `static/` or `src/lib/assets/`.
- No data, rules or API changes. The Anime theme's look is unchanged.
