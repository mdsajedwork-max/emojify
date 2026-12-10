## Context

- All styling flows from `src/lib/ds/tokens.css` (`:root`, `--sk-*` for sakuga-vfx controls, `--ds-*` app tokens); components use ~800 `var(--...)` reads. Hardcoded colors live almost only in `PaperIcon`, `NavIcon`, `RatingFace`, and the literal boot skeleton in `app.html`.
- `motion.svelte.ts` already has a `prefs` `$state` persisted to `localStorage['emojify:prefs']`, and `app.html` reads it before first paint to set `data-fx`. Theme/mode reuse that path.
- 52 components (~6.3k lines), 13 routes. `PageShell` is the frame; `+layout.svelte` passes `nav`/`dock` snippets.

## Goals / Non-Goals

**Goals:** a place for Emojify to differ in tokens, markup and layout; Anime pixel-identical; no first-paint flash; incremental Emojify work, one component at a time.

**Non-Goals:** Emojify's real visuals; syncing the theme to Firestore across devices (add when asked); renaming tokens by purpose (do it in the Emojify change once its needs are known); extracting logic out of every component up front.

## Decisions

1. **Attributes on `<html>`**: `data-theme="anime|emojify"` and `data-mode="light|dark"` (`system` resolved via `matchMedia`). CSS selects on them. *Alt:* class names; equivalent but less readable.
2. **Tokens**: `ds/tokens.css` keeps only theme-agnostic tokens (space, z, layout); font and type scale moved to the theme sheets since themes will change fonts. `themes/anime/tokens.css` holds today's values under `:root, [data-theme="anime"]` (`:root` keeps Anime as the fallback if no attribute is set). `themes/emojify/tokens.css` holds placeholder values under `[data-theme="emojify"][data-mode="light"]` and `[...="dark"]`, defining the same variable names. All sheets always load (tiny), so switching is pure CSS.
3. **Prefs store**: add `theme` and `mode` to the existing `prefs` in `motion.svelte.ts`; its existing `$effect` writes `data-theme`/`data-mode`. A `matchMedia` listener updates `data-mode` when mode is `system`. The `app.html` boot script sets the same attributes from the same key.
4. **Component layout**: `src/lib/themes/<theme>/<Name>.svelte`. Each shared component path (`ds/Modal.svelte`, `app/Search.svelte`, ...) becomes a thin dispatcher that picks `registry[prefs.theme]?.Name ?? anime.Name` and renders it with all props. Existing imports stay valid. *Alt:* `{#if}` branches inside each component; rejected, it mixes two designs in one file.
5. **Logic extraction is lazy**: the foundation only *moves* files to `themes/anime/`. Logic is pulled into a shared `*.svelte.ts` only when an Emojify version of that component is written, so the two versions never duplicate logic. Doing it up front for 52 components is a large, risky refactor with no consumer yet.
6. **Registry, eager import**: non-Anime themes have `themes/<theme>/index.ts` exporting only their overrides; Anime needs no index because each dispatcher imports its Anime file directly as the fallback. Emojify starts empty except `PageShell` (a copy) to prove frame swapping. *Alt:* dynamic `import()` per theme; add if Emojify grows the bundle noticeably.
7. **Hardcoded illustration colors** (PaperIcon/NavIcon/RatingFace) stay in the Anime versions. The Emojify change decides whether to recolor via tokens or ship its own icons.
8. **Boot skeleton**: replace literal colors in `app.html` with a small inline per-theme/mode color set keyed by the same attributes.

## Risks / Trade-offs

- [Dispatcher breaks `bind:` or snippet props] -> forward props and bindable props explicitly; check each component with bindable props (Modal open, Search query, etc.).
- [Anime regression from file moves] -> moves only, no edits; compare screenshots of each route before/after.
- [One dispatcher per component is boilerplate] -> a few lines each; accepted to keep import paths stable.
- [Emojify placeholder looks rough] -> acceptable; it is a dev placeholder and Anime stays the default.

## Migration Plan

Ship with Anime as default: existing users see no change. Rollback = revert; the stored `theme` key is ignored by old code.
