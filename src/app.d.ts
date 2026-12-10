// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** search overlay open, with its query (shallow history entry, so Back closes it) */
			search?: string;
			/** the search overlay's filters (types, year range, genre names) */
			sf?: { types: ('movies' | 'tv' | 'anime')[]; from: string; to: string; genres: string[] };
		}
		// interface Platform {}
	}
}

export {};
