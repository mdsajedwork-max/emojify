import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	TMDB_READ_TOKEN: { description: 'TMDB API read access token (server only)' },
	// Firebase service account JSON (Firestore access only), server only. Optional at build time: the franchise
	// endpoints report "not configured" if it is missing.
	FIREBASE_SERVICE_ACCOUNT: {
		description: 'Firebase service account JSON for server-side Firestore writes (server only)',
		schema: (value) => value ?? ''
	}
});
