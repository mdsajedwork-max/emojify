// A shared section or folder of someone's My List (/s/<owner uid>/<status or folder id>): read with admin rights so
// people without an account can see it, but only while the owner keeps it public (the same choice the rules check).
import { error } from '@sveltejs/kit';
import { adminDb, failed } from '#lib/server/admin.js';
import { STATUSES, toSaved, type Status } from '#lib/list.svelte.js';

export async function load({ params, setHeaders }) {
	const { uid, f } = params;
	const user = adminDb().collection('users').doc(uid);
	const status = STATUSES.find((s) => s.id === f);
	try {
		const [section, profile] = await Promise.all([
			(status ? user.collection('statuses') : user.collection('folders')).doc(f).get(),
			adminDb().collection('profiles').doc(uid).get()
		]);
		// statuses are public unless hidden; folders are private unless made public
		const open = status ? section.get('public') !== false : section.exists && section.get('public') === true;
		if (!open || !profile.exists) error(404, 'This list is private or no longer exists');
		const q = status
			? user.collection('list').where('status', '==', f as Status)
			: user.collection('list').where('folders', 'array-contains', f);
		const snap = await q.get();
		const items = snap.docs
			.map((d) => toSaved(d.data()))
			.sort((a, b) => ((b as { addedAt?: { toMillis(): number } }).addedAt?.toMillis() ?? 0) - ((a as { addedAt?: { toMillis(): number } }).addedAt?.toMillis() ?? 0))
			// plain titles only: no timestamps (not serializable) and nothing private
			.map(({ type, id, kind, name, year, rating, backdrop, poster }) => ({ type, id, kind, name, year, rating, backdrop, poster }));
		setHeaders({ 'cache-control': 'public, max-age=60' });
		return {
			title: status ? status.label : `${section.get('emoji') || '📁'} ${section.get('name')}`,
			owner: (profile.get('name') as string) || 'Someone',
			items
		};
	} catch (e) {
		if ((e as { status?: number })?.status === 404) throw e;
		failed(e, "Couldn't load this list");
	}
}
