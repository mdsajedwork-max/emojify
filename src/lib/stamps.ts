// Firestore timestamps as numbers, for sorting list items. Pure (no imports), so taste.ts stays runnable under node.

/** A Firestore timestamp in milliseconds (0 when missing). */
export const ms = (v: unknown) => (v as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;

/** When a list item last changed: its update time, else when it was added. */
export const changed = (s: object) => {
	const d = s as { updatedAt?: unknown; addedAt?: unknown };
	return ms(d.updatedAt ?? d.addedAt);
};

/** Today on this device, as YYYY-MM-DD (local calendar day). */
export const today = () => {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
