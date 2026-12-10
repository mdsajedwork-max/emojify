## Context

- The Emojify `Logo` (`src/lib/themes/emojify/Logo.svelte`) wraps Anime's SVG mark, still (no animation). It is used
  in the top bar (`TopBar.svelte`, about 26–34px) and on the login page (`src/routes/+page.svelte`, 112px).
- Sculta (`sculta` CLI 0.4.6, installed globally, GPL-3.0) is a headless modelling engine: Sculta-Pipe scripts →
  watertight meshes with PBR materials, exported to `.glb`, plus studio PNG previews (`sculta render`). It has
  `deform(bend|twist|taper|lattice)` and `subsurf`, but **no animation, morph targets or GPU renderer**.
- All Gemini calls go through `ask()` in `src/lib/gemini.ts`; "AI busy" is currently local state per page.
- No `three` dependency yet. Two earlier, unused attempts (`BotHead.svelte`, `BotHead3D.svelte`) are to be deleted.

## Goals / Non-Goals

**Goals:**
- One reusable mascot component that renders the GLB with studio light, an ink outline and a contact shadow.
- Expressions as squash/stretch/bend of the whole head plus part poses, driven by short keyframe tracks.
- Draw only while an expression plays; idle = one still frame, no animation loop.

**Non-Goals:**
- Interactive pointer tracking, idle loops, or sounds.
- Using the mascot in other places yet (the component is built to be reusable; placing it elsewhere is later work).
- Changing the Anime theme's logo.

## Decisions

1. **Model in Sculta at dev time, ship only the GLB.** A source script `scripts/mascot/buddy.sculta` defines named
   parts: `head` (subdivided rounded box), `cheekL/R`, `eyeL/R` (+ glints), `mouth`, `tongue`, `boltL/R`,
   `antenna` + `tip`, `clapperBase`, `clapperStick` (with stripes). `sculta eval --scene --out
   static/mascot/buddy.glb --render <preview>.png` builds it; the preview PNG is used to check the model while
   modelling. Sculta and its WASM are never bundled (keeps the GPL engine out of the app; only its output ships).
   *Alternative:* hand-written SDF shader (tried twice, hard to detail and to judge). *Alternative:* Blender (not
   installed; not the tool the user asked for).
2. **Render with three.js, lazily.** `three` core + `GLTFLoader`, dynamically imported by the Emojify Logo after
   first paint (idle callback), so Anime and first paint never pay for it. Lighting: hemisphere fill + key
   directional + rim directional, `RoomEnvironment` for glossy reflections, ACES tone mapping; a radial-gradient
   plane for the contact shadow (cheaper than shadow maps, softer at small sizes).
   *Alternative:* `<model-viewer>` (heavier, less control over deformation).
3. **Ink outline by inverted hull.** Each visible mesh gets a back-face, dark, slightly inflated copy (normal push in
   the vertex shader), matching the flat logo's dark outline. *Alternative:* post-process edge pass (costly, blurry
   at 32px).
4. **Expressions are runtime deformation, not baked morphs.** Sculta can't export morph targets, and baking lattice
   variants would need identical topology across exports (unverified). Instead a shared vertex-shader patch
   (`onBeforeCompile`) applies, around the head's base: non-uniform scale (squash/stretch, puff), a bend about a
   vertical arc (lean/curious), and a small wobble term (jiggle). Parts also get transforms: clapper stick hinge
   angle, eye scale (wink, wide), eye gaze offset, mouth open scale.
   One parameter set → any pose; springs blend poses so every expression returns to rest smoothly.
5. **Expression tracks.** A small table: each expression = duration + keyframes of the parameter set (e.g.
   surprised: stretchY 1.18, widen 0.9, eyes 1.35, stick -10°). Played by a tiny tween + spring; `thinking` loops.
   On page load: one random expression from the friendly set (happy, wink, laugh, surprised, curious, proud).
6. **Triggers.**
   - Page load: SvelteKit `afterNavigate` in the Emojify Logo plays one expression (also on first mount).
   - AI busy: a tiny shared store (`src/lib/aibusy.svelte.ts`, a counter) that `ask()` increments/decrements in a
     `try/finally`; the Logo plays `thinking` while the count is above zero.
7. **Render on demand.** The render loop runs only while a track plays; at rest it renders one frame and stops.
   Pauses when the tab is hidden. DPR capped at 2. One WebGL context per mascot instance (only one on screen today).
8. **Fallback.** The flat SVG logo renders first; the canvas fades in over it after its first frame. On WebGL or
   GLB failure the SVG stays. Reduced motion: one rest frame, no tracks.

## Risks / Trade-offs

- [Sculta is CAD-oriented; soft cartoon forms may look stiff] → rounded boxes + `subsurf`, `smooth()` shading;
  check every iteration with `sculta render` previews before wiring the runtime.
- [Sculta is Z-up; glTF is Y-up] → verify the exported orientation once and correct with one root rotation.
- [GLB size from subdivision] → `decimate` / fewer subsurf levels; budget about 150 KB for the GLB.
- [three.js adds ~150 KB gzipped] → Emojify-only, dynamically imported after first paint; cached afterwards.
- [Detail is lost at 32px in the top bar] → same model, but thicker outline and no glints below 48px.
- [Expression on every navigation could feel busy] → one short track (about 1.2 s), never repeats the previous one.
- [Two earlier 3D attempts were built unseen] → the user reviews a preview PNG of the model, then the live mascot
  in the browser, before deploying.

## Migration Plan

Ship behind the Emojify theme only. Rollback: point the Emojify `Logo` back to the flat SVG (one import), delete the
GLB, and drop `three` from dependencies.

## Open Questions

- Exact proportions and colours of bot details (bolt colour, antenna length): decided from the preview renders with
  the user; they do not change the approach.
