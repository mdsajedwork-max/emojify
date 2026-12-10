<!-- A series' episodes by season, each tickable once aired. Ticks keep the season and the status in step (episodes.ts). -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { onSnapshot } from 'firebase/firestore';
	import { toast } from '#lib/ds/index.js';
	import { list, entryOf, episodesRef, setEpisode, reopenSeasons } from '#lib/watchlist.svelte.js';
	import { airedCount, allSeasons, type Season } from '#lib/seasons.js';
	import { airedNums, shown, staleSeasons, type Episode, type Saved } from '#lib/episodes.js';
	import type { Title } from '#lib/server/tmdb.js';
	import SeasonWheel from '#lib/app/SeasonWheel.svelte';

	let { t, seasons, onfinish }: { t: Title; seasons: Season[]; onfinish: () => void } = $props();

	const ordered = $derived(seasons.filter((s) => s.n > 0).concat(seasons.filter((s) => s.n === 0)));
	const total = $derived(airedCount(seasons));
	const entry = $derived(entryOf(t));
	const ticked = $derived(entry?.seasons ?? (entry?.status === 'watched' ? allSeasons(total) : []));

	// my saved episodes for this show, live (also from my other device or linked account)
	let saved = $state<Saved>({});
	let savedReady = $state(false);
	$effect(() => {
		if (!list.ready) return;
		savedReady = false;
		return onSnapshot(
			episodesRef(t),
			(d) => ((saved = (d.get('s') as Saved) ?? {}), (savedReady = true)),
			(e) => console.error(e)
		);
	});

	// episodes by season, loaded when a season is picked
	let eps = $state<Record<string, Episode[]>>({});
	let failed = $state<Record<string, boolean>>({});
	async function load(ns: number[]) {
		const r = await fetch(`/api/episodes?id=${t.id}&${ns.map((n) => `season=${n}`).join('&')}`).catch(() => null);
		if (!r?.ok) throw new Error(`episodes ${r?.status}`);
		const found: Record<string, Episode[]> = await r.json();
		eps = { ...eps, ...found };
		return found;
	}
	function open(n: number) {
		if (eps[n]) return;
		failed = { ...failed, [n]: false };
		load([n]).catch((e) => (console.error(e), (failed = { ...failed, [n]: true })));
	}

	// opens on the first numbered season that isn't finished, else season 1
	let season = $state<number | null>(null);
	$effect(() => {
		if (season !== null || !list.ready) return;
		const aired = ordered.filter((s) => s.n > 0 && s.aired);
		season = (aired.find((s) => !ticked.includes(s.n)) ?? aired[0] ?? ordered[0])?.n ?? null;
	});
	$effect(() => {
		const n = season;
		if (n !== null) untrack(() => open(n)); // open() reads and writes the loaded state
	});

	// once per visit: a finished season (with saved episodes) that got new episodes goes back to unwatched
	let checked = false;
	$effect(() => {
		if (checked || !savedReady || !entry) return;
		checked = true;
		const mayBeStale = ticked.filter((n) => saved[n]);
		if (!mayBeStale.length) return;
		load(mayBeStale)
			.then((found) => {
				const aired = Object.fromEntries(Object.entries(found).map(([n, e]) => [n, airedNums(e)]));
				const stale = staleSeasons(ticked, saved, aired);
				if (stale.length) return reopenSeasons(t, stale, saved, total).then(() => toast(`${t.name}: new episodes since you finished`));
			})
			.catch((e) => console.error(e));
	});

	const current = $derived(season === null ? [] : (eps[season] ?? []));
	const aired = $derived(airedNums(current));
	const watched = $derived(season === null ? [] : shown(saved[season], ticked.includes(season), aired));
	const doneCount = $derived(aired.filter((n) => watched.includes(n)).length);

	let busy = $state<number | null>(null);
	async function flip(e: Episode) {
		if (season === null || busy !== null) return;
		busy = e.n;
		try {
			const finished = await setEpisode(t, season, e.n, !watched.includes(e.n), saved, aired, total);
			if (finished) onfinish();
		} catch (err) {
			console.error(err);
			const own = err instanceof Error && !(err as { code?: string }).code;
			toast(own ? err.message : "Couldn't save that. Try again.", { tone: 'danger' });
		} finally {
			busy = null;
		}
	}

	const day = (d: string) => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
</script>

