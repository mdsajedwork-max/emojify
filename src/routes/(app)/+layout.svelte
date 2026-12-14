<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { session } from '#lib/firebase.svelte.js';
	import PageSkeleton, { kindFor, isDetail, needsSession } from '#lib/app/PageSkeleton.svelte';
	import IdleBot from '#lib/app/IdleBot.svelte';

	let { children } = $props();

	$effect(() => {
		if (session.ready && !session.user) goto('/');
	});

	// Sign-in records and my follow lists (social.svelte.ts, Firestore) load after the first page has mounted, so
	// the catalog's first paint doesn't wait for the Firestore download. Pages that need them at once import them.
	onMount(() => {
		const start = () => {
			void import('#lib/social.svelte.js');
			// "as you liked" listens for reviews on every page, not only Home
			void import('#lib/homeai.svelte.js').then((m) => m.startHomeAi());
		};
		if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2000 });
		else setTimeout(start, 1000);
	});

	// Switch at once on click: while the next page's code and data load, show its skeleton.
	// Same-path navigations (search/filters) are handled inside the page, so its search bar stays.
	const to = $derived(navigating.to);
	const skeleton = $derived(
		to?.route.id?.startsWith('/(app)') && to.url.pathname !== page.url.pathname ? kindFor(to.route.id) : null
	);

	// only the user's own pages wait for the session (and its data); catalog pages show at once
	const target = $derived(navigating.to?.route.id ?? page.route.id);
	const waiting = $derived(needsSession(target) && !session.user);

	$effect(() => {
		if (skeleton && navigating.type !== 'popstate') scrollTo(0, 0);
	});
</script>

{#if session.user}<IdleBot />{/if}
<div class="app" class:nodock={isDetail(navigating.to?.route.id ?? page.route.id)}>
	{#if waiting}
		<!-- a signed-in page waits for Firebase to restore the session -->
		<PageSkeleton kind={kindFor(target)} />
	{:else}
		{#if skeleton}<PageSkeleton kind={skeleton} />{/if}
		<!-- kept mounted (just hidden) so a cancelled navigation comes straight back -->
		<div hidden={!!skeleton}>{@render children()}</div>
	{/if}
</div>
<!-- BottomNav is rendered by the root layout, outside the animated <main> -->

<style>
	/* room for the bottom nav (rendered in the root layout) (mobile bar / laptop dock) */
	.app {
		padding-bottom: calc(88px + env(safe-area-inset-bottom));
	}
	@media (min-width: 900px) {
		.app {
			padding-bottom: 120px;
		}
	}
	/* detail pages: no bottom nav, so no room for it */
	.app.nodock {
		padding-bottom: var(--ds-s6);
	}
</style>
