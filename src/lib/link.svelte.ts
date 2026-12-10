// Linked accounts: two of one person's accounts share one My List.
//   invites/{fromUid}_{toEmail}       { from, fromName, fromEmail, to, at }: "share my list with this account".
//                                     Any number can be pending, both ways; once an account is linked the rest go away.
//   users/{owner}/members/{member}    { email, name, ownerEmail, ownerName, at }: the linked account (permanent)
//   profiles/{member}.listOwner       the member reads and writes users/{owner}/… (watchlist.svelte.ts follows it)
// On accept, the member's list merges into the owner's (newest change wins, see merge.ts). The member's own data is
// left as it was.
import {
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	onSnapshot,
	query,
	serverTimestamp,
	setDoc,
	where,
	writeBatch,
	type Unsubscribe
} from 'firebase/firestore';
import { session } from './firebase.svelte';
import { db } from './db';
import { mine } from './me.svelte';
import { plan, type Doc, type Side } from './merge';
import { FOLDER_MAX, readVisible } from './watchlist.svelte';

export type Invite = { id: string; from: string; fromName: string; fromEmail: string; to: string };
/** uid: the member's account (set on the owner's side, from the doc id). */
export type Member = { email: string; name: string; ownerEmail: string; ownerName: string; uid?: string };

export const link = $state<{ incoming: Invite[]; sent: Invite[]; members: Member[]; asMember: Member | null }>({
	incoming: [],
	sent: [],
	members: [],
	asMember: null
});
const inviteId = (from: string, to: string) => `${from}_${to}`;
const toInvites = (docs: { id: string; data(): unknown }[]) => docs.map((d) => ({ ...(d.data() as Omit<Invite, 'id'>), id: d.id }));
/** The other account's email once linked, else null. */
export const linkedWith = () => link.members[0]?.email ?? link.asMember?.ownerEmail ?? (mine.profile?.listOwner ? '…' : null);

const me = () => {
	const u = session.user;
	if (!u?.email) throw new Error('Not signed in');
	return { uid: u.uid, email: u.email.toLowerCase(), name: u.displayName ?? 'Someone' };
};

let stops: Unsubscribe[] = [];
let current: string | null = null;
// which of my sent invites / members have arrived at least once (heal() needs both)
let loaded = { sent: false, members: false };
let healed = false;
const finishing = new Set<string>();
const cleanup = $effect.root(() => {
	$effect(() => {
		const u = session.user;
		if ((u?.uid ?? null) === current) return;
		stops.forEach((s) => s());
		current = u?.uid ?? null;
		Object.assign(link, { incoming: [], sent: [], members: [], asMember: null });
		mine.invite = false;
		loaded = { sent: false, members: false };
		healed = false;
		finishing.clear();
		if (!u?.email) {
			stops = [];
			return;
		}
		stops = [
			onSnapshot(
				query(collection(db, 'invites'), where('to', '==', u.email.toLowerCase())),
				(s) => {
					link.incoming = toInvites(s.docs);
					mine.invite = link.incoming.length > 0;
					tidy();
					finishJoin();
				},
				(e) => console.error(e)
			),
			onSnapshot(
				query(collection(db, 'invites'), where('from', '==', u.uid)),
				(s) => {
					link.sent = toInvites(s.docs);
					loaded.sent = true;
					tidy();
				},
				(e) => console.error(e)
			),
			onSnapshot(
				collection(db, 'users', u.uid, 'members'),
				(s) => {
					link.members = s.docs.map((d) => ({ ...(d.data() as Member), uid: d.id }));
					loaded.members = true;
					tidy();
				},
				(e) => console.error(e)
			)
		];
	});
	// as a linked account: who I share with
	$effect(() => {
		const uid = session.user?.uid;
		const owner = mine.profile?.listOwner;
		if (!uid || !owner) return void (link.asMember = null);
		getDoc(doc(db, 'users', owner, 'members', uid))
			.then((d) => (link.asMember = (d.data() as Member) ?? null))
			.catch((e) => console.error(e));
	});
});
// dev: a hot-swapped module must stop its listeners, or every edit stacks another set
import.meta.hot?.dispose(() => {
	cleanup();
	stops.forEach((s) => s());
});

/** Linked (one link only): my other pending invites, both ways, are no longer needed. */
function tidy() {
	if (!linkedWith()) return;
	mine.invite = false;
	heal();
	// keep my invite to the account that joined me: it deletes it itself once it has finished joining.
	// (Deleting it mid-join used to make the join's last step fail, leaving that account unlinked.)
	const joined = new Set(link.members.map((m) => m.email));
	const left = [...link.sent.filter((i) => !joined.has(i.to)), ...link.incoming];
	// one by one: an invite already gone (the other account tidies too) must not stop the rest
	left.forEach((i) => deleteDoc(doc(db, 'invites', i.id)).catch(() => {}));
}

/** Owner: an account that joined but never finished (its profile doesn't point at my list) gets its invite back,
 *  so on its next open it finishes joining (finishJoin). Repairs links broken by the old mid-join tidy. */
async function heal() {
	if (healed || !loaded.sent || !loaded.members || !link.members.length) return;
	healed = true;
	try {
		const my = me();
		for (const m of link.members) {
			if (!m.uid || link.sent.some((i) => i.to === m.email)) continue;
			if ((await getDoc(doc(db, 'profiles', m.uid))).get('listOwner') === my.uid) continue;
			await setDoc(doc(db, 'invites', inviteId(my.uid, m.email)), { from: my.uid, fromName: my.name, fromEmail: my.email, to: m.email, at: serverTimestamp() });
		}
	} catch (e) {
		console.error('repairing the link failed', e);
	}
}

