<script lang="ts">
	import { untrack } from 'svelte';
	import { EmptyState, Skeleton } from '#lib/ds/index.js';
	import ListGrid from '#lib/app/ListGrid.svelte';
	import ListStats from '#lib/app/ListStats.svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { list, folders, checkSeasons } from '#lib/watchlist.svelte.js';
	import { session } from '#lib/firebase.svelte.js';

	// series with a newly aired season move back to Ongoing (once per app open; a failure leaves the list as it is)
	$effect(() => {
		// untrack: the check reads the list, and must not re-run this effect on every list change
		if (list.ready && !list.failed && session.user) untrack(() => checkSeasons()).catch((e) => console.error(e));
	});
	// List | Analytics, kept in ?tab=
	const stats = $derived(page.url.searchParams.get('tab') === 'stats');
	const pick = (on: boolean) => goto(on ? '?tab=stats' : '?', { replace: true, reset: false });
</script>

<svelte:head><title>My List · Emojify</title></svelte:head>

<h1 class="ds-sr">My List</h1>

<div class="tabs" role="tablist" aria-label="My List">
	<button role="tab" class="tab" aria-selected={!stats} onclick={() => pick(false)}><img src="/fluent-emoji/list.png" width="20" height="20" alt="" />List</button>
	<button role="tab" class="tab" aria-selected={stats} onclick={() => pick(true)}><img src="/fluent-emoji/clock.png" width="20" height="20" alt="" />Analytics</button>
</div>

{#if stats}
	<ListStats />
{:else if !list.ready}
	<Skeleton height="220px" />
{:else if list.failed}
	<EmptyState title="😵" text="Couldn't load your list. Try again in a moment." />
{:else}
	<ListGrid items={list.items} folders={folders.items} editable />
{/if}

<style>
	/* flush at the top, edge to edge on phones, like the Social page's tabs */
	.tabs {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 2px;
		margin: calc(-1 * var(--ds-s6)) 0 var(--ds-s5);
		padding: 3px;
		background: var(--ds-fill);
	}
	@media (max-width: 899px) {
		.tabs {
			margin-inline: calc(-1 * var(--ds-gutter));
		}
	}
	.tab {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
		min-height: 36px;
		border: 0;
		border-radius: 0;
		background: none;
		box-shadow: none;
		color: var(--sk-dim);
		font-weight: 500;
		font-size: 13px;
	}
	.tab[aria-selected='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
</style>
