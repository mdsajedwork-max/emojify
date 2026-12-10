// Server-only Firebase Admin: writes the shared franchise data and checks who is calling (Firebase ID tokens).
// The service account comes from FIREBASE_SERVICE_ACCOUNT (src/env.ts). Never import this from client code.
import { error } from '@sveltejs/kit';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { FIREBASE_SERVICE_ACCOUNT } from '$app/env/private';

// Local dev with VITE_FIREBASE_EMULATOR=1: the Firestore and Auth emulators (npm run emulators), as in the browser.
// Always false in a production build.
const emulated = import.meta.env.DEV && !!import.meta.env.VITE_FIREBASE_EMULATOR;
if (emulated) process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';

// created on first use, so loading this module (or building) never needs the secret
function app() {
	const [existing] = getApps();
	if (existing) return existing;
	if (emulated) return initializeApp({ projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID });
	if (!FIREBASE_SERVICE_ACCOUNT) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
	// a pasted value may carry a byte-order mark (BOM) or stray whitespace, which JSON.parse rejects
	return initializeApp({ credential: cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT.replace(/^﻿/, '').trim())) });
}

/** Firestore with admin rights (bypasses the security rules). */
export const adminDb = () => getFirestore(app());

/** The web API key of this project (public: it is already in the client bundle). */
const WEB_KEY = import.meta.env.VITE_FIREBASE_API_KEY;

/** The caller's uid from `Authorization: Bearer <Firebase ID token>`. Google checks the token (accounts:lookup), which
 *  avoids firebase-admin/auth: its token verifier needs an ESM-only package that fails to load on Vercel's Node runtime.
 *  401 when missing or invalid, 502 when Google can't be reached. */
export async function verifyUser(request: Request): Promise<string> {
	const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
	if (!token) error(401, 'Sign in first');
	if (!WEB_KEY) throw new Error('VITE_FIREBASE_API_KEY is not set');
	const r = await fetch(`${emulated ? 'http://127.0.0.1:9099/' : 'https://'}identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(WEB_KEY)}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ idToken: token })
	}).catch(() => null);
	if (!r) error(502, 'Could not check sign-in');
	const uid = r.ok ? ((await r.json().catch(() => null)) as { users?: { localId?: string }[] } | null)?.users?.[0]?.localId : undefined;
	if (!uid) error(401, 'Sign in again');
	return uid;
}

/** A failed database or lookup call: 503 when Firestore's daily quota is used up (code 8, RESOURCE_EXHAUSTED), so the
 *  app can say so instead of a vague failure; otherwise 502 with `message`. */
export function failed(e: unknown, message: string): never {
	if ((e as { code?: unknown })?.code === 8) error(503, "Emojify hit today's database limit. Try again in a few hours.");
	error(502, message);
}