/** Joiner: an invite from a list I already joined means my join didn't finish; finish it (accepting is safe to repeat). */
async function finishJoin() {
	if (linkedWith()) return;
	for (const i of link.incoming) {
		if (finishing.has(i.id)) continue;
		finishing.add(i.id); // once per open, so a failing finish doesn't loop
		try {
			if (!(await getDoc(doc(db, 'users', i.from, 'members', me().uid))).exists()) continue;
			await acceptInvite(i);
		} catch (e) {
			console.error('finishing the link failed', e);
		}
		return;
	}
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The cleaned email, or throws why it can't be invited (checked before the warning popup too). */
export function checkInvite(email: string) {
	const to = email.trim().toLowerCase();
	if (!EMAIL.test(to)) throw new Error('Enter a full email address.');
	if (to === me().email) throw new Error("That's this account. Enter your other account's email.");
	if (linkedWith()) throw new Error('This account is already linked.');
	if (link.sent.some((i) => i.to === to)) throw new Error('You already invited that account.');
	if (link.incoming.some((i) => i.fromEmail === to)) throw new Error('That account already invited you. Accept its invite below.');
	return to;
}

/** Ask my other account (by its sign-in email) to share my list. Throws a readable message. */
export async function sendInvite(email: string) {
	const my = me();
	const to = checkInvite(email);
	try {
		await setDoc(doc(db, 'invites', inviteId(my.uid, to)), { from: my.uid, fromName: my.name, fromEmail: my.email, to, at: serverTimestamp() });
	} catch (e) {
		// the database rules refused it: almost always rules older than this app (publish firestore.rules)
		if ((e as { code?: string }).code === 'permission-denied') throw new Error('The database refused the invite (its rules are out of date).');
		throw e;
	}
}

/** Cancel one I sent, or decline one I got. */
export const dropInvite = (i: Invite) => deleteDoc(doc(db, 'invites', i.id));

const key = (d: Doc) => `${d.type}-${d.id}`;
const keys = (docs: Doc[]) => new Set(docs.map(key));

async function read(uid: string): Promise<Side> {
	const [l, r, f, e] = await Promise.all(['list', 'reviews', 'folders', 'episodes'].map((c) => getDocs(collection(db, 'users', uid, c))));
	return {
		episodes: new Map(e.docs.map((d) => [d.id, d.data()])),
		list: new Map(l.docs.map((d) => [d.id, d.data()])),
		reviews: new Map(r.docs.map((d) => [d.id, d.data()])),
		folders: f.docs.map((d) => ({
			id: d.id,
			name: d.get('name') as string,
			...(d.get('emoji') ? { emoji: d.get('emoji') as string } : {}),
			public: d.get('public') === true
		}))
	};
}

/** Title counts for the accept warning. The owner's list is readable by any signed-in user. */
export async function preview(inv: Invite) {
	const [mineList, theirs] = await Promise.all(
		// theirs: only the statuses they show others (we're not linked yet)
		[getDocs(collection(db, 'users', me().uid, 'list')), readVisible(inv.from)].map((p) => p.then((s) => keys(s.docs.map((d) => d.data()))))
	);
	return { mine: mineList.size, theirs: theirs.size, both: [...mineList].filter((k) => theirs.has(k)).length };
}

/** Join the inviter's list: merge mine into it (newest wins), then switch to it. Safe to retry. */
export async function acceptInvite(inv: Invite) {
	const my = me();
	if (linkedWith()) throw new Error('This account is already linked.');
	finishing.add(inv.id); // finishJoin must not start a second accept alongside this one
	if (link.members.length) throw new Error('Another account already shares your list.');
	if ((await getDoc(doc(db, 'profiles', inv.from))).get('listOwner')) throw new Error('That account is already linked to another one.');

	const member = doc(db, 'users', inv.from, 'members', my.uid);
	if (!(await getDoc(member)).exists())
		await setDoc(member, { email: my.email, name: my.name, ownerEmail: inv.fromEmail, ownerName: inv.fromName, at: serverTimestamp() });

	const [owner, joiner] = await Promise.all([read(inv.from), read(my.uid)]);
	const folders = collection(db, 'users', inv.from, 'folders');
	const p = plan(owner, joiner, () => doc(folders).id, FOLDER_MAX);

	// ponytail: batches of 450 writes (Firestore allows 500); a failure part-way is fixed by accepting again
	const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [
		...p.newFolders.map((f) => (b: ReturnType<typeof writeBatch>) =>
			b.set(doc(folders, f.id), { name: f.name, ...(f.emoji ? { emoji: f.emoji } : {}), public: f.public === true, createdAt: serverTimestamp() })
		),
		...p.writes.map((w) => (b: ReturnType<typeof writeBatch>) => {
			b.set(doc(db, 'users', inv.from, 'list', w.key), w.doc);
			const review = doc(db, 'users', inv.from, 'reviews', w.key);
			if (w.review) b.set(review, w.review);
			else b.delete(review);
			const episodes = doc(db, 'users', inv.from, 'episodes', w.key);
			if (w.episodes) b.set(episodes, w.episodes);
			else if (w.key.startsWith('tv-')) b.delete(episodes);
		})
	];
	for (let i = 0; i < ops.length; i += 150) {
		// each title is up to 3 writes
		const b = writeBatch(db);
		ops.slice(i, i + 150).forEach((op) => op(b));
		await b.commit();
	}

	// the link itself first, on its own: nothing else may make it fail
	await setDoc(doc(db, 'profiles', my.uid), { listOwner: inv.from }, { merge: true });
	// one link only: every other invite to or from me goes too. Best effort: some may already be gone.
	await Promise.allSettled([...link.incoming, ...link.sent].map((i) => deleteDoc(doc(db, 'invites', i.id))));
}
