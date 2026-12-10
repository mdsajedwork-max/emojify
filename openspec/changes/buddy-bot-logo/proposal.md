## Why

The Emojify mark (a yellow squircle emoji wearing a clapperboard hat) is a flat, still SVG. The app now leans on AI
(AI picks, "Will I like it?"), and the brand needs a friendly buddy character that feels alive at those moments and
looks rich at large sizes (the login page shows it at 112px, and it may be reused elsewhere). Two earlier mascot
attempts (`BotHead.svelte`, `BotHead3D.svelte`) went in a different direction and are unused.

## What Changes

- New Emojify mascot: the current logo turned into a **3D cartoon buddy bot**. Same identity (yellow squircle head,
  ink outline feel, pink cheeks, open smile, clapperboard hat) plus bot details (side ear bolts, a small antenna, a
  visor-like eye shine). Modelled in **Sculta** (installed globally, `sculta` CLI 0.4.6) and exported as a GLB asset.
- **Cartoony expressions** that change the head's shape: squash on a laugh, stretch on surprise, bend/lean when
  curious, puff up when proud, plus eye/mouth/clapper poses (wink, happy arcs, clapper snap like a mouth).
- **When it animates (only then):** one expression plays on each new page load; a looping "thinking" expression
  plays while any AI request is running. Otherwise it rests still on a friendly default pose.
- **Rendering:** a lightweight WebGL renderer (three.js) with studio lighting and a soft contact shadow; loaded
  lazily, with the current SVG logo shown until it is ready and kept as the fallback (no WebGL, reduced motion,
  load failure).
- Replaces the Emojify `Logo` everywhere it appears (top bar, login page); Anime keeps its logo.
- **Removed:** `src/lib/themes/emojify/BotHead.svelte` and `src/lib/themes/emojify/BotHead3D.svelte` (unused).
- New dependency: `three` (runtime). Sculta is a dev-time tool only (not bundled; it is GPL-3.0).

## Capabilities

### New Capabilities
- `brand-mascot`: the Emojify 3D buddy bot logo: its look, its expressions, when it animates, and its fallbacks.

### Modified Capabilities
<!-- none: no existing specs -->

## Impact

- Code: `src/lib/themes/emojify/Logo.svelte` (renders the bot), new mascot component(s) under
  `src/lib/themes/emojify/`, a shared "AI busy" signal set by `ask()` in `src/lib/gemini.ts`.
- Assets: a Sculta source script (kept in the repo, e.g. `scripts/mascot/`) and the exported GLB under `static/`.
- Dependencies: adds `three` (~150 KB gzipped for core + GLTF loader), loaded only in Emojify, after first paint.
- Pages: top bar (all Emojify pages), login page (`src/routes/+page.svelte`). Anime theme unaffected.
- Deleted: `BotHead.svelte`, `BotHead3D.svelte` (no imports remain).
