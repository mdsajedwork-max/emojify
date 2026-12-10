// Signed preview titles (guide-create-from-preview): the preview signs every title it returns, and saving accepts only
// titles that carry a valid, unexpired signature, so a save never has to look anything up on TMDB again.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const PREVIEW_TTL = 60 * 60_000; // 1 hour

/** JSON with sorted keys, so the same title always signs the same way. */
export function stable(v: unknown): string {
	if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
	if (v && typeof v === 'object')
		return `{${Object.keys(v)
			.filter((k) => (v as Record<string, unknown>)[k] !== undefined)
			.sort()
			.map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
			.join(',')}}`;
	return JSON.stringify(v);
}

const mac = (secret: string, item: unknown, exp: number) => createHmac('sha256', secret).update(`${exp}|${stable(item)}`).digest('base64url');

/** The signing key, derived from another server secret (the service account), so no extra setting is needed. */
export const secretFrom = (serviceAccount: string) => createHash('sha256').update(`guide-preview|${serviceAccount}`).digest('hex');

/** Each title with its own expiry and signature (each its own, so titles from several previews can be saved together). */
export function sign<T extends object>(secret: string, items: T[], now = Date.now()): (T & { exp: number; sig: string })[] {
	const exp = now + PREVIEW_TTL;
	return items.map((t) => ({ ...t, exp, sig: mac(secret, t, exp) }));
}

/** The titles without their expiry and signature, or null if any is missing, altered or expired. */
export function verify<T extends object>(secret: string, raw: unknown, now = Date.now()): T[] | null {
	if (!Array.isArray(raw)) return null;
	const out: T[] = [];
	for (const r of raw) {
		if (!r || typeof r !== 'object') return null;
		const { sig, exp, ...item } = r as { sig?: unknown; exp?: unknown };
		if (typeof sig !== 'string' || typeof exp !== 'number' || exp < now || exp > now + PREVIEW_TTL) return null;
		const want = Buffer.from(mac(secret, item, exp));
		const got = Buffer.from(sig);
		if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
		out.push(item as T);
	}
	return out;
}
