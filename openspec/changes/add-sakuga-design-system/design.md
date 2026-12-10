# Emojify Design System ("Sakuga")

## Context

See proposal.md for why. The app is a fresh SvelteKit 5 + TypeScript project with no UI. The visual and motion language is taken from sakuga-vfx (MIT, v. `main`, Dec 2026):

- 11 dependency-free Web Components (`<sakuga-*>`, shadow DOM, form-associated).
- One shared full-screen `<canvas>` overlay (`z-index: 2147483000`, `pointer-events: none`) draws all effects in Canvas 2D.
- Themed only through `--sk-*` CSS variables; the effect palette is fixed in JS.
- The first component loaded exposes `window.SakugaFX` with every effect primitive.

The library's own rules (from its SKILL.md) are adopted as **our** rules, see section 4.

## Goals / Non-Goals

**Goals**
- One look everywhere: library controls and our own components cannot be told apart.
- One motion language: every app moment reuses the library's springs, beats and effects.
- Tokens in one file; restyling the app = editing that file.

**Non-Goals**
- Dark mode (effect colors are hard-coded in the library's JS; revisit later).
- New sound-effect words (each kana word is a traced path; we use only the five shipped).
- Forking or rewriting the library components.
- A component docs site / Storybook.

---

## 1. Design tokens

File: `src/lib/ds/tokens.css`, imported once in `+layout.svelte`. Library tokens are redeclared on `:root` (overriding its `:where(:root)` defaults); app tokens use the `--ds-*` prefix.

### 1.1 Color

| Token | Value | Use |
|---|---|---|
| `--sk-card` | `#ffffff` | Paper: surfaces, cards, inputs |
| `--sk-ink` | `#1d1a4a` | Text, all outlines |
| `--sk-dim` | `#8580b0` | Secondary text, placeholders |
| `--sk-soft` | `#b8b3ff` | Offset shadow, shading |
| `--sk-pri` | `#8f8df7` | Primary fill (buttons, active tab) |
| `--sk-pri-ink` | `#1d1a4a` | Text on primary |
| `--sk-on-pri` | `#ffffff` | Inverted text on primary (press state) |
| `--sk-acc` | `#ff5fa8` | Accent: active marks, highlights. Never large areas |
| `--sk-track` | `#c9cbe0` | Empty tracks, dividers, disabled fill |
| `--ds-bg` | `#f6f5ff` | Page background (paper sits on it) |
| `--ds-danger` | `#c2255c` | Error text and outline (always paired with text + icon) |
| `--ds-line` | `#5a4fd8` | Effect line color; links |

Rule: **two tones and a line.** A surface is paper + ink outline + soft shadow. No gradients, no blur, no transparency layers.

### 1.2 Shape

| Token | Value | Use |
|---|---|---|
| `--sk-r` | `15px` | Default radius |
| `--ds-r-sm` | `9px` | Chips, small badges |
| `--ds-r-pill` | `999px` | Avatars, pill tags |
| `--sk-bw` | `3.2px` | Border width, every outlined element |
| `--sk-sh` | `6px 7px 0 var(--sk-soft)` | Hard offset shadow, resting |
| `--ds-sh-lift` | `9px 10px 0 var(--sk-soft)` | Hover/raised (cards, modal) |
| `--ds-sh-press` | `2px 2px 0 var(--sk-soft)` | Pressed |

### 1.3 Typography

Library stack, kept as is: `-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif`. Optional: self-host Inter for consistency across OSes.

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `--ds-t-display` | 40/1.1 | 800 | Hero, empty-state headline |
| `--ds-t-h1` | 28/1.2 | 800 | Page title |
| `--ds-t-h2` | 21/1.3 | 700 | Section / card title |
| `--ds-t-body` | 15/1.4 | 500 | Default (library default) |
| `--ds-t-small` | 13/1.4 | 500 | Meta, helper text |
| `--ds-t-emoji` | 32/1 | 400 | Emoji glyphs in grids |

Headings use `letter-spacing: -0.01em`; text is always `--sk-ink` or `--sk-dim`.

### 1.4 Space & layout

4 px base: `--ds-s1` 4, `--ds-s2` 8, `--ds-s3` 12, `--ds-s4` 16, `--ds-s5` 24, `--ds-s6` 32, `--ds-s7` 48, `--ds-s8` 64.

- Content max width `--ds-max: 960px`; page gutter 16 px (mobile) / 24 px (≥ 768 px).
- Must work at 390 px wide with no horizontal scroll (library's own check).
- Breakpoints: `640px`, `768px`, `1024px` (min-width only).

### 1.5 Layers

| Token | Value |
|---|---|
| `--ds-z-nav` | 100 |
| `--ds-z-modal` | 1000 |
| `--ds-z-toast` | 2000 |
| (library FX canvas) | 2147483000, never covered |

---

## 2. Component inventory

### 2.1 From the library (used as-is)

| Element | Use in Emojify | Load |
|---|---|---|
| `<sakuga-button>` | All actions; `primary` for the main action per screen | Global (`app.html`) |
| `<sakuga-input>` | Text / search | Global |
| `<sakuga-toast>` | All feedback messages | Global |
| `<sakuga-tooltip>` | Icon-button labels | Global |
| `<sakuga-tabs>` | Section switching (e.g. emoji categories) | Per page |
| `<sakuga-checkbox>`, `<sakuga-radio>` | Settings, filters | Per page |
| `<sakuga-slider>` | Size / intensity settings | Per page |
| `<sakuga-progress>` | Uploads, long jobs | Per page |
| `<sakuga-rating>` | Favourite / rating | Per page |
| `<sakuga-toggle>` | On/off settings (~500 KB) | Per page, settings only |

Global = `<script src="/sakuga-vfx/button.js">` etc. in `app.html`, so `window.SakugaFX` exists on every page. Per page = `loadSakuga(name)` from `fx.ts` (the wrappers call it). Plain `<button>`s get a quiet secondary look from `base.css`.

### 2.2 Svelte wrappers (`src/lib/ds/controls/`)

Only for value controls, so Svelte 5 binding works: `Input`, `Toggle`, `Slider`, `Checkbox`, `Radio`, `Rating`, `Tabs`. Each wrapper renders the element, listens to `change`/`input`, and exposes `value = $bindable()`. Buttons, tooltip, toast and progress are used directly.

`src/lib/ds/toast.ts`: `toast(message, { tone })` creates one `<sakuga-toast>` and calls `show()`.

### 2.3 Our own components (`src/lib/ds/`)

All styled only with tokens. Resting state is plain: **no idle motion.**

| Component | Look | Interaction motion (see §3) |
|---|---|---|
| `Card` | Paper, ink border, `--sk-r`, `--sk-sh` | If clickable: `squash` on press, `lift` shadow on hover |
| `Modal` | Card at `--ds-sh-lift`, ink backdrop at 35%. Not a native `<dialog>`: `showModal()` puts it in the top layer, above the effects canvas | `land` in, `poof` out |
| `Nav` | Paper bar, bottom border only; active link has pink underline bar | Underline moves on a spring (same values as tabs) |
| `PageShell` | `--ds-bg`, centred column, gutter | Page change: `swoosh` (§3.4) |
| `Avatar` | Pill, ink border, soft shadow | None |
| `EmojiTile` | Square card, glyph at `--ds-t-emoji` | `squash` on press, `pick` on select, `copy` on copy |
| `EmptyState` | Display headline, dim text, one primary button | None |
| `Skeleton` | `--sk-track` blocks, no shimmer | None (no idle motion) |
| `FieldError` | `--ds-danger` text + icon under the field | Field does `nope` |

States for everything clickable: hover = `--ds-sh-lift`; press = `--ds-sh-press` + translate(4px,5px); focus-visible = 2.5px `--sk-acc` outline, 3px offset (same as the library's controls); disabled = `--sk-track` fill, `--sk-dim` text, no effects.

---

## 3. Motion system

### 3.1 Primitives available (`window.SakugaFX`)

All take page coordinates; get them with `SakugaFX.at(el, fx, fy)` → `{x, y, w, h}`.

| Primitive | What it draws | Default life |
|---|---|---|
| `puff` | Smoke lobes, overshoot in, shrink out | 0.8 s |
| `burst` | Impact star with pink needles | 0.34 s |
| `shards` | Tumbling crystal chips with gravity | 0.75 s |
| `donut` | Drifting smoke ring | 1.0 s |
| `slash` | Pink crescent swipe | 0.42 s |
| `lines` | Speed strokes | 0.3 s |
| `ticks` | Pink wedges flying off a point | 0.4 s |
| `ring` | Expanding ellipse | 0.5 s |
| `splash` | Water tongues + drops | 0.7 s |
| `wob` | Two wobble arcs | 0.45 s |
| `kira` | Four-point glint | 0.6 s |
| `sfx(name)` | Kana word, spring in, shrink out | 0.95 s |
| `squashy(el, {low, k, d, wide})` | Volume-keeping squash on press | — |
| `later(ms, fn)` | Schedules a beat | — |

Words shipped: `don` ドン (impact), `pon` ポン (pop), `shu` シュッ (swish), `zuza` ズザッ (skid), `gogo` ゴゴゴ (rumble).

### 3.2 Springs (reference values)

Unit-mass spring, `k` stiffness / `d` damping. Hand motion uses springs, never CSS easings.

| Name | k / d | Feel | Used by |
|---|---|---|---|
| `snap` | 700 / 16 | Instant, tiny overshoot | Input focus, small presses |
| `press` | 520 / 15 | Squashy | Buttons, tiles (library default) |
| `pop` | 420 / 14 | Bouncy | Confirm, modal scale |
| `slide` | 320 / 23 | Smooth arrive | Tabs, nav underline, page slide |
| `drift` | 280 / 18 | Slow travel | Toast, modal y |
| `heavy` | 160 / 14 | Weighty | Large panels |

Only CSS fallback (e.g. nav underline in CSS): `cubic-bezier(.3, 1.6, .5, 1)` 180 ms, the library's tabs curve.

### 3.3 Rules (from the library, now ours)

1. Every reaction is **beats**: anticipation → hit → follow-through → settle. One or two effects per beat.
2. **At most one kana word**, on the hit. Most moments have none.
3. Big effects fire on **release or landing**, never on press.
4. Effects **scale with energy** (speed of a drag, importance of the action).
5. Things leave by **shrinking or thinning, never fading**.
6. Squash keeps volume (wider when shorter).
7. Pink only for accents.
8. **Plain at rest**: no idle loops, pulses, shimmers.
9. Size the hit to the moment: a `don` is for "big success", not every click.

### 3.4 App recipes (`src/lib/ds/fx.ts`)

Named functions so screens never call primitives directly. Each takes an element; all are no-ops if `SakugaFX` is missing or reduced motion is on.

| Recipe | Moment | Beats |
|---|---|---|
| `squash(el)` (Svelte action `use:squash`) | Press on any of our clickables | `squashy(el, {low: .8, wide: .2})`, no effect |
| `pick(el)` | Select an emoji / item | hit: `squash` + `ticks{n:3}` · follow: `kira` at +120 ms |
| `copy(el)` | Copy emoji to clipboard | hit: `burst{r:28}` + `sfx('pon', size 72)` · follow: `kira` +250 ms |
| `save(el)` | Save / favourite | hit: `ticks{n:5}` + `puff{n:3,size:8}` · follow: `kira` +200 ms |
| `win(el)` | Big success: first sign-in, finish upload, publish | anticipation: squash .6 · hit (+200 ms): `burst{r:90}` + `shards{n:9}` + 3 `puff` + `sfx('don', 160)` · follow: 2 `donut` · settle: `kira` |
| `land(el)` | Modal / panel arrives | element springs scale .85 → 1 (`pop`) and y +24 → 0 (`drift`) · on landing: `lines{n:6}` from edges + 2 `puff` at bottom corners |
| `poof(el)` | Modal close, dismiss | element springs scale → 0 (`snap`) · `puff{n:5,size:12}` at centre |
| `remove(el)` | Delete item | hit: `shards{n:7}` + `puff` · element shrinks to 0 then collapses its height |
| `nope(el)` | Validation error, failed action | x spring kicks ±8 px (`snap`, 3 swings) · `wob` beside the field · no word, no pink |
| `swoosh(el)` | Page / route change | new content slides x 24 → 0 (`slide`) · `lines{n:4, dir: left}` at nav edge |
| `rumble(el)` | Long wait > 1.5 s (via `<sakuga-progress>`) | Library handles it (`gogo` once mid-way, `don` at 100%) |

Toasts use the library's built-in `zuza` slide. Errors use `toast(msg, {tone:'danger'})`: red text, no burst.

### 3.5 Moment map for Emojify

| Moment | Recipe |
|---|---|
| Sign in with Google clicked | `<sakuga-button primary>` built-in impact |
| Signed in for the first time | `win` on avatar + toast "Welcome!" |
| Signed in (returning) | none (plain) |
| Sign out | `poof` on avatar |
| Emoji tile pressed | `use:squash` |
| Emoji copied | `copy` |
| Item favourited | `save` (or `<sakuga-rating>` built-in) |
| Item deleted | `remove` + toast with Undo |
| Form invalid | `nope` on first bad field + `FieldError` |
| Network / server error | toast `danger` |
| Modal open / close | `land` / `poof` |
| Route change | `swoosh` |

### 3.6 Reduced motion

The library sets `SakugaFX.calm` from `prefers-reduced-motion: reduce` and then draws nothing. Our recipes follow the same rule:
- `calm` → skip every canvas effect and every spring; apply the end state instantly (modal just appears, deleted item just goes).
- State changes, focus moves and toasts still happen.
- Also add a user setting later if wanted (out of scope).

---

## 4. Decisions

| Decision | Chosen | Alternatives | Why |
|---|---|---|---|
| Token source | Library `--sk-*` + small `--ds-*` set | Tailwind theme, own token set | Library already reads `--sk-*`; one place to restyle |
| Install | Vendor files into `static/sakuga-vfx/` | `npx shadcn add` (targets `public/`), fork | SvelteKit serves `static/`; pinned copy, no build step |
| Core loading | `button.js` global in `app.html` | Load core.js separately | Guarantees `SakugaFX` on every page with the most-used control |
| Effects for our components | Recipes over `SakugaFX` | Own canvas / Framer-like lib | Same renderer and look; no second animation system |
| Wrappers | Only for value controls | Wrap all 11 | Buttons etc. need no binding; less code |
| Styling our components | Plain scoped Svelte CSS with tokens | Tailwind / CSS-in-JS | No new dependency; tokens are enough |

## 5. Risks / Trade-offs

- [Core duplicated in each component file] → load only what a page uses; consider building a single core later.
- [Toggle ~500 KB] → load only on the settings page; use checkbox elsewhere.
- [SSR: custom elements are empty before their script runs] → global scripts in `<head>` without `defer` for the four global ones; `:not(:defined)` CSS reserves size.
- [`SakugaFX` is undocumented, could change] → vendored pinned copy; all calls go through `fx.ts`, one place to fix.
- [Library tested only in headless Chromium] → manual check in Safari and Firefox before the first release.
- [Effect palette fixed in JS] → accepted; blocks dark mode for now.
- [Overlay canvas draws above modals] → intended; it ignores pointer events.
- [Effect noise] → rules in §3.3; one word per moment, most moments have none.

## 6. Migration Plan

New code only. Order: tokens → vendored scripts + types → wrappers → own components → `fx.ts` recipes → apply to the sign-in screen of `add-sveltekit-firebase-auth`. Rollback = remove `src/lib/ds/` and the script tags.

## Open Questions

- Self-host Inter, or keep the system font stack?
- Is a user-level "reduce effects" setting wanted beyond the OS preference?
