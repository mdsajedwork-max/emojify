## 1. Theme state

- [x] 1.1 Add `theme` ('anime'|'emojify', default 'anime') and `mode` ('light'|'dark'|'system', default 'system') to `prefs` in `ds/motion.svelte.ts`; its effect sets `data-theme` and resolved `data-mode` on `<html>`, with a `matchMedia` listener for system mode. Verify: changing `prefs.theme` updates the attributes and survives reload.
- [x] 1.2 Extend the `app.html` boot script to set `data-theme`/`data-mode` from `emojify:prefs` before paint. Verify: with Emojify dark stored, the attributes are set before the app script runs.

## 2. Tokens

- [x] 2.1 Split `ds/tokens.css` into shared tokens + `themes/anime/tokens.css` (`[data-theme="anime"]`, values unchanged); import both in `+layout.svelte`. Verify: Anime routes look identical (before/after screenshots).
- [x] 2.2 Add `themes/emojify/tokens.css` with placeholder light and dark values for every theme token. Verify: switching to Emojify light/dark recolors the app with no missing variables.
- [x] 2.3 Replace boot-skeleton literal colors in `app.html` with per-theme/mode values. Verify: reload in each theme/mode shows a matching skeleton, no flash.

## 3. Component themes

- [x] 3.1 Create `themes/anime/` and move every `ds/` and `app/` component's markup + CSS there unchanged (no anime index: dispatchers import their Anime file directly). Verify: `npm run check` passes.
- [x] 3.2 Add `themes/emojify/index.ts` (empty registry) and a lookup that returns the active theme's component or the Anime one. Verify: lookup returns Anime for a component Emojify lacks.
- [x] 3.3 Turn each original component path into a thin dispatcher forwarding props, snippets and bindings. Verify: `npm run check` passes and every route works in Anime (modals open, search binds, sheets close).
- [x] 3.4 Add an Emojify `PageShell` (copy of Anime's with a visible marker) to the Emojify registry. Verify: in Emojify every route renders inside it; in Anime the original frame is used.

## 4. Picker

- [x] 4.1 Add Theme (Anime/Emojify) and Mode (Light/Dark/System, hidden for Anime) controls to Preferences in `AccountSheet`. Verify: switching updates the UI immediately and persists across reload.

## 5. Check

- [ ] 5.1 Run `npm run check` and `npm run build`; walk all 13 routes in Anime (parity), Emojify light, Emojify dark, and System with the OS toggled. Verify: no errors, Anime unchanged, Emojify modes apply.
