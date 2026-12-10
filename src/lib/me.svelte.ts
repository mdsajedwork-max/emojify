// My public profile as plain state, with no Firestore import, so the top bar (root layout) can show my photo
// without loading Firestore on the sign-in page. social.svelte.ts keeps it up to date.

export type Profile = {
	uid: string;
	name: string;
	photo: string | null;
	count: number;
	photoCustom: boolean;
	reviewsPublic: boolean;
	discoverable: boolean;
	/** Set on a linked account: whose list it shares (see link.svelte.ts). */
	listOwner: string | null;
	/** A title's backdrop the person picked as their profile cover (their theme), or null. */
	cover: Cover | null;
};
export type Cover = { type: 'movie' | 'tv'; id: number; name: string; backdrop: string };
const toCover = (c: unknown): Cover | null => {
	const v = c as Partial<Cover> | null | undefined;
	return v && typeof v.backdrop === 'string' && typeof v.name === 'string' && (v.type === 'movie' || v.type === 'tv') && typeof v.id === 'number'
		? { type: v.type, id: v.id, name: v.name, backdrop: v.backdrop }
		: null;
};

export const toProfile = (uid: string, d: Record<string, unknown> | undefined): Profile => ({
	uid,
	name: (d?.name as string) || 'Someone',
	photo: (d?.photo as string) ?? null,
	count: (d?.count as number) ?? 0,
	photoCustom: d?.photoCustom === true,
	reviewsPublic: d?.reviewsPublic !== false,
	discoverable: d?.discoverable !== false,
	listOwner: (d?.listOwner as string) ?? null,
	cover: toCover(d?.cover)
});

/** My own public profile, live (photo and privacy choices for the account sheet and top bar). */
export const mine = $state<{ profile: Profile | null; invite: boolean }>({ profile: null, invite: false });

/** The account sheet (top bar), openable from anywhere; focus: a section to scroll to when it opens. */
export const sheet = $state<{ open: boolean; focus: '' | 'ai' }>({ open: false, focus: '' });
