// Filters sheet behavior, shared by every theme's FilterBar. Filters live in the URL (?genre=&sort=&year=), so results
// are shareable and Back works; the sheet edits a draft that "Show results" applies.
import { goto } from '$app/navigation';
import { page } from '$app/state';

export type Filters = { q: string; genres: number[]; sort: string; year: string };

export class FilterSheet {
	open = $state(false);
	// draft values inside the sheet; applied on "Show results"
	pick = $state<number[]>([]);
	sort = $state('popular');
	year = $state('');
	readonly thisYear = new Date().getFullYear();

	constructor(private filters: () => Filters) {}

	/** filters on right now (genres + a non-default sort + a year) */
	get count() {
		const f = this.filters();
		return f.genres.length + (f.sort !== 'popular' ? 1 : 0) + (f.year ? 1 : 0);
	}

	apply(next: Partial<Filters>) {
		const f = { ...this.filters(), ...next };
		const p = new URLSearchParams();
		for (const g of f.genres) p.append('genre', String(g));
		if (f.sort !== 'popular') p.set('sort', f.sort);
		if (f.year) p.set('year', f.year);
		const qs = p.toString();
		goto(`${page.url.pathname}${qs ? `?${qs}` : ''}`, { reset: false });
	}

	show = () => {
		const f = this.filters();
		this.pick = [...f.genres];
		this.sort = f.sort;
		this.year = f.year;
		this.open = true;
	};
	toggle = (id: number) => (this.pick = this.pick.includes(id) ? this.pick.filter((g) => g !== id) : [...this.pick, id]);
	reset = () => ((this.pick = []), (this.sort = 'popular'), (this.year = ''));
	submit = () => {
		this.open = false;
		this.apply({ genres: this.pick, sort: this.sort, year: /^\d{4}$/.test(String(this.year)) ? String(this.year) : '' });
	};
}
