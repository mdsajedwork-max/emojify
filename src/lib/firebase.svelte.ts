import { initializeApp } from 'firebase/app';
import {
	browserLocalPersistence,
	connectAuthEmulator,
	getRedirectResult,
	GoogleAuthProvider,
	indexedDBLocalPersistence,
	initializeAuth,
	onAuthStateChanged,
	signInWithPopup,
	signInWithRedirect,
	signOut,
	type User
} from 'firebase/auth';

// Deployed: sign in through this site's own domain (src/routes/__/auth proxies Firebase's handler), because phone
// browsers block the redirect's storage across domains. Locally: Firebase's domain, as before.
// Each deployed host needs https://<host>/__/auth/handler in the Google OAuth client's redirect URIs.
const local = typeof location === 'undefined' || location.hostname === 'localhost';
const app = initializeApp({
	apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
	authDomain: local ? import.meta.env.VITE_FIREBASE_AUTH_DOMAIN : location.host,
	projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
	appId: import.meta.env.VITE_FIREBASE_APP_ID
});

// No popup/redirect resolver here: getAuth() would register one and load Firebase's auth iframe on every page load.
// The resolver is passed to the sign-in calls instead, and loaded only when one of them runs.
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });

/** Local dev with VITE_FIREBASE_EMULATOR=1 (npm run emulators): sign-in and Firestore use the local emulators, never the
 *  production project. Always false in a production build. */
export const emulated = import.meta.env.DEV && !!import.meta.env.VITE_FIREBASE_EMULATOR;
if (emulated && typeof window !== 'undefined') connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const resolver = () => import('firebase/auth').then((m) => m.browserPopupRedirectResolver);
// set just before a redirect sign-in, read once on the page it returns to (same tab)
const REDIRECT_FLAG = 'emojify:redirect';

// ready = first auth event received (so guards don't redirect too early)
export const session = $state<{ user: User | null; ready: boolean }>({ user: null, ready: false });

onAuthStateChanged(auth, (user) => {
	session.user = user;
	session.ready = true;
	// remembered for the next load: app.html then shows the boot skeleton on the sign-in page instead of the sign-in screen
	try {
		if (user) localStorage.setItem('emojify:in', '1');
		else localStorage.removeItem('emojify:in');
	} catch {
		/* no storage: the sign-in screen may show for a moment */
	}
});

// Sign-in by redirect (used when the popup is blocked) completes on the page it returns to. Its error is shown on the
// sign-in page. The sign-in records are written by the session handler in social.svelte.ts, which runs for every
// sign-in method. Other page loads don't read the redirect, so they don't contact Firebase's auth helper pages.
export const redirect = $state<{ error: string | null }>({ error: null });
const returningFromRedirect = (() => {
	try {
		return sessionStorage.getItem(REDIRECT_FLAG) === '1';
	} catch {
		return false; // storage blocked: no redirect to finish
	}
})();
if (returningFromRedirect) {
	(async () => {
		try {
			await getRedirectResult(auth, await resolver());
		} catch (e) {
			console.error(e);
			redirect.error = 'Sign-in failed. Please try again.';
		} finally {
			sessionStorage.removeItem(REDIRECT_FLAG);
		}
	})();
}

/** Returns an error message, or null on success / user cancel. */
export async function signInWithGoogle(): Promise<string | null> {
	const provider = new GoogleAuthProvider();
	try {
		await signInWithPopup(auth, provider, await resolver());
		return null;
	} catch (e) {
		const code = (e as { code?: string }).code;
		if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request')
			return 'Sign-in cancelled.';
		if (code === 'auth/popup-blocked') {
			sessionStorage.setItem(REDIRECT_FLAG, '1');
			await signInWithRedirect(auth, provider, await resolver());
			return null;
		}
		console.error(e);
		return `Sign-in failed (${code ?? 'unknown'}). Please try again.`;
	}
}

export const logOut = () => signOut(auth);
