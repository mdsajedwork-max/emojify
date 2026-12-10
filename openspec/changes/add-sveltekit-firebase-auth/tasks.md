## 1. Project setup

- [x] 1.1 Scaffold SvelteKit (TypeScript, minimal) at the repo root; verify `npm run dev` serves the default page
- [x] 1.2 Install `firebase`; verify it is listed in package.json and `npm run check` passes

## 2. Firebase console (user signs in, Claude guides in the browser)

- [x] 2.1 Create a Firebase project and register a web app; verify the config values are copied into `.env` as `VITE_FIREBASE_*` and `.env` is in `.gitignore`
- [x] 2.2 Enable the Google sign-in provider and confirm `localhost` is an authorized domain; verify both in the console
- [x] 2.3 Create a Firestore database (production mode); verify it shows as empty in the console

## 3. Auth

- [x] 3.1 Add `src/lib/firebase.ts` (app init, auth, db, user store); verify `npm run check` passes
- [ ] 3.2 Add "Sign in with Google" and "Sign out" to the home page; verify manually that sign-in shows the name and avatar and that a closed popup shows a message
- [x] 3.3 Add the protected app routes (`/home` etc.) (ssr=false, redirect when signed out); verify the signed-out redirect and that the session survives a reload

## 4. Profile and rules

- [ ] 4.1 Upsert `users/{uid}` on sign-in (createdAt only on first sign-in, lastLoginAt always); verify the doc in the Firestore console after two sign-ins
- [ ] 4.2 Add `firestore.rules` (owner-only) and publish it in the console; verify that reading another uid's doc fails in the Rules Playground
