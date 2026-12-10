## 1. Vendor the library

- [x] 1.1 Copy the 11 sakuga-vfx component files (plus `toggle/frames.webp` if the toggle needs it) and the MIT `LICENSE` from the `main` branch into `static/sakuga-vfx/`; verify each file is served at `/sakuga-vfx/<name>.js` with `npm run dev`
- [x] 1.2 Load `button.js`, `input.js`, `toast.js`, `tooltip.js` in the `<head>` of `src/app.html`; verify `window.SakugaFX` is defined in the browser console on `/`
- [x] 1.3 Declare the `sakuga-*` elements and `window.SakugaFX` types in `src/app.d.ts`; verify `npm run check` passes with a `<sakuga-button>` in a page

## 2. Tokens and base styles

- [x] 2.1 Add `src/lib/ds/tokens.css` with every token from design.md §1 and import it in `src/routes/+layout.svelte`; verify the computed `--sk-pri` and `--ds-s4` values in DevTools
- [x] 2.2 Add base styles (body bg, font, text color, focus-visible outline, `:not(:defined)` size reservation for sakuga elements); verify no layout shift on a hard reload with network throttled to Slow 3G

## 3. Motion recipes

- [x] 3.1 Add `src/lib/ds/fx.ts` with the recipes `pick`, `copy`, `save`, `win`, `land`, `poof`, `remove`, `nope`, `swoosh`, each a safe no-op when `SakugaFX` is missing or `calm` is true; verify `npm run check` passes
- [x] 3.2 Add the `use:squash` Svelte action over `SakugaFX.squashy`; verify a pressed element squashes in the browser
- [x] 3.3 Add `src/lib/ds/toast.ts` (`toast(message, { tone })`); verify info and danger toasts both slide in with the "ズザッ" effect

## 4. Svelte wrappers for value controls

- [x] 4.1 Add `Input`, `Checkbox`, `Radio`, `Toggle`, `Slider`, `Rating`, `Tabs` wrappers in `src/lib/ds/controls/` with `value = $bindable()`, each loading its own script via `<svelte:head>` when not global; verify two-way binding and form submission for each on the showcase page (task 6.1)

## 5. App components

- [x] 5.1 Add `Card`, `Avatar`, `Skeleton`, `EmptyState`, `FieldError`; verify their looks match design.md §2.3 on the showcase page
- [x] 5.2 Add `EmojiTile` with `use:squash`, `pick` on select and `copy` on copy (clipboard write); verify the emoji lands in the clipboard and the effects play
- [x] 5.3 Add `Modal` with focus trap, Escape to close, focus return, `land`/`poof`; verify by keyboard only
- [x] 5.4 Add `Nav` (spring underline) and `PageShell` (`swoosh` on route change via `afterNavigate`), and use `PageShell` in `+layout.svelte`; verify the underline moves and content slides when switching routes

## 6. Showcase and checks

- [x] 6.1 Add a dev-only `/ds` route showing every token, control, component, state and recipe trigger; verify it renders without console errors
- [ ] 6.2 With OS reduced motion on, run every recipe on `/ds`; verify no effects or spring motion play and every state change still happens
- [x] 6.3 Check `/ds` at 390 px width; verify no horizontal scroll
- [ ] 6.4 Check `/ds` in Chrome, Firefox and Safari (or WebKit); note any broken control in design.md Risks
- [x] 6.5 Temporarily block `/sakuga-vfx/button.js`; verify copy and delete still work with no console errors

## 7. Apply to the app

- [ ] 7.1 Use `<sakuga-button primary>` for "Sign in with Google" and `Avatar` + `poof` for sign-out on the home page (coordinate with `add-sveltekit-firebase-auth` task 3.2); verify sign-in and sign-out in the browser
- [ ] 7.2 Fire `win` on the first sign-in only (when the profile doc is created); verify it plays once for a new user and not on a later sign-in
