## Context

See proposal.md. `fit.ts` caches fit answers in a module `Map` (per tab). `AiOrb.svelte` runs a `requestAnimationFrame` loop while visible (IntersectionObserver) and not `calm()`. The voice model runtime is loaded from `/ort/`; the live test requested only `ort-wasm-simd-threaded.asyncify.{mjs,wasm}`. The redesigned Emojify account sheet uses `.e-*` classes; the old `:global([data-theme='emojify']) section/.row/...` rules only matched the Emojify branch that was replaced.

## Goals / Non-Goals

**Goals:** fewer repeated fit requests, less idle CPU on title pages, a smaller deploy, no visible change.

**Non-Goals:** Firestore listener or document-shape changes; caching mood or compare answers across visits; changing the Anime account sheet's look.

## Decisions

- **Fit cache in `localStorage`**, key `fit:<uid>:<type>-<id>`, value `{ at, fit }`; read on `cachedFit`, written after `askFit`, entries older than 24 h ignored and removed. Per-uid keys keep accounts apart; `signOut` already clears AI keys, so it also removes `fit:` keys. Alternative (Firestore) rejected: it adds reads and writes to save an AI call that costs the person's own quota.
- **Orb idle throttle:** track `lastActive` (pointer move or down, `pulse()`, `level > 0.1`, `thinking`). In `draw`, if idle for 2 s, skip frames until 66 ms passed since the last drawn one, still scheduling the next `requestAnimationFrame`. Simpler than a `setTimeout` loop and keeps the visibility logic as is.
- **Dead CSS:** delete only Emojify-scoped rules in `themes/anime/AccountSheet.svelte` whose selectors no longer match markup in the Emojify branch (`section`, `h3`, `.row`, old `.keyhow` grid rules, `.link`, `.card`); keep `.who*`, `.e-*`, `.keyhow` styles the key screen uses. Check each removed selector with a search before deleting.
- **Runtime files:** delete `static/ort/ort-wasm-simd-threaded.wasm` and `.mjs`; keep the `asyncify` pair.

## Risks / Trade-offs

- [Another browser requests the plain runtime build] -> verify on the deployed site that the voice model still loads; restore the two files from `node_modules/onnxruntime-web/dist` if not.
- [Removing a CSS rule still in use] -> search each selector in the Emojify markup first; type-check and build after.
- [A stale fit answer after the person's list changed a lot] -> 24 h limit; acceptable.
