## Context

Theme and mode already persist in localStorage (`emojify:prefs`, read in `src/lib/ds/motion.svelte.ts`, applied before load by `src/app.html`). Default today: Anime, mode System. The root `src/routes/+layout.svelte` renders every route; `(app)/+layout.svelte` sends signed-out users to `/`. SSR is off.

## Goals / Non-Goals

**Goals:** one gate for all routes; no redirect juggling; the user lands on the URL they opened.

**Non-Goals:** syncing the choice to the account (per browser only); live/interactive previews; changing the account-sheet picker.

## Decisions

- **Marker in prefs:** add `picked: number` (default 0). The gate shows while `prefs.picked < PICK_VERSION` (1). Old saved prefs lack it, so everyone sees the picker once; bumping the version re-asks everyone. A separate storage key was considered: more code, no gain.
- **Overlay in the root layout, not a `/welcome` route:** `{#if prefs.picked < PICK_VERSION}<ThemePicker/>{:else}...existing...{/if}`. The URL stays as opened, so Confirm only flips the marker and the normal page renders (existing login redirects keep working). A route would have to remember and restore the destination.
- **Draft vs saved:** the picker keeps local theme/mode state; only Confirm writes `prefs.theme`, `prefs.mode` and `prefs.picked`. The confirmed mode is explicit `light`/`dark`, not `system`.
- **Picker look:** neutral standalone styles (dark #121212 page, Geist, logo-yellow CTA) independent of `data-theme`, so neither theme biases it. Lives in `src/lib/app/ThemePicker.svelte`, not themed (it sits above themes).
- **Previews:** static images `static/onboarding/{anime,emojify-light,emojify-dark}.webp`, phone-frame sized; all three preloaded on mount so toggling is instant.
- **Boot skeleton:** the `app.html` boot script also reads `picked`; when not picked it shows the neutral dark skeleton so no app skeleton flashes first.

## Risks / Trade-offs

- Screenshots go stale as the home page changes; retake them when it does.
- Per-browser marker: a signed-in user sees the picker again on a new device or after clearing storage. Acceptable, the theme is per browser already.
- Storage blocked: the picker reappears every visit. Acceptable edge case.
