## Why

The app now has two themes (Anime, and Emojify with light/dark), but the only switch lives in the account sheet, so most users will never discover them. Every visitor, new or existing, should choose a theme once.

## What Changes

- A full-screen theme picker is shown before anything else to any browser that has not picked a theme yet, including signed-in users (everyone sees it once after this deploy).
- The picker offers Anime and Emojify, each with a phone screenshot preview of the home page.
- Selecting Emojify reveals a Light / Dark toggle; toggling swaps the preview screenshot.
- A Confirm button saves the choice and continues to where the user was going (login page if signed out, the app if signed in).
- The choice can still be changed later from the account sheet (unchanged).

## Capabilities

### New Capabilities
- `theme-onboarding`: the one-time first-visit theme and mode picker, its preview, and when it is shown.

### Modified Capabilities

## Impact

- `src/lib/ds/motion.svelte.ts`: prefs gain a `picked` marker.
- `src/routes/+layout.svelte`: shows the picker in place of the page while not picked.
- New picker component and three static screenshots (`static/onboarding/`).
- `src/app.html` boot skeleton: must not flash the app before the picker.