{#if ordered.length}
	<section class="episodes" aria-labelledby="episodes-h">
		<div class="top">
			<h2 id="episodes-h">Episodes</h2>
			<SeasonWheel bind:value={season} options={ordered.map((s) => ({ value: s.n, label: s.name + (ticked.includes(s.n) ? ' ✓' : '') }))} />
		</div>

		{#if season !== null && failed[season]}
			<p class="ds-dim">Couldn't load these episodes. <button class="text" onclick={() => season !== null && open(season)}>Retry</button></p>
		{:else if season !== null && !eps[season]}
			<p class="ds-dim">Loading episodes…</p>
		{:else if !current.length}
			<p class="ds-dim">No episodes listed yet.</p>
		{:else}
			{#if aired.length}<p class="ds-small ds-dim">{doneCount} of {aired.length} aired episodes watched</p>{/if}
			<ul>
				{#each current as e (e.n)}
					{@const on = watched.includes(e.n)}
					<li class:on>
						{#if e.aired}
							<button
								class="tick"
								data-busy={busy === e.n}
								aria-pressed={on}
								aria-label="Episode {e.n}{on ? ', watched' : ''}"
								disabled={!list.ready || busy !== null}
								onclick={() => flip(e)}>{busy === e.n ? '⏳' : on ? '✅' : '⬜'}</button
							>
						{:else}
							<span class="tick soon" aria-hidden="true">🕒</span>
						{/if}
						<div class="body">
							<p class="name"><span class="num">{e.n}.</span> {e.name}</p>
							<p class="ds-small ds-dim">
								{#if !e.aired}{e.date ? `Airs ${day(e.date)}` : 'Air date not announced'}{:else}{e.date ? day(e.date) : ''}{/if}{#if e.runtime}&nbsp;· {e.runtime}m{/if}
							</p>
							{#if e.overview}
								<details>
									<summary class="ds-small">Summary</summary>
									<p class="ds-small">{e.overview}</p>
								</details>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.episodes {
		margin-top: var(--ds-s6);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ds-s3);
		flex-wrap: wrap;
	}
	h2 {
		margin: 0;
	}
	p {
		margin: var(--ds-s2) 0 0;
	}
	ul {
		display: grid;
		gap: var(--ds-s2);
		margin: var(--ds-s3) 0 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: flex-start;
		gap: var(--ds-s3);
		padding: var(--ds-s3);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: 14px;
		background: var(--sk-card);
	}
	li.on {
		background: var(--sk-soft);
	}
	.tick {
		flex: none;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		font-size: 1.3rem;
	}
	.soon {
		opacity: 0.6;
	}
	.body {
		min-width: 0;
		flex: 1;
	}
	.body p:first-child {
		margin: 0;
	}
	.name {
		font-weight: var(--ds-w-heavy);
		overflow-wrap: anywhere;
	}
	.num {
		color: var(--sk-dim);
	}
	summary {
		margin-top: var(--ds-s1);
		cursor: pointer;
		font-weight: var(--ds-w-bold);
	}
	details p {
		line-height: 1.5;
	}
	.text {
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		color: var(--sk-ink);
		font: inherit;
		font-weight: var(--ds-w-heavy);
		text-decoration: underline;
	}

	/* Emojify: flat filled rows, a drawn round check instead of emoji boxes, filled season picker */
	:global([data-theme='emojify']) h2 {
		font-weight: 400;
		font-size: 18px;
		line-height: 24px;
	}
	:global([data-theme='emojify']) ul {
		gap: 2px;
		border-radius: 16px;
		overflow: hidden;
	}
	:global([data-theme='emojify']) li {
		align-items: center;
		padding: var(--ds-s3);
		border: 0;
		border-radius: 0;
		background: var(--ds-fill);
	}
	:global([data-theme='emojify']) li.on {
		background: var(--ds-fill);
	}
	:global([data-theme='emojify']) li.on .name {
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .tick {
		width: 32px;
		height: 32px;
		border: 0;
		box-shadow: none;
		background: none;
		font-size: 0;
		align-self: flex-start;
		order: 1; /* check on the right */
	}
	:global([data-theme='emojify']) .tick::before {
		content: '';
		width: 22px;
		height: 22px;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1.5px var(--sk-soft);
	}
	:global([data-theme='emojify']) .tick[aria-pressed='true']::before {
		box-shadow: none;
		background: var(--sk-pri)
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231a1a1a' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5 9-10'/%3E%3C/svg%3E")
			center / 14px no-repeat;
	}
	:global([data-theme='emojify']) .tick[data-busy='true']::before {
		opacity: 0.4;
	}
	:global([data-theme='emojify']) .soon {
		font-size: 16px;
	}
	:global([data-theme='emojify']) .soon::before {
		content: none;
	}
	:global([data-theme='emojify']) .name {
		font-weight: 500;
		font-size: 15px;
		line-height: 20px;
	}
	:global([data-theme='emojify']) .body .ds-small {
		font-size: 12px;
		line-height: 16px;
	}
	:global([data-theme='emojify']) summary {
		font-weight: 500;
		font-size: 13px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) details p {
		font-size: 14px;
		line-height: 20px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .text {
		font-weight: 500;
	}
</style>
