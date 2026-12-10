## Why

Emojify v2 has no UI yet. We want the whole app to share one anime-style ("sakuga") look and feel, based on the MIT-licensed [sakuga-vfx](https://github.com/finktheartist/sakuga-vfx) controls. Setting it up before the first screens are built (sign-in) avoids restyling later.

## What Changes

- Adopt sakuga-vfx Web Components for every form/feedback control (button, toggle, slider, checkbox, radio, input, tabs, progress, rating, toast, tooltip).
- Make the library's `--sk-*` CSS variables the app's single source of design tokens, plus a small set of app tokens it lacks (type scale, spacing, layout, danger).
- Build the missing pieces (Card, Modal, Nav, Page layout, Avatar) in Svelte, styled only with those tokens.
- Define a themed motion system: named effect "recipes" built on the library's `window.SakugaFX` API, so app-level moments (sign-in, copy, save, delete, error, modal, page change) animate in the same style as the controls.
- Thin Svelte wrappers only for value controls, so `bind:value` works.
- Every effect respects `prefers-reduced-motion`; the state change still happens.

## Capabilities

### New Capabilities
- `design-system`: design tokens, component inventory, and rules for the app look.
- `motion-system`: the effect recipes, which UI moment triggers which, and reduced-motion behavior.

### Modified Capabilities
<!-- none. add-sveltekit-firebase-auth's sign-in button will use <sakuga-button>; that is a styling detail, not a requirement change. -->

## Impact

- New vendored files: `static/sakuga-vfx/*.js` (no npm dependency).
- New: `src/lib/ds/` (tokens, fx recipes, Svelte wrappers and app components).
- `src/app.html` / `src/routes/+layout.svelte`: global tokens and core script.
- `src/app.d.ts`: type declarations for `sakuga-*` elements.
- Bundle: each sakuga file embeds its own copy of the core; the toggle is ~500 KB. These are loaded only where needed.
