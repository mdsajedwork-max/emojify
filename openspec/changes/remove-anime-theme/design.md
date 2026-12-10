## Context

`src/lib/themes/themed.ts` picks a component per theme: Emojify's when `themes/emojify/index.ts` registers one (12 do), otherwise Anime's. 35 dispatchers in `src/lib/app/` and `src/lib/ds/` wrap this lookup. 16 files also branch on `prefs.theme`.

Most of the Emojify look is not in separate components. It is about 300 CSS rules scoped to `[data-theme='emojify']`, sitting on top of Anime base styles in 22 files (ListSheet 28, Modal 23, AccountSheet 18, Episodes 17, ListGrid 15, and route pages such as `title/[type]/[id]` with 51). Tokens follow the same pattern: `anime/tokens.css` sets `--sk-*` on `:root`, and `emojify/tokens.css` overrides them under `[data-theme='emojify']`, with dark values under `[data-mode='dark']`.

The Anime motion (`fx.ts` recipes and the sakuga toast from `static/sakuga-vfx/toast.js`) only runs when `prefs.theme === 'anime'`. Under Emojify, `fx.ts` applies end states at once and `toast()` uses the plain `.ds-toast`.

See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One component per UI element, no theme lookup at render time, no `prefs.theme` checks.
- Emojify screens look the same as today in light and dark.
- Small, low-risk steps: no CSS rewritten in this change.

**Non-Goals:**
- Merging the `[data-theme='emojify']` overrides into base styles, or deleting Anime base rules. That is Phase 2 (`merge-emojify-styles`).
- Splitting large components (AccountSheet, FitButton) or redesigning screens.
- Changing data, routing, Firestore code, or the `anime` catalog category.

## Decisions

- **Pin `data-theme="emojify"` instead of removing it.** Set it in the `<html>` tag of `app.html` and stop writing it from `motion.svelte.ts`. All existing `[data-theme='emojify']` CSS keeps matching, so no stylesheet changes. Alternative: drop the attribute and rewrite the selectors now. Rejected: touches ~300 rules across 22 files in the same change as the file moves, which makes regressions hard to trace.
- **Move Anime-only components with their CSS unchanged.** The 24 files replace their dispatcher at the same path: `src/lib/ds/` for primitives (Avatar, EmptyState, Modal, Skeleton), `src/lib/app/` for the rest. Emojify-only pieces with no dispatcher (AiOrb, AiOrbGif, Mascot, SeasonWheel) move to `src/lib/app/`, and `emojify/tokens.css` to `src/lib/ds/`, so `src/lib/themes/` can be deleted. Only their `prefs.theme` branches are removed, keeping the Emojify side. Their Anime base CSS stays until Phase 2.
- **Delete the 12 overridden Anime components; Emojify's version becomes the file at the dispatcher's path.** Shared exports that today live in Anime files move with them: `STATUS_ICON`, `genreIcon`, `PaperName` (to `app/PaperIcon`), `IconName` (to `app/NavIcon`), `isBrowse` (to `app/TopBar`), and `emojify/Logo` gets its own props type.
- **Keep the `--sk-*` base tokens as `src/lib/ds/sk-tokens.css`, `:root` only.** Base styles in the moved files still read them; Emojify overrides most of them. Phase 2 deletes this file. Alternative: copy Emojify values into `ds/tokens.css` now. Rejected: same CSS-rewrite risk as above.
- **Remove the Anime motion layer.** `toast()` always uses the plain toast. `fx.ts` recipes are replaced at each call site by their end state (each recipe already documents it), then `fx.ts`, the `SakugaFX` types in `app.d.ts`, the `toast.js` script tag and `static/sakuga-vfx/` are deleted. `prefs.effects` and `calm()` stay: other Emojify animations use them.
- **Remove the theme picker.** Mode stays in the account sheet's Preferences. `prefs.picked` and `PICK_VERSION` go with it. Alternative: keep a mode-only picker. Rejected: one more onboarding screen for a setting the system default already covers.
- **Prefs migration in `motion.svelte.ts`:** drop `theme` from `Prefs`; stored prefs that still carry `theme` (either value) are read without it, and `mode` is kept. The boot script in `app.html` stops reading `theme`.

## Risks / Trade-offs

- [A moved component loses its Emojify look because the branch kept was the wrong one] → For each `prefs.theme` check, keep exactly the `emojify` side; review each of the 16 files' diffs against the rule.
- [An `fx.ts` call site depended on the recipe's end state (for example a modal that must end visible)] → Replace each call with the end state the recipe applies when `live()` is null, and check that screen opens and closes.
- [Missed references] → Gate the last task on grep: no `themes/anime`, `themed(`, `prefs.theme`, `sakuga`, `SakugaFX` in `src`.
- [Accidentally deleting the anime catalog] → Grep gates use theme-specific patterns only, never a bare `'anime'`.
- [Conflicts with open changes] → Archive `theming-foundation` and `theme-picker-onboarding` before applying.

## Migration Plan

1. Archive the open theme changes.
2. Delete the overridden Anime files and make Emojify's versions the shared files.
3. Move the Anime-only files to shared folders; remove `prefs.theme` branches.
4. Remove `themed()`, the registry and the remaining dispatchers.
5. Pin `data-theme`, migrate prefs, remove the picker and Anime boot logic.
6. Remove the motion layer and `static/sakuga-vfx/`.
7. Delete `src/lib/themes/`.

Rollback: revert the change. Prefs written after the change carry no `theme`, which the old code reads as its default, so a rollback only shows the old picker again.
