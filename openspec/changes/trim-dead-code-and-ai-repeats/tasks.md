## 1. Dead code

- [x] 1.1 Delete `src/lib/app/AccountSheet.svelte` and `src/lib/index.ts` after confirming nothing imports them (verify: `npm run check` passes)
- [x] 1.2 Remove the Emojify-scoped account styles no Emojify markup uses, searching each selector first (verify: `npm run check` and `npm run build` pass; no `.e-*` or `.who*` rule touched)
- [x] 1.3 Delete `static/ort/ort-wasm-simd-threaded.wasm` and `.mjs` (verify: after deploy, the voice model loads and transcribes on the live site with only the `asyncify` files requested)

## 2. Fit answer kept for a day

- [x] 2.1 In `src/lib/fit.ts`, save fit answers to `localStorage` per account and title with a timestamp; `cachedFit` and `askFit` use entries younger than 24 h (verify: `npm run check`; reloading and asking again sends no AI request)
- [x] 2.2 Remove `fit:` entries on sign-out (verify: after sign-out no `fit:` key is left in `localStorage`)

## 3. Idle orb

- [x] 3.1 In `AiOrb.svelte`, draw at about 15 fps after 2 s without pointer, pulse, voice level or thinking, and back to full rate on any of them (verify: `npm run check`; in the browser the frame count over 5 idle seconds drops to about 75)

## 4. Ship

- [x] 4.1 Run `npm run check` and `npm run build`, then deploy when asked (verify: both pass)
