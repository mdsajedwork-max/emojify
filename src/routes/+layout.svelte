<script lang="ts">
	import '#lib/ds/tokens.css';
	import '#lib/ds/sk-tokens.css';
	import '#lib/ds/emojify.css';
	import '#lib/ds/base.css';
	import favicon from '#lib/assets/favicon.png';
	import { navigating, page, updated } from '$app/state';
	import { beforeNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { PageShell } from '#lib/ds/index.js';
	import TopBar from '#lib/app/TopBar.svelte';
	import BottomNav from '#lib/app/BottomNav.svelte';
	import { isDetail } from '#lib/app/PageSkeleton.svelte';
	import { isBrowse } from '#lib/app/TopBar.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const inApp = $derived(page.route.id?.startsWith('/(app)') ?? false);
	// detail pages have their own Back button and no bottom nav. Uses the destination route so the nav
	// hides/shows the moment you tap, not after the page loads.
	const showDock = $derived.by(() => {
		const id = navigating.to?.route.id ?? page.route.id;
		// the browse pages (movies, TV, anime) are opened from Home and have Back instead of the nav
		return !isDetail(id) && !isBrowse(id);
	});

	// A tab or installed app left open across a deploy keeps running the old app: check when it comes back on
	// screen, and once a new version is out, turn the next navigation into a full load of it.
	onMount(() => {
		navigator.serviceWorker?.register('/sw.js').catch(() => {});
		const check = () => document.visibilityState === 'visible' && updated.check().catch(() => {});
		document.addEventListener('visibilitychange', check);
		return () => document.removeEventListener('visibilitychange', check);
	});
	beforeNavigate(({ to, type, willUnload, cancel }) => {
		if (!updated.current || willUnload || type === 'leave' || !to?.url) return;
		if (to.url.href === location.href) return;
		cancel();
		location.href = to.url.href;
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if inApp}
	<PageShell>
		{#snippet nav()}<TopBar />{/snippet}
		{#snippet dock()}<BottomNav hidden={!showDock} />{/snippet}
		{@render children()}
	</PageShell>
{:else}
	<PageShell>
		{@render children()}
	</PageShell>
{/if}
