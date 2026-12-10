## Context

The repo is empty apart from OpenSpec. The user chose the Firebase free Spark plan for both auth and the database (see proposal.md, Why). Requirements are in specs/user-auth and specs/user-profile.

## Goals / Non-Goals

**Goals:**
- Minimal SvelteKit app: home page with sign-in, and a protected `/app` page showing the profile.
- All data access goes from the browser directly to Firestore, secured by Security Rules.

**Non-Goals:**
- Server-side session cookies and `firebase-admin` (no server to secure yet).
- Emojify feature data, deployment and hosting choice.

## Decisions

- **Client-only Firebase with `adapter-auto`, SSR off for `/app`.** Auth state lives in the Firebase SDK (it persists in IndexedDB), and Firestore rules enforce access. This avoids a service-account key and server code. Alternative: session cookies plus firebase-admin. Add that only when server routes need the user.
- **`signInWithPopup` + `GoogleAuthProvider`.** Gives the one-click flow. Fallback: `signInWithRedirect` if popups get blocked on mobile.
- **One Svelte store from `onAuthStateChanged`** in `src/lib/firebase.ts`, alongside the app init. The `/app` guard waits for the first auth event, then redirects if there's no user.
- **Profile write:** `setDoc(doc(db,'users',uid), {...}, {merge:true})` on sign-in, with `createdAt` only set when the doc is missing. This covers both the first-sign-in and returning-user scenarios.
- **Rules:** `match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }`, everything else denied. Kept in `firestore.rules` in the repo.

## Risks / Trade-offs

- [Spark limits: 50k reads/day, 20k writes/day] → Fine for development; move to Blaze if usage grows.
- [Firebase web config visible in the browser] → Expected and safe; Security Rules are the real boundary, so rules must be deployed before real use.
- [Popup blocked] → Show a message and fall back to redirect.

## Migration Plan

New project, nothing to migrate. Firebase console setup (create project, enable Google provider, create Firestore, publish rules) is done by the user in the browser, with guidance.
