<!-- My List analytics: titles watched per kind and time spent watching, filtered by kind, genre and time.
     Sums the minutes saved on each list item (watchtime.ts), so a visit costs no lookups. Items saved before that are
     filled in once, here. A title's date is when its time watched last grew (else its last change). -->
<script lang="ts">
	import { doc, getDoc } from 'firebase/firestore';
	import { db } from '#lib/db.js';
	import { list, type Saved } from '#lib/list.svelte.js';
	import { mine } from '#lib/me.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import { saveWatch } from '#lib/watchlist.svelte.js';
	import { statsOf, watchFields } from '#lib/watchtime.js';
	import { Modal, Skeleton } from '#lib/ds/index.js';
	import RatingFace from '#lib/app/RatingFace.svelte';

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
		return x.watchedAt?.toMillis?.() ?? r.updatedAt?.toMillis?.() ?? r.addedAt?.toMillis?.() ?? 0;
	};

	// counted titles: watched ones, and series with any episodes seen
	const counted = $derived(list.items.filter((x) => x.status === 'watched' || (x.type === 'tv' && (x.status === 'ongoing' || x.status === 'dropped'))));

	// one-time fill: items saved before time was tracked get their minutes looked up and saved, then never again
	let loading = $state(false);
	let failed = $state(false);
	let tried = false;
	$effect(() => {
		const old = counted.filter((x) => x.mins === undefined);
		const owner = mine.profile?.listOwner ?? session.user?.uid;
		if (tried || !old.length || !owner) return;
		tried = true;
		loading = true;
		(async () => {
			const facts = await statsOf(old.map(keyOf));
			const one = async (x: Saved) =>
				x.type === 'tv' ? (((await getDoc(doc(db, 'users', owner, 'episodes', keyOf(x)))).get('s') as Record<string, number[]>) ?? {}) : {};
			const items = await Promise.all(
				old.map(async (x) => {
					const f = facts[keyOf(x)];
					// TMDB doesn't know it: saved as 0, so it isn't asked again
					if (!f) return { t: x, fields: { mins: 0 } };
					// watched before seasons were tracked: every season counts
					const seasons = x.seasons ?? (x.status === 'watched' ? Object.keys(f.seasons ?? {}).map(Number) : []);
					return { t: x, fields: watchFields(x, x.status, f, seasons, await one(x)) };
				})
			);
			await saveWatch(items);
		})()
			.catch((e) => (console.error(e), (failed = true)))
			.finally(() => (loading = false));
	});

	const minsOf = (x: Saved) => x.mins ?? 0;
	const episodesOf = (x: Saved) => x.eps ?? 0;

	const since = $derived.by(() => {
		const d = SPANS.find((s) => s.id === span)!.days;
		return d ? Date.now() - d * 86_400_000 : 0;
	});
	const inScope = $derived(counted.filter((x) => (!cat || catOf(x) === cat) && dateOf(x) >= since));
	const genres = $derived.by(() => {
		const n = new Map<string, number>();
		for (const x of inScope) for (const g of x.genres ?? []) n.set(g, (n.get(g) ?? 0) + 1);
		return [...n].sort((a, b) => b[1] - a[1]).map(([g]) => g);
	});
	const shown = $derived(genre ? inScope.filter((x) => (x.genres ?? []).includes(genre)) : inScope);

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
		for (const x of shown) for (const g of x.genres ?? []) n.set(g, (n.get(g) ?? 0) + minsOf(x));
		return [...n].filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
	});
	// my reviews among the shown titles: the average as a face, the best and the worst
	const FEEL = ['Hated it', 'Awful', 'Boring', 'Meh', 'Okay', 'Fine', 'Good', 'Great', 'Amazing', 'Mind-blowing'];
	const rated = $derived(shown.filter((x) => x.review?.rating).sort((a, b) => b.review!.rating - a.review!.rating || dateOf(b) - dateOf(a)));
	const avg = $derived(rated.length ? rated.reduce((a, x) => a + x.review!.rating, 0) / rated.length : 0);
	const best = $derived(rated.slice(0, 3));
	// the worst never repeats a title already in the best
	const worst = $derived(rated.slice(Math.max(3, rated.length - 3)).reverse());
	const allMins = $derived(totals.movie.mins + totals.tv.mins + totals.anime.mins);

	function time(m: number) {
		if (!m) return '0h';
		const d = Math.floor(m / 1440);
		const h = Math.floor((m % 1440) / 60);
		const mm = m % 60;
		return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`;
	}
	const ready = $derived(list.ready);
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

	<!-- 3. my ratings: the average as a face, then the best and the worst -->
	{#if rated.length}
		<section class="panel">
			<h2>Your ratings</h2>
			<div class="avg">
				<RatingFace rating={avg} size={56} />
				<div>
					<p class="feel">{FEEL[Math.min(10, Math.max(1, Math.round(avg))) - 1]}</p>
					<p class="dim">on average, from {rated.length} review{rated.length === 1 ? '' : 's'}</p>
				</div>
			</div>
			{#each [['Loved most', best], ['Liked least', worst]] as const as [label, xs] (label)}
				{#if xs.length}
					<p class="rh">{label}</p>
					<ul class="titles">
						{#each xs as x (keyOf(x))}
							<li>
								<a href="/title/{x.type}/{x.id}">
									{#if x.poster}<img class="pt" src={x.poster} alt="" width="36" height="54" loading="lazy" />{:else}<span class="pt"></span>{/if}
									<span class="tn">{x.name}<small>{x.year}{x.year ? ' · ' : ''}{x.kind}</small></span>
									<RatingFace rating={x.review!.rating} size={28} />
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			{/each}
		</section>
	{/if}

	<!-- 4. top genres: a ranked list -->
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
	<p class="note">Dates are when you watched more of a title (older titles: when you last changed them). Series count the episodes you've seen.</p>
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
	.avg {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
	}
	.feel {
		font-weight: 700;
		font-size: 22px;
		line-height: 28px;
		color: var(--sk-ink);
	}
	.rh {
		margin: var(--ds-s4) 0 var(--ds-s2);
		font-size: 13px;
		font-weight: 600;
		color: var(--sk-dim);
	}
	.titles {
		display: grid;
		gap: var(--ds-s2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.titles a {
		display: grid;
		grid-template-columns: 36px 1fr auto;
		align-items: center;
		gap: var(--ds-s3);
		color: var(--sk-ink);
		text-decoration: none;
	}
	.pt {
		width: 36px;
		height: 54px;
		border-radius: 6px;
		object-fit: cover;
		background: var(--ds-fill);
	}
	.tn {
		display: flex;
		flex-direction: column;
		min-width: 0;
		font-size: 14px;
		font-weight: 500;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.tn small {
		font-size: 13px;
		font-weight: 400;
		color: var(--sk-dim);
	}
</style>
