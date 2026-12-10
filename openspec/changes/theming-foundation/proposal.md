## Why

The UI is being redesigned. The current look has to stay available as the **Anime** theme, and a new **Emojify** theme with light and dark modes will be built next. Today every color, shape and layout is hard-wired into one `:root` token sheet and one set of components, so a second theme that changes structure (not only colors) has no place to live.

## What Changes

- Add a theme system with `anime` and `emojify` themes, plus a mode (`light` / `dark` / `system`) that applies only to Emojify.
- Apply theme and mode as `data-theme` / `data-mode` on `<html>` before first paint (no flash), extending the existing `emojify:prefs` boot script.
- Split `tokens.css` into shared tokens (space, z-index, layout, type scale) and per-theme token sheets. The current values become `[data-theme="anime"]` unchanged.
- Move current component markup + CSS into `src/lib/themes/anime/` without changing how it looks or behaves.
- Add per-component theme dispatch: a component renders the active theme's version and falls back to Anime when that theme has none yet.
- Make `PageShell` swappable per theme, so a theme can change the page frame (e.g. sidebar vs bottom nav). Route pages stay shared.
- Add a theme + mode picker to Preferences in the account sheet.
- Emojify ships with placeholder tokens only (light + dark) so switching is testable; its real visuals are a separate change.

## Capabilities

### New Capabilities
- `theming`: selecting, persisting and applying a UI theme and color mode, and rendering theme-specific components and page frames with Anime fallback.

### Modified Capabilities
<!-- none: no existing specs -->

## Impact

- `src/app.html` (boot script, boot skeleton colors), `src/routes/+layout.svelte`
- `src/lib/ds/tokens.css` -> shared + `themes/anime/tokens.css` + `themes/emojify/tokens.css`
- `src/lib/ds/motion.svelte.ts` prefs store gains `theme` and `mode`
- `src/lib/ds/*` and `src/lib/app/*` components: file moves + thin dispatchers; imports from `#lib/ds` / `#lib/app/*` keep working
- No new dependencies, no data model change.
