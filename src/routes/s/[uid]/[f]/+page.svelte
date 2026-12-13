<!-- A shared My List section or folder, open to anyone with the link (no account needed). -->
<script lang="ts">
	import { EmptyState } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import type { Title } from '#lib/server/tmdb.js';

	let { data } = $props();
</script>

<svelte:head><title>{data.title} · {data.owner} · Emojify</title></svelte:head>

<header class="head">
	<h1>{data.title}</h1>
	<p class="ds-small ds-dim">Shared by {data.owner} · <a href="/">Make your own on Emojify</a></p>
</header>

{#if data.items.length}
	<PosterRow title={data.title} subtitle="{data.items.length} title{data.items.length === 1 ? '' : 's'}" items={data.items as Title[]} grid />
{:else}
	<EmptyState text="Nothing here yet." />
{/if}

<style>
	.head {
		margin: var(--ds-s4) 0;
	}
	.head h1 {
		margin: 0 0 var(--ds-s1);
		font-weight: 600;
		font-size: 22px;
		line-height: 28px;
	}
</style>
