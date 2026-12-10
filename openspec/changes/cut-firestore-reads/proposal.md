## Why

On 2026-12-08 the project hit the Firestore free quota (Spark: 50K reads/day). Usage showed about 138K reads in 24 hours, so every database call failed with `RESOURCE_EXHAUSTED`: guides, list saves and profiles. Most of the reads came from development. Local dev, browser checks and Puppeteer runs all use the production database. Firestore runs without a local cache, so every reload re-reads the whole list. On top of that, listeners left behind by hot reloads pile up.

## What Changes

- **Local development uses the Firebase emulators** (Auth + Firestore) when a dev flag is set, so dev and agent tests use no production quota. The server's admin SDK follows the same flag. Emulator data is kept between runs.
- **The browser keeps a local copy of Firestore data** (persistent IndexedDB cache, shared across tabs). A reload pays only for documents that changed. Signing out clears that copy, so a shared device keeps nothing.
- **Hot reload stops old listeners** in the modules that start them at load time (list, social, home AI, invites/members, notes), so dev edits no longer stack duplicate listeners.
- **The Guides tab reads once per visit and shows fewer guides at first** (30, with "Show more"), instead of a live listener on 100 guides every time it opens.
- **The community list reads once per visit and shows 20 people, not 50.**

## Capabilities

### New Capabilities
- `firestore-read-budget`: how many Firestore reads the app may spend: reloads served from a local copy, a local copy cleared on sign-out, bounded Guides and community reads, and development kept off the production database.

### Modified Capabilities
_None. There are no main specs yet._

## Impact

- **Client:**
  - `src/lib/db.ts`: cache settings, emulator connection, clear on sign-out.
  - `src/lib/firebase.svelte.ts`: Auth emulator.
  - Sign-out path in `AccountSheet`.
  - HMR dispose in `watchlist.svelte.ts`, `social.svelte.ts`, `homeai.svelte.ts`, `link.svelte.ts`, `notes.svelte.ts`.
  - `guides.svelte.ts` and `GuidesTab.svelte`.
  - `social.svelte.ts` `community()` and its My List caller.
- **Server:** `src/lib/server/admin.ts` honours the emulator variables.
- **Tooling:**
  - `firebase-tools` devDependency.
  - `firebase.json` emulator ports.
  - An `npm run emulators` script.
  - `.env.example` documents the flag.
  - `.emulator-data/` added to `.vercelignore`.
- **Prerequisite (the user does this):** install Java 21 for the Firestore emulator.
- **Production:** no data migration and no rules change. Older cached clients keep working.
