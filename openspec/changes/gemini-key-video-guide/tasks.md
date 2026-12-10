## 1. Screenshots

- [x] 1.1 With the user signed in to AI Studio in the built-in browser, capture 720-wide phone screenshots of the API key page and the Create API key flow (stopping before a real key is created). Verify: images saved under `video/gemini-key/raw/` (not committed).
- [x] 1.2 Capture the Emojify account sheet (AI picks section, pasted fake key, the "key works" tick) from the local dev server with a test account. Verify: images saved under `video/gemini-key/raw/`.
- [x] 1.3 Redact every email, name, avatar, project ID and key, then save to `video/gemini-key/shots/`. Verify: each redacted image is reviewed and shows no personal data.

## 2. Video

- [x] 2.1 Build `video/gemini-key/index.html`: a deterministic papercraft scene in the Emojify look following the design's shot timing and captions. Verify: opens in a browser and scrubbing by frame shows every shot.
- [x] 2.2 Render to `static/guides/gemini-key.mp4` (H.264, 720×1280, 30 fps), `.webm` and the `.jpg` poster. Verify: 25-30 s long, loops seamlessly, total under ~2 MB.
- [x] 2.3 Review the render frame by frame for personal data and caption readability. Verify: the user approves the video.

## 3. In-app

- [x] 3.1 Create `src/lib/app/KeyGuide.svelte` (Modal + muted, looping, inline video; with reduced motion, no autoplay and with controls; an "Add my key" button that calls `openKey`). Verify: `npm run check` passes.
- [x] 3.2 Add the "How to get one" control to `AiKeyHint`, the AI page's no-key empty state and the account sheet's AI picks section (only while no key is saved). Verify: `npm run check` passes and each link opens the guide.
- [x] 3.3 Add `video/` to `.vercelignore`. Verify: a production build does not include the video source folder.

## Notes

- 1.1: the built-in browser got 403 "caller does not have permission" from AI Studio, so the user supplied the three AI Studio screenshots instead.
- 1.2: the Emojify steps are drawn as paper UI in the render script (our own screens, no account data) instead of captured.
- 2.1: built as a Python + Pillow renderer piped into ffmpeg (`video/gemini-key/render.py`), not an HTML page: no headless browser is installed. Re-render with `python video/gemini-key/render.py`.
