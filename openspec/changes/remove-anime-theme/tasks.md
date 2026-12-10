## 1. Prepare

- [ ] 1.1 Archive `theming-foundation` and `theme-picker-onboarding` (finished or as-is) and verify `openspec list` no longer shows them
- [x] 1.2 Run `npm run check` and record the current error count as the baseline for later checks

## 2. Overridden components (Emojify version wins)

- [x] 2.1 For BottomNav, FilterBar, HeroCarousel, HomeHero, Logo, NavIcon, PageShell, PaperIcon, PosterRow, RatingFace, Search, Toggle: move `themes/emojify/<X>.svelte` over its dispatcher path (`lib/app/` or `lib/ds/`, `ds/controls/Toggle.svelte`) and delete `themes/anime/<X>.svelte`; verify `npm run check` is at baseline
- [x] 2.2 Move `STATUS_ICON`, `genreIcon`, `PaperName` into `lib/app/PaperIcon.svelte` and `IconName` into `lib/app/NavIcon.svelte`; give `Logo.svelte` its own props type; verify grep finds no `themes/anime/(PaperIcon|NavIcon|Logo)` import

## 3. Anime-only components (moved, CSS unchanged)

- [x] 3.1 Move the ds primitives (Avatar, EmptyState, Modal, Skeleton) from `themes/anime/` over their dispatcher paths in `lib/ds/`, and ProgressiveImg over `lib/app/ProgressiveImg.svelte`, keeping `isVideo` exported from Avatar; verify `npm run check` is at baseline
- [x] 3.2 Move the feature components (AccountSheet, AiKeyHint, AiRow, CategoryPage, EmojiPick, Episodes, FollowButton, ForYouRow, GuideBuilder, GuideCheck, GuideEditor, GuideTile, GuidesTab, ListGrid, ListSheet, PageSkeleton, PersonRow, StreamedRow, TopBar) over their dispatchers in `lib/app/`, keeping `GuideRef`, `isDetail`, `needsSession`, `kindFor`, `Kind`, `isBrowse` exported; verify `npm run check` is at baseline
- [x] 3.3 In every moved file, replace each `prefs.theme` check with its Emojify branch (AccountSheet's main/sub-view stack, Episodes' SeasonWheel, TopBar's back bar and icon sizes, CategoryPage); verify grep finds no `prefs.theme` in `lib/app` and `lib/ds`

## 4. Remove theme lookup

- [x] 4.1 Delete `src/lib/themes/themed.ts` and `src/lib/themes/emojify/index.ts`; verify grep finds no `themed(` or `themes/emojify/index` in `src`
- [x] 4.2 Move `AiOrb.svelte`, `AiOrbGif.svelte`, `Mascot.svelte`, `SeasonWheel.svelte` from `themes/emojify/` to `lib/app/` and update their imports (FitButton, ai page, Episodes); verify `npm run check` is at baseline
- [x] 4.3 Remove the remaining `prefs.theme` checks in routes and lib (FitButton, NotifBell, `+layout.svelte`, `+page.svelte`, `home`, `ai`, `u/[uid]`), keeping the Emojify side; verify grep finds no `prefs.theme` in `src`

## 5. Theme, tokens and boot

- [x] 5.1 Move `themes/anime/tokens.css` to `lib/ds/sk-tokens.css` with only the `:root` selector, move `themes/emojify/tokens.css` to `lib/ds/emojify.css`, and update the imports in `+layout.svelte`; verify the app builds with `npm run build`
- [x] 5.2 Set `data-theme="emojify"` on `<html>` in `app.html`, remove the theme reading and Anime boot colors from its boot script, and stop `motion.svelte.ts` from writing `data-theme`; verify `data-mode` still follows light, dark and system on load
- [x] 5.3 Remove `theme`, `picked` and `PICK_VERSION` from `Prefs` in `motion.svelte.ts` and read stored prefs without them, keeping `mode`; verify stored `{"theme":"anime","mode":"dark"}` loads Emojify dark and the stored value is rewritten without `theme`
- [x] 5.4 Delete `lib/app/ThemePicker.svelte` and its use in `+layout.svelte`; verify a fresh browser profile shows no picker and the account sheet still offers System, Light and Dark

## 6. Remove Anime motion

- [x] 6.1 Make `toast()` in `lib/ds/toast.ts` always use the plain toast and drop the sakuga branch; verify a toast shows and hides
- [x] 6.2 Replace each `fx.ts` recipe call (Modal `land`/`poof`, PageShell `swoosh`, and `use:squash`, `nope`, `pick` in 14 components and routes, plus the /ds demo) with the end state it applies when effects are off, then delete `lib/ds/fx.ts` and its export from `lib/ds/index.ts`; verify the modal opens and closes and pages render
- [x] 6.3 Delete the `SakugaFX` types in `app.d.ts`, the `toast.js` script tag in `app.html`, and `static/sakuga-vfx/`; verify grep finds no `sakuga` or `SakugaFX` in `src`

## 7. Delete and verify

- [x] 7.1 Delete `src/lib/themes/`; verify grep finds no `themes/anime`, `themes/emojify` or `themed(` in `src`, and the `/anime` catalog route still exists
- [x] 7.2 Run `npm run check` and `npm run build`; verify no new errors against the baseline
- [ ] 7.3 Open home, movies, tv, anime, title, person, my-list, a folder, ai, a guide and a profile in light and dark; verify the AccountSheet, ListSheet, GuideBuilder, GuideEditor and Modal render as before
