## Context

`AiKeyHint` (themed dispatcher, Anime implementation) renders "{text} [Add my key]" and is used by the guide page, Guides tab, GuideBuilder and GuideCheck. The AI page shows its own no-key `EmptyState`; the account sheet's AI picks section has its own key form. `openKey` already opens the account sheet at the key field. Emojify dialogs become bottom sheets on phones.

## Goals / Non-Goals

**Goals:** one small, re-renderable video; one dialog used from every entry point; zero personal data in the published video.

**Non-Goals:** voice-over or music; localisation; a theme-specific video; hosting outside the app's static folder.

## Decisions

- **Script (captions, at most 6 words a line):** 1) "Get a free Gemini key" 2) "Open aistudio.google.com/apikey" 3) "Tap Create API key" 4) "Copy your key" 5) "Emojify: avatar → Your account" 6) "Paste in AI picks → Save" 7) "Done ✓".
- **Shot timing (about 30 s):** intro 0-3, sign-in page 3-9, Create API key 9-15, copy (fake key) 15-19, Emojify account sheet → paste → tick 19-27, end card 27-30; the last frame matches the first so the loop is seamless.
- **Look:** papercraft in Emojify's clean look: off-white `#fafafa` cardstock on a `#121212` ground, `#ffcf3f` as the only colour (tap dots, key card, tick), Geist 600 captions, one soft contact shadow per piece, no outlines or textures; hinge folds of 0.4-0.6 s with plain ease-out, no overshoot; slow camera push-ins on the key UI.
- **Build:** a self-contained render page (three.js or Canvas2D, deterministic by frame number), rendered frame by frame to MP4 (H.264, 720×1280, 30 fps, CRF tuned to stay under ~1.5 MB) and WebM; poster frame = the end card. Source lives in `video/gemini-key/` (excluded from the deploy via `.vercelignore`).
- **Screenshots:** AI Studio is captured in the built-in browser after the user signs in themselves; I never type credentials and never create a real key (the key dialog is drawn with the fake `AIza••••demo`). Emojify is captured from the local dev server with a test account. Redaction (blur or placeholder) is applied to the image files before they enter the render page; only redacted files are committed.
- **In-app:** a new `src/lib/app/KeyGuide.svelte` dialog (uses `Modal`): `<video muted loop playsinline autoplay preload="none" poster>` with mp4 and webm sources; with reduced motion it drops `autoplay` and adds `controls`. An "Add my key" button calls `openKey`. `AiKeyHint` gets a "How to get one" text button; the AI empty state and account sheet (no key) get the same link.

## Risks / Trade-offs

- AI Studio's UI changes often → the video goes stale; keeping the source makes re-shooting a short job. Capture it on the build day; don't rely on remembered layouts.
- A missed piece of personal data in a screenshot → the spec requires a frame-by-frame review before publishing.
- Video weight → `preload="none"` so nothing downloads until the dialog opens.
