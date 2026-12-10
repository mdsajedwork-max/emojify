<!-- A PosterRow whose titles arrive later (a streamed loader section). Its skeleton shows until the promise settles,
     then the row fills in place. A failed section shows the row's own error state; other rows are unaffected. -->
<script lang="ts">
	import PosterRow from '#lib/app/PosterRow.svelte';
	import type { Section } from '#lib/server/tmdb.js';

	let {
		title,
		section,
		more,
		subtitle = '',
		grid = false
	}: { title: string; section: Promise<Section>; more?: string; subtitle?: string; grid?: boolean } = $props();
</script>

{#await section}
	<PosterRow {title} {subtitle} {more} {grid} items={[]} />
{:then s}
	<PosterRow {title} {subtitle} {more} {grid} items={s.items} failed={s.failed} />
{:catch}
	<PosterRow {title} {subtitle} {more} {grid} items={[]} failed />
{/await}
