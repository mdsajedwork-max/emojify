## Why

Emojify v2 has no code yet. It needs an app foundation with one-click sign-in and a free hosted database, so that features can be built on top of authenticated users.

## What Changes

- New SvelteKit (TypeScript) project at the repo root.
- One-click "Sign in with Google" via Firebase Authentication, plus sign-out.
- Firestore (Firebase free Spark plan) as the database, replacing the earlier MongoDB idea.
- On first sign-in, a user profile document is created in Firestore; each user can read and write only their own data (Firestore Security Rules).
- Assumption: emojify's app data model is not defined yet, so this change stores only the user profile. Feature data comes in later changes.

## Capabilities

### New Capabilities
- `user-auth`: Google one-click sign-in, sign-out, session persistence, and protected pages.
- `user-profile`: Per-user profile record stored in Firestore, accessible only by its owner.

### Modified Capabilities
<!-- none -->

## Impact

- New dependencies: `@sveltejs/kit`, `svelte`, `vite`, `firebase` (client SDK).
- External setup: a Firebase project with the Google provider enabled, a Firestore database, and an authorized domain for localhost.
- Config: Firebase web config in `.env` (`VITE_FIREBASE_*`), which is not secret but is kept out of the code.
