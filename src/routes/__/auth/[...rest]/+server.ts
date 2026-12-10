// Serves Firebase's sign-in helper pages (/__/auth/handler, /__/auth/iframe, …) from this site's own domain.
// Phone browsers block the storage a sign-in redirect needs when it goes through another domain
// (emojify-d669a.firebaseapp.com), so the app uses its own host as authDomain and this route passes through.
// See https://firebase.google.com/docs/auth/web/redirect-best-practices (option 3).
const UPSTREAM = `https://${import.meta.env.VITE_FIREBASE_AUTH_DOMAIN}`;

export async function GET({ params, url }) {
	const r = await fetch(`${UPSTREAM}/__/auth/${params.rest}${url.search}`);
	const headers = new Headers();
	for (const h of ['content-type', 'cache-control', 'content-security-policy']) {
		const v = r.headers.get(h);
		if (v) headers.set(h, v);
	}
	return new Response(r.body, { status: r.status, headers });
}
