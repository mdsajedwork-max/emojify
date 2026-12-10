<!-- Emojify home hero: today's AI picks (or TMDB trending as the fallback), no heading; the AI icon sits in the slides. -->
<script lang="ts">
	import HeroCarousel from './HeroCarousel.svelte';
	import { homeAi, todayPicks } from '#lib/homeai.svelte.js';
	import type { Title } from '#lib/server/tmdb.js';

	let { fallback }: { fallback: Title[] } = $props();

	const ai = $derived(homeAi.loaded ? todayPicks('hero') : null);
</script>

{#key ai}<HeroCarousel items={ai ?? fallback} label={ai ? 'Picked for you today' : 'Trending this week'} ai={!!ai} />{/key}
