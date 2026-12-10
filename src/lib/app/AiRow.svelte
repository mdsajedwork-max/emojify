<!-- A home row: today's AI picks for this place when there are any, else the streamed TMDB row. -->
<script lang="ts">
	import PosterRow from '#lib/app/PosterRow.svelte';
	import StreamedRow from '#lib/app/StreamedRow.svelte';
	import { homeAi, todayPicks } from '#lib/homeai.svelte.js';
	import type { Section } from '#lib/server/tmdb.js';

	let { title, place, section, more }: { title: string; place: 'movie' | 'tv' | 'anime'; section: Promise<Section>; more: string } = $props();
	const ai = $derived(homeAi.loaded ? todayPicks(place) : null);
</script>

{#if ai}
	<PosterRow {title} subtitle="Picked for you" {more} items={ai} ai />
{:else}
	<StreamedRow {title} {section} {more} />
{/if}
