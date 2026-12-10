## Context

The app is client-rendered only (`ssr = false`). `app.html` paints a boot skeleton from inline CSS and hides it once the app renders a `<main>` (`html.booting body:has(main) .boot`). Its frame styles (3.2px ink border, `4px 5px 0` shadow) are Anime's for every theme; only colour variables change for Emojify. The boot script reads `emojify:prefs` and sets `data-theme` and `data-mode` before first paint, and skips `booting` on `/`. The sign-in page (`routes/+page.svelte`) has no `<main>`; it renders immediately with a "Loading…" button until `session.ready`, then redirects signed-in people to `/home`. Firebase restores the session from IndexedDB, so there is no synchronous way to know at boot that someone is signed in. `themes/emojify/Logo.svelte` shows Anime's flat mark until `Mascot.svelte` (three.js) loads at idle time.

## Goals / Non-Goals

**Goals:** no Anime-style or old artwork in Emojify between first paint and the first page; signed-in people never see the sign-in screen.

**Non-Goals:** removing the Anime theme; changing the in-app page skeletons (they already follow Emojify tokens); making the 3D bot load sooner.

## Decisions

- **Emojify boot styles via `html[data-theme='emojify']` rules in `app.html`:** `border: 0; box-shadow: none; opacity: 1` on `.boot-f`, no bar border, Emojify radius (12px). Inline, so they apply at first paint. Alternative (loading tokens.css early) rejected: it is a render-blocking request.
- **Signed-in hint `emojify:in` in localStorage:** set to `1` when `onAuthStateChanged` reports a user, removed when it reports none (which covers sign-out and expired sessions). The boot script adds `booting` on `/` when the hint is set. `+page.svelte` renders nothing while `!session.ready && hint`; when the session is known with no user it removes the `booting` class and shows the sign-in screen; with a user, the existing redirect to `/home` renders `<main>`, which hides the skeleton. Only a flag, no personal data.
- **Bot still:** a transparent still of the bot's resting pose captured from `Mascot.svelte` in the browser (WebGL canvas with `preserveDrawingBuffer`, or a screenshot cut out), saved as WebP, about 128px for 2x. `Logo.svelte` shows it in place of `<Anime>`; it stays when 3D fails. Same idea as the orb images.
- **Favicon:** a 64px PNG of the same still replaces `favicon.svg` in `routes/+layout.svelte`.

## Risks / Trade-offs

- [The hint is stale (session revoked)] -> the skeleton shows for the time auth takes, then the sign-in screen; acceptable.
- [Capturing a WebGL canvas returns blank without `preserveDrawingBuffer`] -> set it only on the temporary capture page, or use a pane screenshot on a plain background and cut it out.
- [Emojify boot layout still differs a little from the real Home layout] -> fine: it only has to be neutral and on-theme for a moment.
