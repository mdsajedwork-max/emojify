// Firestore, kept out of firebase.svelte.ts so the sign-in page doesn't download it.
// Only the (app) pages import this (via social / watchlist / watched).
// In the browser it keeps a local copy (IndexedDB, shared by tabs): a reload resumes its listeners and pays only for
// documents that changed (within Firestore's 30-minute resume window). Sign-out deletes the copy (clearLocalCopy).
import {
	clearIndexedDbPersistence,
	connectFirestoreEmulator,
	initializeFirestore,
	memoryLocalCache,
	persistentLocalCache,
	persistentMultipleTabManager,
	terminate
} from 'firebase/firestore';
import { auth, emulated } from './firebase.svelte';

const browser = typeof window !== 'undefined';
export const db = initializeFirestore(auth.app, {
	localCache: browser ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : memoryLocalCache()
});
if (emulated && browser) connectFirestoreEmulator(db, '127.0.0.1', 8080);

/** Sign-out: stop Firestore and delete this device's copy of the data. The instance can't be used afterwards, so the
 *  caller reloads the page. A failure (e.g. another tab still holds the database) is logged: the rules still protect it. */
export async function clearLocalCopy() {
	try {
		await terminate(db);
		await clearIndexedDbPersistence(db);
	} catch (e) {
		console.error(e);
	}
}
