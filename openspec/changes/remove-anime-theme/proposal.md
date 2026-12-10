## Why

Two UI themes (Anime and Emojify) double the component count, put a theme dispatcher in front of 35 shared components, and branch on `prefs.theme` in 16 files. Every UI change has to be built and checked twice. Keeping only Emojify, with its light, dark and system modes, removes that layer. This change is Phase 1: it removes the theme machinery without changing any CSS, so screens look the same as Emojify does today. Phase 2 (`merge-emojify-styles`) folds the Emojify CSS overrides into base styles afterwards.

## What Changes

- Make Emojify the only theme. Light, dark and system modes (`prefs.mode`) stay as they are.
- Always render with `data-theme="emojify"`, so the existing `[data-theme='emojify']` CSS keeps matching unchanged.
- Delete the 12 Anime components that Emojify already replaces (BottomNav, FilterBar, HeroCarousel, HomeHero, Logo, NavIcon, PageShell, PaperIcon, PosterRow, RatingFace, Search, Toggle).
- Move the 24 Anime-only components into shared folders with their CSS unchanged, and remove their `prefs.theme` branches (keeping the Emojify side).
- Replace the 35 dispatchers with direct imports; delete `themed()` and the Emojify registry.
- Remove the Anime-only motion layer: the sakuga toast and `fx.ts` effects, which already do nothing under Emojify, and the vendored `static/sakuga-vfx` script.
- Remove the theme picker. Color mode stays selectable in the account sheet.
- Saved preferences with `theme: 'anime'` load as Emojify, keeping the saved mode.
- **BREAKING**: Anime visuals are no longer available.

## Capabilities

### New Capabilities
- `app-theme`: The single Emojify theme with light, dark and system color modes, and the migration of stored Anime preferences to Emojify.

### Modified Capabilities
- None. No existing specs are defined in `openspec/specs/`.

## Impact

- `src/lib/themes/anime/` (36 files): 12 deleted, 24 moved to `src/lib/app/` or `src/lib/ds/`, `tokens.css` moved to `src/lib/ds/`.
- `src/lib/themes/themed.ts`, `src/lib/themes/emojify/index.ts`: deleted.
- `src/lib/app/*.svelte` and `src/lib/ds/*.svelte` dispatchers (35): replaced by the real components.
- `src/lib/ds/motion.svelte.ts`, `src/app.html`, `src/routes/+layout.svelte`: theme type, default, migration, boot script, picker.
- `src/lib/ds/fx.ts`, `src/lib/ds/toast.ts`, `src/app.d.ts`, `static/sakuga-vfx/`: Anime motion removed.
- 16 files with `prefs.theme` checks: Anime branches removed.
- Not touched: the `anime` catalog category (`/anime` route, `'anime'` kind in search and nav). It is content, not the theme.
- Open changes that edit theme files (`theming-foundation`, `theme-picker-onboarding`) should be archived first.
