## Why

AI picks and guides need each user's own Gemini API key, and the only help today is one line of text pointing to aistudio.google.com. Many users stop there. A short in-app video showing exactly where to click and where to paste the key should get more people through setup.

## What Changes

- A 25-30 s vertical (9:16) silent tutorial video with burned-in captions: get a Gemini API key in Google AI Studio, then paste it into Emojify's account sheet.
- Visual style: papercraft pieces in Emojify's clean look (off-white cardstock on #121212, logo-yellow accent, Geist captions, calm folds, no bounce). The same file is used in both themes.
- Real screenshots (AI Studio + Emojify) printed onto paper cards; all personal data redacted; no real API key ever captured.
- A "How to get one" link next to every Gemini-key hint opens the video in a dialog, with an "Add my key" button that goes straight to the key form.

## Capabilities

### New Capabilities
- `gemini-key-guide`: the in-app Gemini key tutorial video, where it is offered, and how it plays.

### Modified Capabilities

## Impact

- New assets: `static/guides/gemini-key.{mp4,webm,jpg}` (target under ~2 MB total).
- Video source (render page, redacted screenshots) kept in the repo under `video/gemini-key/`, so it can be re-rendered when AI Studio changes.
- `src/lib/themes/anime/AiKeyHint.svelte`, the AI page's no-key empty state, and the account sheet's AI picks section gain the link.
- A small shared `KeyGuide` dialog component.
