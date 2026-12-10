// Public profiles, email lookup and follows.
//   profiles/{uid}            public: name, photo, saved count, and the privacy choices below. Readable by any signed-in user.
//                             photoCustom: the photo is a link the user chose (sign-in keeps it instead of the Google photo)
//                             reviewsPublic (default true): others can read users/{uid}/reviews
//                             discoverable (default true): listed in Community and findable by email
//   emails/{lowercased email} { uid }. Readable only by exact id (no listing), so emails can't be enumerated.
//                             Only exists while the person is discoverable.
//   users/{uid}/following/{other}   written by uid
//   users/{uid}/followers/{other}   written by the follower (other)
// Friends = people who follow you AND whom you follow.
import {
	collection,
	doc,
	documentId,
	getDoc,
	getDocs,
	limit,
	onSnapshot,
	orderBy,
	query,
	serverTimestamp,
	setDoc,
	Timestamp,
	where,
	writeBatch,
	type Unsubscribe
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { session } from './firebase.svelte';
import { db } from './db';
import { memo, forget, MIN } from './memo';
import { readVisible, toFolder, toSaved, type Folder, type Review, type Saved, type Sections } from './watchlist.svelte';

import { mine, toProfile, type Profile } from './me.svelte';
import './link.svelte'; // linked accounts: invites, live
export { mine, type Profile };

export const social = $state<{ following: string[]; followers: string[]; ready: boolean }>({
	following: [],
	followers: [],
	ready: false
});
export const friendIds = () => social.following.filter((u) => social.followers.includes(u));

// On sign-in: publish my public profile + email lookup, and follow my follow lists live.
let stops: Unsubscribe[] = [];
let current: string | null = null;
const cleanup = $effect.root(() => {
	$effect(() => {
		const u = session.user;
		if ((u?.uid ?? null) === current) return;
		stops.forEach((s) => s());
		stops = [];
		current = u?.uid ?? null;
		social.following = [];
		social.followers = [];
		social.ready = false;
		mine.profile = null;
		if (!u) return;

		saveSignIn(u);

		let got = 0;
		const done = () => ++got >= 2 && (social.ready = true);
		const ids = (name: 'following' | 'followers') =>
			onSnapshot(
				collection(db, 'users', u.uid, name),
				(s) => {
					social[name] = s.docs.map((d) => d.id);
					done();
				},
				(e) => (console.error(e), done())
			);
		stops = [
			ids('following'),
			ids('followers'),
			onSnapshot(
				doc(db, 'profiles', u.uid),
				(d) => (mine.profile = toProfile(u.uid, d.data())),
				// unreadable: still set it, so My List (which waits for my profile) loads my own list
				(e) => (console.error(e), (mine.profile ??= toProfile(u.uid, undefined)))
			)
		];
	});
});
// dev: a hot-swapped module must stop its listeners, or every edit stacks another set
import.meta.hot?.dispose(() => {
	cleanup();
	stops.forEach((s) => s());
});

// Sign-in records, written in one batch for every sign-in method (popup or redirect):
//   users/{uid} (private), profiles/{uid} (public), emails/{email} (lookup).
// Only once per actual sign-in: lastSignInTime changes on sign-in, not on reload. createdAt comes from Firebase Auth.
// One read of the profile first, so a chosen photo and "not discoverable" are kept.
async function saveSignIn(u: User) {
	const stamp = u.metadata.lastSignInTime ?? '';
	const seenKey = `emojify:signed-in:${u.uid}`;
	let seen: string | null = null;
	try {
		seen = localStorage.getItem(seenKey);
	} catch {
		// storage blocked: write anyway (just an extra write)
	}
	if (stamp && seen === stamp) return;

	let current: Profile;
	try {
		current = toProfile(u.uid, (await getDoc(doc(db, 'profiles', u.uid))).data());
	} catch (e) {
		return console.error('reading my profile failed', e); // next app open retries
	}
	const created = u.metadata.creationTime ? Timestamp.fromDate(new Date(u.metadata.creationTime)) : null;
	const batch = writeBatch(db);
	batch.set(
		doc(db, 'users', u.uid),
		{
			uid: u.uid,
			displayName: u.displayName,
			email: u.email,
			photoURL: u.photoURL,
			lastLoginAt: serverTimestamp(),
			...(created && { createdAt: created })
		},
		{ merge: true }
	);
	batch.set(
		doc(db, 'profiles', u.uid),
		{ name: u.displayName ?? 'Someone', ...(!current.photoCustom && { photo: u.photoURL ?? null }), updatedAt: serverTimestamp() },
		{ merge: true }
	);
	if (u.email && current.discoverable) batch.set(doc(db, 'emails', u.email.toLowerCase()), { uid: u.uid });
	batch
		.commit()
		.then(() => {
			try {
				localStorage.setItem(seenKey, stamp);
			} catch {
				// ignore
			}
		})
		.catch((e) => console.error('saving sign-in records failed', e));
}

const me = () => {
	const uid = session.user?.uid;
	if (!uid) throw new Error('Not signed in');
	return uid;
};

// Other people's data is cached a couple of minutes per tab (memo), so moving between their pages doesn't read it all
// again; my own writes below clear it so I see my changes at once.
export function getProfile(uid: string): Promise<Profile | null> {
	return memo(`so:profile:${uid}`, 2 * MIN, async () => {
		const s = await getDoc(doc(db, 'profiles', uid));
		return s.exists() ? toProfile(uid, s.data()) : null;
	});
}

/** Profiles for these uids, in the same order (missing ones left out). One query per 30 ids (Firestore's `in` limit). */
export async function getProfiles(uids: string[]): Promise<Profile[]> {
	const chunks: string[][] = [];
	for (let i = 0; i < uids.length; i += 30) chunks.push(uids.slice(i, i + 30));
	const snaps = await Promise.all(chunks.map((c) => getDocs(query(collection(db, 'profiles'), where(documentId(), 'in', c)))));
	const byId = new Map(snaps.flatMap((s) => s.docs.map((d) => [d.id, toProfile(d.id, d.data())] as const)));
	return uids.flatMap((u) => byId.get(u) ?? []);
}

/** Exact-email lookup. Returns the person's uid or null. */
export async function findByEmail(email: string): Promise<string | null> {
	const s = await getDoc(doc(db, 'emails', email.trim().toLowerCase()));
	return s.exists() ? (s.data().uid as string) : null;
}

/** People with public lists, most recently active first. ponytail: first 20; page it when the community grows. */
export function community(): Promise<Profile[]> {
	return memo('so:community', 2 * MIN, communityNow);
}
async function communityNow(): Promise<Profile[]> {
	const s = await getDocs(query(collection(db, 'profiles'), orderBy('updatedAt', 'desc'), limit(20)));
	// ponytail: hidden people are filtered here, so a page can show fewer than 20; query on `discoverable` once every
	// profile has the field
	return s.docs.map((d) => toProfile(d.id, d.data())).filter((p) => p.discoverable);
}

/** Someone's folders they made public (a linked account shows its shared list's). Oldest first. */
export function foldersOf(person: string): Promise<Folder[]> {
	return memo(`so:folders:${person}`, 2 * MIN, () => foldersNow(person));
}
async function foldersNow(person: string): Promise<Folder[]> {
	const uid = (await getProfile(person))?.listOwner ?? person;
	const s = await getDocs(query(collection(db, 'users', uid, 'folders'), where('public', '==', true)));
	return s.docs
		.sort((a, b) => (a.get('createdAt')?.toMillis() ?? 0) - (b.get('createdAt')?.toMillis() ?? 0))
		.map((d) => toFolder(d.id, d.data()));
}

/** Someone's list without the statuses they hid, and how they named their statuses. */
export function listOf(person: string): Promise<{ items: Saved[]; custom: Sections }> {
	return memo(`so:list:${person}`, MIN, () => listNow(person));
}
async function listNow(person: string): Promise<{ items: Saved[]; custom: Sections }> {
	// a linked account shows the list it shares
	const uid = (await getProfile(person))?.listOwner ?? person;
	const [s, r] = await Promise.all([
		readVisible(uid),
		// private reviews are refused by the rules: show the list without them
		getDocs(collection(db, 'users', uid, 'reviews')).catch(() => null)
	]);
	const reviews = new Map(r?.docs.map((d) => [d.id, d.data() as Review]));
	const items = s.docs.map((d) => {
		const item = toSaved(d.data());
		const rv = reviews.get(d.id);
		return { ...item, review: rv ? { rating: rv.rating, ...(rv.note ? { note: rv.note } : {}) } : item.review };
	});
	return { items, custom: s.custom };
}

// ---------- my account settings ----------

/** Show my reviews to others, and/or let people find me (Community + email lookup). */
export async function saveSettings(next: Partial<Pick<Profile, 'reviewsPublic' | 'discoverable'>>) {
	forget('so:');
	const uid = me();
	const b = writeBatch(db);
	b.set(doc(db, 'profiles', uid), { ...next }, { merge: true });
	const email = session.user?.email?.toLowerCase();
	if (email && next.discoverable !== undefined) {
		const lookup = doc(db, 'emails', email);
		if (next.discoverable) b.set(lookup, { uid });
		else b.delete(lookup);
	}
	await b.commit();
}

export const PHOTO_MAX = 500;

/** Use a title's backdrop as my profile cover (seen by everyone who visits my profile), or null to remove it. */
export async function setCover(t: { type: 'movie' | 'tv'; id: number; name: string; backdrop: string | null } | null) {
	forget('so:');
	if (t && !t.backdrop?.startsWith('https://image.tmdb.org/')) throw new Error('This title has no cover image.');
	const cover = t && { type: t.type, id: t.id, name: t.name.slice(0, 200), backdrop: t.backdrop! };
	await setDoc(doc(db, 'profiles', me()), { cover, updatedAt: serverTimestamp() }, { merge: true });
}

/** Use a link (https image, GIF or video) as my photo, or null to go back to the Google photo. Throws a readable message. */
export async function setPhoto(url: string | null) {
	forget('so:');
	const uid = me();
	if (url === null) {
		await setDoc(doc(db, 'profiles', uid), { photo: session.user?.photoURL ?? null, photoCustom: false }, { merge: true });
		return;
	}
	const link = url.trim();
	let ok = false;
	try {
		ok = new URL(link).protocol === 'https:';
	} catch {
		// not a URL
	}
	if (!ok || link.length > PHOTO_MAX) throw new Error('Paste a full https:// link to an image, GIF or video.');
	await setDoc(doc(db, 'profiles', uid), { photo: link, photoCustom: true, updatedAt: serverTimestamp() }, { merge: true });
}

export async function follow(uid: string) {
	forget('so:');
	const my = me();
	if (uid === my) return;
	const b = writeBatch(db);
	b.set(doc(db, 'users', my, 'following', uid), { at: serverTimestamp() });
	b.set(doc(db, 'users', uid, 'followers', my), { at: serverTimestamp() });
	await b.commit();
}

export async function unfollow(uid: string) {
	forget('so:');
	const my = me();
	const b = writeBatch(db);
	b.delete(doc(db, 'users', my, 'following', uid));
	b.delete(doc(db, 'users', uid, 'followers', my));
	await b.commit();
}
