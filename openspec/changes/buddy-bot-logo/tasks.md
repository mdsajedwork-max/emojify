## 1. Clean up

- [x] 1.1 Delete `src/lib/themes/emojify/BotHead.svelte` and `BotHead3D.svelte`; verify `grep -r BotHead src` is empty and `npm run check` passes

## 2. Model in Sculta

- [x] 2.1 Write `scripts/mascot/buddy.sculta` with the named parts (head, cheeks, eyes + glints, mouth, tongue, ear bolts, antenna + tip, clapper base, clapper stick with stripes) and materials matching the logo colours; verify `sculta eval --scene --out static/mascot/buddy.glb --render <scratch>/buddy.png buddy.sculta` exits 0 under `--strict`
- [x] 2.2 Iterate on proportions and detail using `sculta render --view front|iso` previews until it reads as the logo turned buddy bot; verify by viewing the PNGs, then share the preview with the user for a go-ahead before runtime work
- [x] 2.3 Check the GLB: part names present, orientation (Z-up → Y-up), and size within about 150 KB; verify with a small node script that lists mesh names and bounding boxes

## 3. AI busy signal

- [x] 3.1 Add an AI-busy listener (`onAiBusy`) and wrap `ask()` in `src/lib/gemini.ts` with increment/decrement in `try/finally`; verify `grep` finds no Gemini fetch outside `ask()` and `npm run check` passes

## 4. Mascot renderer

- [x] 4.1 Add `three` to dependencies; verify `npm install` succeeds and the Anime build does not import it (dynamic import only from the Emojify mascot)
- [x] 4.2 Create `src/lib/themes/emojify/Mascot.svelte`: lazy-load three + GLTFLoader, load the GLB, studio lights + environment reflections + tone mapping, contact-shadow plane, inverted-hull outline (thicker below 48px, no glints below 48px), render on demand, DPR ≤ 2, pause when hidden; verify `npm run check` passes
- [ ] 4.3 Add the deformation shader patch (squash/stretch, puff, bend/lean, jiggle) and part transforms (clapper hinge, eye scale and gaze, mouth open); verify each parameter changes the pose by setting it from a dev-only query flag
- [ ] 4.4 Add expression tracks (happy, wink, laugh, surprised, curious, proud, thinking) with spring blending back to rest; verify each plays and returns to the rest pose without a jump

## 5. Wire into the logo

- [x] 5.1 Make the Emojify `Logo.svelte` show the flat SVG first and fade in `Mascot` after its first frame; keep the SVG on WebGL/GLB failure and with reduced motion show only the rest pose; verify `npm run check` passes
- [ ] 5.2 Play one random expression (not the previous one) on mount and on each `afterNavigate`; loop `thinking` while the AI busy count is above zero; verify no animation loop runs at rest (no requestAnimationFrame after the track ends)

## 6. Check

- [ ] 6.1 User checks the login page (112px) and the top bar in the browser on phone and desktop: page-load expression, thinking during an AI pick, still at rest, Anime unchanged; adjust from feedback before deploying
