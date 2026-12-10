<!-- Shared layout for /movies, /tv, /anime: browse (hero, then search, then rows) or a results grid under the search. -->
<script lang="ts">
	import { EmptyState } from '#lib/ds/index.js';
	import FilterBar from '#lib/app/FilterBar.svelte';
	import HeroCarousel from '#lib/app/HeroCarousel.svelte';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import StreamedRow from '#lib/app/StreamedRow.svelte';
	import ForYouRow from '#lib/app/ForYouRow.svelte';
	import type { Title } from '#lib/server/tmdb.js';
	import { navigating, page } from '$app/state';
	import type { loadCategory } from '#lib/server/category.js';

	let { data }: { data: Awaited<ReturnType<typeof loadCategory>> } = $props();

	const NAMES = { movies: ['Movies', 'movies'], tv: ['TV Shows', 'TV shows'], anime: ['Anime', 'anime'] } as const;
	const [title, noun] = $derived(NAMES[data.kind]);
	// which liked titles (and suggestions) belong on this page
	const MATCH = {
		movies: (t: Title) => t.type === 'movie' && t.kind !== 'Anime',
		tv: (t: Title) => t.type === 'tv' && t.kind !== 'Anime',
		anime: (t: Title) => t.kind === 'Anime'
	};
	// new filters on this page are loading
	const searching = $derived(navigating.to?.url.pathname === page.url.pathname);
</script>

<svelte:head><title>{title} · Emojify</title></svelte:head>

<h1 class="ds-sr">{title}</h1>
{#snippet search()}
	<!-- Emojify: just the search, like Home; filters live in the search panel -->
	<FilterBar filters={data.filters} kind={data.kind} {noun} placeholder="Search {noun}" />
{/snippet}

{#if searching}
	{@render search()}
	<PosterRow title="Searching…" items={[]} grid />
{:else if data.view.mode === 'results'}
	{@const v = data.view}
	{@render search()}
	{#if !v.failed && !v.items.length}
		<EmptyState title="🤷" text="No {noun} match that. Try fewer filters." />
	{:else}
		<PosterRow
			title={data.filters.q ? `Results for “${data.filters.q}”` : `Filtered ${noun}`}
			items={v.items}
			failed={v.failed}
			grid
		/>
	{/if}
{:else}
	{@const v = data.view}
	<h2 class="trend">Trending {noun}</h2>
	{#if v.hero.failed || !v.hero.items.length}
		<EmptyState title="😵" text="Couldn't load titles, try again in a moment." />
	{:else}
		<HeroCarousel items={v.hero.items} label="Trending {noun}" />
	{/if}
	{@render search()}

	<ForYouRow match={MATCH[data.kind]} fallback={v.forYou} seedName={v.seedName} />
	{#each v.rows as r (r.title)}
		<StreamedRow title={r.title} section={r.section} />
	{/each}
{/if}

<p class="tmdb ds-small ds-dim">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>

<style>
	.tmdb {
		margin-top: var(--ds-s7);
		text-align: center;
	}
	/* Emojify: the hero sits flush under the top bar like Home (its label names it); the TMDB line lives in the account sheet */
	:global([data-theme='emojify']) .trend,
	:global([data-theme='emojify']) .tmdb {
		display: none;
	}
</style>
