// Search behavior, shared by every theme's Search: a field that opens a full search page (phone) / big modal (laptop)
// with live results. Open state + query live in a shallow history entry (page.state.search): phone Back closes it, and
// coming back from a title reopens the same search. Filters (kinds, year range, genres) sit in the same entry.
// Call `new SearchState(...)` during component init (it sets up effects).
import { flushSync, tick } from 'svelte';
import { page } from '$app/state';
import { goto, pushState, replaceState } from '$app/navigation';
import { calm } from '#lib/ds/motion.svelte.js';
import type { Title } from '#lib/server/tmdb.js';

export type Kind = 'all' | 'movies' | 'tv' | 'anime';
export type SF = NonNullable<App.PageState['sf']>;
export const KINDS = [
	{ id: 'movies', label: 'Movies', icon: 'movies' },
	{ id: 'tv', label: 'TV', icon: 'tv' },
	{ id: 'anime', label: 'Anime', icon: 'anime' }
] as const;
export const flip = <T>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const thisYear = new Date().getFullYear();
export const asYear = (v: string) => (/^\d{4}$/.test(v) && +v >= 1900 && +v <= thisYear + 5 ? v : '');

/** Run a DOM change as a morph between the field and the panel (View Transition; skipped when calm). */
function morph(update: () => void | Promise<void>) {
	if (!document.startViewTransition || calm()) return void update();
	document.startViewTransition(async () => {
		await update();
		flushSync();
	});
}

export class SearchState {
	/** the field on the page (the trigger) and the panel's field */
	field = $state<HTMLInputElement>();
	box = $state<HTMLInputElement>();
	items = $state<Title[]>([]);
	loading = $state(false);
	failed = $state(false);
	/** Search tapped with no name: show what matches the filters (and follow filter changes) until closed */
	browsing = $state(false);
	filtersOpen = $state(false);
	genreNames = $state<string[]>([]);
	private quiet = false; // set while focus returns to the field, so that doesn't reopen it

	constructor(private kind: () => Kind) {
		// genre names load the first time the filters open
		$effect(() => {
			if (!this.filtersOpen || this.genreNames.length) return;
			fetch('/api/search?genres')
				.then((r) => (r.ok ? r.json() : Promise.reject(new Error(`genres ${r.status}`))))
				.then((g: string[]) => (this.genreNames = g))
				.catch(console.error);
		});

		// On open: focus the panel's field and keep the page behind still. On close: focus goes back to the field
		// (laptops; on phones that would raise the keyboard again).
		$effect(() => {
			if (!this.open) return;
			this.box?.focus();
			const html = document.documentElement;
			html.style.overflow = 'hidden';
			return () => {
				html.style.overflow = '';
				this.browsing = false;
				if (!this.field || !matchMedia('(pointer: fine)').matches) return;
				this.quiet = true;
				this.field.focus({ preventScroll: true });
				this.quiet = false;
			};
		});

		// Live results, 500 ms after typing stops. A newer query cancels the older request.
		$effect(() => {
			const term = this.q.trim();
			const sf = this.sf;
			if (!this.open || (!term && !this.browsing)) {
				this.items = [];
				this.loading = this.failed = false;
				return;
			}
			const params = new URLSearchParams(term ? { q: term } : { browse: '1' });
			sf.types.forEach((t) => params.append('type', t));
			sf.genres.forEach((g) => params.append('genre', g));
			if (sf.from) params.set('from', sf.from);
			if (sf.to) params.set('to', sf.to);
			this.loading = true;
			const ctl = new AbortController();
			const t = setTimeout(() => {
				fetch(`/api/search?${params}`, { signal: ctl.signal })
					.then((r) => (r.ok ? r.json() : Promise.reject(new Error(`search ${r.status}`))))
					.then((found: Title[]) => {
						this.items = found;
						this.failed = this.loading = false;
					})
					.catch((e) => {
						if (ctl.signal.aborted) return;
						console.error(e);
						this.failed = true;
						this.loading = false;
					});
			}, 500);
			return () => {
				clearTimeout(t);
				ctl.abort();
			};
		});
	}

	get open() {
		return page.state.search !== undefined;
	}
	get q() {
		return page.state.search ?? '';
	}
	/** On a Movies / TV / Anime page that kind starts selected; on Home nothing is = everything. */
	start = (): SF => {
		const k = this.kind();
		return { types: k === 'all' ? [] : [k], from: '', to: '', genres: [] };
	};
	get sf(): SF {
		return page.state.sf ?? this.start();
	}
	setSf = (next: Partial<SF>) => replaceState('', { ...page.state, sf: { ...this.sf, ...next } });
	/** filters changed from the page's defaults */
	get count() {
		const sf = this.sf;
		return sf.genres.length + (sf.from || sf.to ? 1 : 0) + (String([...sf.types].sort()) !== String(this.start().types) ? 1 : 0);
	}

	submit = () => {
		if (!this.q.trim()) this.browsing = true;
		this.filtersOpen = false;
		this.box?.blur();
	};
	/** AI search: the AI picks page with these filters (and any typed words as the mood) */
	aiSearch = () => {
		const sf = this.sf;
		const p = new URLSearchParams();
		sf.types.forEach((t) => p.append('type', t === 'movies' ? 'movie' : t));
		sf.genres.forEach((g) => p.append('genre', g));
		if (sf.from) p.set('from', sf.from);
		if (sf.to) p.set('to', sf.to);
		if (this.q.trim()) p.set('mood', this.q.trim());
		goto(`/ai?${p}`);
	};

	// Real <input> as the trigger: tapping it raises the phone keyboard, which then stays up as focus moves to the panel.
	show = (start = '') => {
		if (!this.open && !this.quiet) morph(() => pushState('', { search: start }));
	};
	/** focus already back on the field (after closing): typing into it opens the search with those letters */
	typed = (e: Event & { currentTarget: HTMLInputElement }) => {
		const v = e.currentTarget.value;
		e.currentTarget.value = '';
		this.show(v);
	};
	hide = () => {
		morph(
			() =>
				new Promise<void>((done) => {
					addEventListener('popstate', () => tick().then(done), { once: true });
					history.back(); // pops our shallow entry
				})
		);
	};
	type = (value: string) => replaceState('', { ...page.state, search: value });
}
