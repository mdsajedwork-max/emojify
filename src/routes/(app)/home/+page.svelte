<script lang="ts">
	import { EmptyState } from '#lib/ds/index.js';
	import HomeHero from '#lib/app/HomeHero.svelte';
	import ForYouRow from '#lib/app/ForYouRow.svelte';
	import FilterBar from '#lib/app/FilterBar.svelte';
	import AiRow from '#lib/app/AiRow.svelte';
	import { homeAi, startHomeAi, ensureToday } from '#lib/homeai.svelte.js';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { list } from '#lib/list.svelte.js';

	let { data } = $props();

	startHomeAi();
	// "as you liked" asks only while Home is open
	$effect(() => {
		homeAi.onHome = true;
		return () => (homeAi.onHome = false);
	});
	// today's AI picks: made once a day per account, by the first device with a key to open Home
	$effect(() => {
		if (homeAi.loaded && list.ready && hasAi()) void ensureToday();
	});
</script>

<svelte:head><title>Home · Emojify</title></svelte:head>

<h1 class="ds-sr">Home</h1>

{#if data.hero.failed}
	<h2>Trending this week</h2>
	<EmptyState title="😵" text="Couldn't load titles, try again in a moment." />
{:else}
	<HomeHero fallback={data.hero.items} />
{/if}
<FilterBar filters={data.filters} kind="all" noun="movies, TV and anime" placeholder="Search movies, TV, anime" />

<ForYouRow fallback={data.forYou} seedName={data.seedName} ai />
<div class="band">
	<AiRow title="Movies" place="movie" section={data.movies} more="/movies" />
	<AiRow title="TV Shows" place="tv" section={data.tv} more="/tv" />
	<AiRow title="Anime" place="anime" section={data.anime} more="/anime" />
</div>

<!-- TMDB's required notice: Emojify shows it in the account sheet instead -->

<style>
	/* Emojify: the three browse rows on an off-black / off-white band, edge to edge */
	:global([data-theme='emojify']) .band {
		/* runs into the room left for the bottom nav, so no page background shows under it */
		--room: calc(88px + env(safe-area-inset-bottom));
		margin: var(--ds-s6) calc(-1 * var(--ds-gutter)) calc(-1 * var(--room));
		padding: var(--ds-s2) var(--ds-gutter) calc(var(--ds-s6) + var(--room));
		border-radius: 20px 20px 0 0;
		background: #f0f0f0;
	}
	@media (min-width: 900px) {
		:global([data-theme='emojify']) .band {
			--room: 120px;
		}
	}
	:global([data-theme='emojify'][data-mode='dark']) .band {
		background: #1a1a1a;
	}
</style>
