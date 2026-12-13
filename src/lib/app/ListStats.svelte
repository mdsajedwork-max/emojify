<!-- My List analytics: titles watched per kind and time spent watching, filtered by kind, genre and time.
     Minutes come from TMDB (/api/stats: movie runtime, a series' usual episode length × episodes watched), kept on
     this device. A title's date is its last change in My List (updatedAt), the closest thing to "when I watched it". -->
<script lang="ts">
	import { collection, getDocs } from 'firebase/firestore';
	import { db } from '#lib/db.js';
	import { list, type Saved } from '#lib/list.svelte.js';
	import { mine } from '#lib/me.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import { Modal, Skeleton } from '#lib/ds/index.js';

	type Stats = { genres: string[]; mins: number; seasons?: Record<string, number> };
	type Cat = 'movie' | 'tv' | 'anime';
	const CATS: { id: Cat | ''; label: string; icon: string }[] = [
		{ id: '', label: 'All', icon: 'list' },
		{ id: 'movie', label: 'Movies', icon: 'movies' },
		{ id: 'tv', label: 'TV', icon: 'tv' },
		{ id: 'anime', label: 'Anime', icon: 'anime' }
	];
	const SPANS = [
		{ id: 'week', label: 'Week', days: 7 },
		{ id: 'month', label: 'Month', days: 30 },
		{ id: 'year', label: 'Year', days: 365 },
		{ id: 'all', label: 'All time', days: 0 }
	] as const;

	let cat = $state<Cat | ''>('');
	let span = $state<(typeof SPANS)[number]['id']>('all');
	let genre = $state('');
	let filtering = $state(false);
	const spanLabel = $derived(SPANS.find((s) => s.id === span)!.label);

	const catOf = (x: Saved): Cat => (x.kind === 'Anime' ? 'anime' : x.type);
	const keyOf = (x: Saved) => `${x.type}-${x.id}`;
	const dateOf = (x: Saved) => {
		const r = x as Saved & { updatedAt?: { toMillis(): number }; addedAt?: { toMillis(): number } };
		return r.updatedAt?.toMillis?.() ?? r.addedAt?.toMillis?.() ?? 0;
	};

	// TMDB facts, kept per device (runtimes don't change; a series' new seasons show up when its entry is refetched)
	const STORE = 'emojify:stats';
	let facts = $state<Record<string, Stats>>(load());
	let loading = $state(false);
	let failed = $state(false);
	function load(): Record<string, Stats> {
		try {
			return JSON.parse(localStorage.getItem(STORE) ?? '{}');
		} catch {
			return {};
		}
	}
	// counted titles: watched ones, and series with any episodes seen
	const counted = $derived(list.items.filter((x) => x.status === 'watched' || (x.type === 'tv' && (x.status === 'ongoing' || x.status === 'dropped'))));
	const asked = new Set<string>();
	$effect(() => {
		const missing = counted.map(keyOf).filter((k) => !facts[k] && !asked.has(k));
		if (!missing.length || loading) return;
		missing.forEach((k) => asked.add(k));
		loading = true;
		(async () => {
			const got: Record<string, Stats> = {};
			for (let i = 0; i < missing.length; i += 50) {
				const r = await fetch(`/api/stats?ids=${missing.slice(i, i + 50).join(',')}`).catch(() => null);
				if (!r?.ok) {
					failed = true;
					break;
				}
				Object.assign(got, await r.json());
			}
			facts = { ...facts, ...got };
			try {
				localStorage.setItem(STORE, JSON.stringify(facts));
			} catch {
				/* full storage: looked up again next visit */
			}
			loading = false;
		})();
	});

	// episodes ticked one by one (users/{owner}/episodes/{type-id}.s = { season: [episode numbers] }), read once
	let eps = $state<Record<string, Record<string, number[]>>>({});
	let epsReady = $state(false);
	$effect(() => {
		const owner = mine.profile?.listOwner ?? session.user?.uid;
		if (!owner) return;
		getDocs(collection(db, 'users', owner, 'episodes'))
			.then((s) => (eps = Object.fromEntries(s.docs.map((d) => [d.id, (d.get('s') as Record<string, number[]>) ?? {}]))))
			.catch((e) => console.error(e))
			.finally(() => (epsReady = true));
	});

	/** Episodes of a series seen: ticked seasons count whole, unless their episodes were ticked one by one. */
	function episodesOf(x: Saved): number {
		const per = facts[keyOf(x)]?.seasons ?? {};
		const one = eps[keyOf(x)] ?? {};
		let n = 0;
		for (const s of x.seasons ?? []) n += one[s] ? one[s].length : (per[s] ?? 0);
		for (const [s, list] of Object.entries(one)) if (!(x.seasons ?? []).includes(Number(s))) n += list.length;
		return n;
	}

	const since = $derived.by(() => {
		const d = SPANS.find((s) => s.id === span)!.days;
		return d ? Date.now() - d * 86_400_000 : 0;
	});
	const inScope = $derived(counted.filter((x) => (!cat || catOf(x) === cat) && dateOf(x) >= since));
	const genres = $derived.by(() => {
		const n = new Map<string, number>();
		for (const x of inScope) for (const g of facts[keyOf(x)]?.genres ?? x.genres ?? []) n.set(g, (n.get(g) ?? 0) + 1);
		return [...n].sort((a, b) => b[1] - a[1]).map(([g]) => g);
	});
	const shown = $derived(genre ? inScope.filter((x) => (facts[keyOf(x)]?.genres ?? x.genres ?? []).includes(genre)) : inScope);

	/** Minutes watched of one title (a series: episodes seen × its usual episode length). */
	function minsOf(x: Saved): number {
		const f = facts[keyOf(x)];
		if (x.type === 'movie') return x.status === 'watched' ? (f?.mins ?? 0) : 0;
		return episodesOf(x) * (f?.mins || (x.kind === 'Anime' ? 24 : 45)); // ponytail: guessed length when TMDB has none
	}
	const totals = $derived.by(() => {
		const t = { movie: { n: 0, mins: 0, eps: 0 }, tv: { n: 0, mins: 0, eps: 0 }, anime: { n: 0, mins: 0, eps: 0 } };
		for (const x of shown) {
			const c = t[catOf(x)];
			if (x.status === 'watched') c.n++;
			if (x.type === 'tv') c.eps += episodesOf(x);
			c.mins += minsOf(x);
		}
		return t;
	});
	// genres by time watched (a title counts toward each of its genres)
	const topGenres = $derived.by(() => {
		const n = new Map<string, number>();
		for (const x of shown) for (const g of facts[keyOf(x)]?.genres ?? x.genres ?? []) n.set(g, (n.get(g) ?? 0) + minsOf(x));
		return [...n].filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
	});
	const allMins = $derived(totals.movie.mins + totals.tv.mins + totals.anime.mins);

	function time(m: number) {
		if (!m) return '0h';
		const d = Math.floor(m / 1440);
		const h = Math.floor((m % 1440) / 60);
		const mm = m % 60;
		return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`;
	}
	const ready = $derived(list.ready && epsReady);
</script>

<div class="top">
	<div class="seg" role="tablist" aria-label="Kind">
		{#each CATS as c (c.id)}
			<button role="tab" aria-selected={cat === c.id} onclick={() => ((cat = c.id), (genre = ''))}>{c.label}</button>
		{/each}
	</div>
	<button class="filter" class:on={span !== 'all' || !!genre} aria-label="Filters: {spanLabel}{genre ? `, ${genre}` : ''}" onclick={() => (filtering = true)}>
		<img src="/fluent-emoji/filter.png" width="20" height="20" alt="" />
	</button>
</div>
{#if span !== 'all' || genre}
	<p class="active">Showing <b>{spanLabel}</b>{#if genre} · <b>{genre}</b>{/if} <button class="clear" onclick={() => ((span = 'all'), (genre = ''))}>Clear</button></p>
{/if}

<Modal bind:open={filtering} title="Filter">
	<p class="fh">Time</p>
	<div class="opts" role="group" aria-label="Time">
		{#each SPANS as s (s.id)}
			<button class="opt" aria-pressed={span === s.id} onclick={() => (span = s.id)}>{s.label}</button>
		{/each}
	</div>
	<p class="fh">Genre</p>
	<div class="opts" role="group" aria-label="Genre">
		<button class="opt" aria-pressed={!genre} onclick={() => (genre = '')}>All genres</button>
		{#each genres as g (g)}
			<button class="opt" aria-pressed={genre === g} onclick={() => (genre = genre === g ? '' : g)}>{g}</button>
		{/each}
	</div>
	<button class="done" onclick={() => (filtering = false)}>Done</button>
</Modal>

{#if !ready}
	<Skeleton height="260px" />
{:else}
	{@const kinds = CATS.slice(1).filter((c) => !cat || cat === c.id)}
	<!-- 1. the headline: total time, with each kind's share as one split bar -->
	<section class="hero">
		<p class="eyebrow">Time spent watching</p>
		<p class="big">{time(allMins)}</p>
		<p class="sub">{shown.filter((x) => x.status === 'watched').length} titles watched{loading ? ' · counting…' : ''}</p>
		{#if allMins && kinds.length > 1}
			<div class="split" role="img" aria-label="Share by kind">
				{#each kinds as c, i (c.id)}
					{@const m = totals[c.id as Cat].mins}
					{#if m}<span class="seg{i}" style:flex-grow={m} title="{c.label}: {time(m)}"></span>{/if}
				{/each}
			</div>
			<ul class="key">
				{#each kinds as c, i (c.id)}<li><i class="seg{i}"></i>{c.label} <b>{allMins ? Math.round((totals[c.id as Cat].mins / allMins) * 100) : 0}%</b></li>{/each}
			</ul>
		{/if}
	</section>

	<!-- 2. per kind: compact stat tiles side by side -->
	<div class="tiles">
		{#each kinds as c (c.id)}
			{@const t = totals[c.id as Cat]}
			<section class="tile">
				<img src="/fluent-emoji/{c.icon}.png" width="24" height="24" alt="" />
				<p class="num">{t.n}</p>
				<p class="lbl">{c.label === 'TV' ? 'TV shows' : c.label}</p>
				<p class="tm">{time(t.mins)}{c.id !== 'movie' ? ` · ${t.eps} eps` : ''}</p>
			</section>
		{/each}
	</div>

	<!-- 3. top genres: a ranked list -->
	{#if topGenres.length}
		{@const gtop = topGenres[0][1]}
		<section class="panel">
			<h2>Top genres</h2>
			<ol class="rank">
				{#each topGenres as [g, m], i (g)}
					<li title="{g}: {time(m)}">
						<span class="n">{i + 1}</span>
						<span class="g">{g}<span class="track"><span class="bar" style:width="{(m / gtop) * 100}%"></span></span></span>
						<span class="val">{time(m)}</span>
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	{#if failed}<p class="note">Some lengths couldn't load. They'll retry next time.</p>{/if}
	<p class="note">Dates are when you last changed a title in My List. Series count the episodes you've seen.</p>
{/if}

<style>
	/* neutral by default; the brand yellow marks only what's chosen or what stands out */
	.top {
		display: flex;
		gap: var(--ds-s2);
		align-items: center;
	}
	.seg {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 2px;
		padding: 3px;
		background: var(--ds-fill);
		border-radius: 12px;
	}
	.seg button {
		min-height: 36px;
		border: 0;
		border-radius: 10px;
		background: none;
		box-shadow: none;
		color: var(--sk-dim);
		font-weight: 500;
		font-size: 13px;
	}
	.seg [aria-selected='true'] {
		background: var(--sk-card);
		color: var(--sk-ink);
		font-weight: 600;
	}
	.filter {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 42px;
		height: 42px;
		padding: 0;
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--ds-fill);
	}
	.filter.on::after {
		content: '';
		position: absolute;
		top: 7px;
		right: 7px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--ds-sun);
		box-shadow: 0 0 0 2px var(--sk-card);
	}
	.active {
		margin: var(--ds-s2) 0 0;
		font-size: 13px;
		color: var(--sk-dim);
	}
	.active b {
		color: var(--sk-ink);
		font-weight: 600;
	}
	.clear {
		margin-left: 4px;
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		color: var(--sk-ink);
		font-size: 13px;
		text-decoration: underline;
	}
	.fh {
		margin: var(--ds-s3) 0 var(--ds-s2);
		font-size: 13px;
		font-weight: 600;
		color: var(--sk-dim);
	}
	.opts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
	}
	.opt {
		min-height: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-weight: 500;
		font-size: 14px;
	}
	.opt[aria-pressed='true'] {
		background: var(--sk-ink);
		color: var(--sk-card);
	}
	.done {
		width: 100%;
		min-height: 44px;
		margin-top: var(--ds-s5);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--ds-sun);
		color: #1a1a1a;
		font-weight: 600;
	}
	p {
		margin: 0;
	}
	.hero {
		margin: var(--ds-s4) 0 var(--ds-s3);
		padding: var(--ds-s4);
		border-radius: 16px;
		background: var(--sk-card);
	}
	.eyebrow,
	.dim,
	.lbl,
	.note {
		font-size: 13px;
		color: var(--sk-dim);
	}
	.big {
		margin: 2px 0;
		font-weight: 700;
		font-size: 40px;
		line-height: 46px;
		letter-spacing: -0.02em;
		color: var(--sk-ink);
	}
	.sub {
		font-size: 14px;
		color: var(--sk-dim);
	}
	/* split bar: three neutral-to-ink steps, not three loud hues */
	.split {
		display: flex;
		gap: 2px;
		height: 10px;
		margin-top: var(--ds-s4);
		border-radius: 4px;
		overflow: hidden;
	}
	.seg0 {
		background: var(--sk-ink);
	}
	.seg1 {
		background: color-mix(in srgb, var(--sk-ink) 55%, var(--sk-card));
	}
	.seg2 {
		background: color-mix(in srgb, var(--sk-ink) 25%, var(--sk-card));
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2) var(--ds-s4);
		margin: var(--ds-s2) 0 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
		color: var(--sk-dim);
	}
	.key li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.key i {
		width: 10px;
		height: 10px;
		border-radius: 3px;
	}
	.key b {
		color: var(--sk-ink);
		font-weight: 600;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
		gap: var(--ds-s2);
	}
	.tile {
		padding: var(--ds-s3);
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.num {
		margin-top: var(--ds-s2);
		font-weight: 700;
		font-size: 26px;
		line-height: 30px;
		color: var(--sk-ink);
	}
	.tm {
		margin-top: 6px;
		font-size: 13px;
		font-weight: 500;
		color: var(--sk-ink);
	}
	.panel {
		margin-top: var(--ds-s3);
		padding: var(--ds-s4);
		border-radius: 16px;
		background: var(--sk-card);
	}
	h2 {
		margin: 0 0 var(--ds-s3);
		font-weight: 600;
		font-size: 17px;
		line-height: 22px;
		color: var(--sk-ink);
	}
	.rank {
		display: grid;
		gap: var(--ds-s3);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.rank li {
		display: grid;
		grid-template-columns: 20px 1fr auto;
		align-items: center;
		gap: var(--ds-s2);
	}
	.n {
		font-size: 13px;
		font-weight: 600;
		color: var(--sk-dim);
		font-variant-numeric: tabular-nums;
	}
	.g {
		display: grid;
		gap: 4px;
		font-size: 14px;
		font-weight: 500;
		color: var(--sk-ink);
	}
	.track {
		height: 6px;
		border-radius: 3px;
		background: var(--ds-fill);
		overflow: hidden;
	}
	.bar {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: color-mix(in srgb, var(--sk-ink) 70%, var(--sk-card));
	}
	.val {
		font-size: 14px;
		font-weight: 600;
		color: var(--sk-ink);
		font-variant-numeric: tabular-nums;
	}
	.note {
		margin-top: var(--ds-s4);
	}
</style>
