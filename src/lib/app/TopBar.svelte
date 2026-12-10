<script lang="ts" module>
	/** The browse pages: /movies, /tv, /anime */
	export const isBrowse = (id: string | null | undefined) => !!id && /\/\(app\)\/(movies|tv|anime)$/.test(id);
</script>

<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { session } from '#lib/firebase.svelte.js';
	import { Logo, Avatar } from '#lib/ds/index.js';
	import { mine, sheet } from '#lib/me.svelte.js';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { isDetail } from '#lib/app/PageSkeleton.svelte';
	import Search from '#lib/app/Search.svelte';

	// Emojify: pages with their own Back show it here instead of the logo (the page's own one is hidden)
	const backBar = $derived((isDetail(page.route.id) || isBrowse(page.route.id) || !!page.route.id?.includes('/u/')));
	// Emojify: off the main tabs, a popcorn shortcut to My List takes the bell's place
	const listLink = $derived(!/^\/\(app\)\/(home|ai|my-list)$/.test(page.route.id ?? ''));
	const back = () => (history.length > 1 ? history.back() : goto('/home'));

	let loaded = $state(false); // the account sheet (and Firestore) loads on first open, then stays for its close animation
	$effect(() => {
		if (sheet.open) loaded = true; // also opened from elsewhere (e.g. the AI tab)
	});

	function stale(e: unknown) {
		console.error(e);
		try {
			// once per minute at most, so a real failure can't loop
			if (Date.now() - Number(sessionStorage.getItem('emojify:reloaded') ?? 0) > 60_000) {
				sessionStorage.setItem('emojify:reloaded', String(Date.now()));
				location.reload();
			}
		} catch {
			// storage blocked: stay put
		}
		return '';
	}
	// Emojify on phones: a slimmer bar
	const wide = new MediaQuery('min-width: 900px');
	const icon = $derived(!wide.current ? 32 : 40);
	// Emojify's logo art fills its whole box, so it reads bigger than a round photo of the same size: a touch smaller
	const logo = $derived(icon - 6);
</script>

<div class="bar">
	{#if backBar}
		<button class="bk" onclick={back} aria-label="Back">
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
		</button>
		<a class="brand mark" href="/home" aria-label="Emojify home"><Logo size={logo} /></a>
	{:else}
		<a class="brand" href="/home" aria-label="Emojify home">
			<Logo size={logo} />
			<span class="word">Emojify</span>
		</a>
	{/if}

	{#if session.user}
		<!-- loaded only when signed in, so the sign-in page doesn't load Firestore -->
		{#if isDetail(page.route.id) || (listLink && !isBrowse(page.route.id))}<span class="find"><Search kind="all" noun="titles" placeholder="Search movies, series, anime" icon /></span>{/if}
		{#if listLink}<a class="pop" href="/my-list" aria-label="My List" style:--z="{icon}px">🍿</a>
		{:else}{#await import('#lib/app/NotifBell.svelte') then { default: NotifBell }}<NotifBell size={icon} />{:catch e}{stale(e)}{/await}{/if}
		<button class="me" onclick={() => (sheet.open = true)} aria-label="Your account">
			<Avatar src={mine.profile?.photo ?? session.user.photoURL} name={session.user.displayName ?? ''} size={icon} />
		</button>
	{/if}
</div>

{#if loaded}
	<!-- a failed import usually means a new deploy replaced the file this page knew about: reload to get the new one -->
	{#await import('./AccountSheet.svelte') then { default: AccountSheet }}<AccountSheet bind:open={sheet.open} />{:catch e}{stale(e)}{/await}
{/if}

<style>
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 64px;
	}
	@media (max-width: 899px) {
		:global([data-theme='emojify']) .bar {
			min-height: 52px;
		}
	}
	.brand {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		color: var(--sk-ink);
		text-decoration: none;
	}
	.word {
		font: var(--ds-t-h2);
		font-weight: var(--ds-w-heavy);
		letter-spacing: -0.01em;
	}
	/* the avatar is the control: no extra button chrome */
	.me {
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		border-radius: var(--ds-r-pill);
	}
	.me {
		position: relative;
	}
	/* detail pages: Back, then the logo alone, side by side on the left */
	.mark {
		margin-right: auto;
	}
	.bk {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		margin-left: -8px;
		padding: 0;
		border: 0;
		border-radius: 12px;
		background: none;
		box-shadow: none;
		color: var(--sk-ink);
	}
	.bk:active {
		background: var(--ds-fill);
	}
	.pop {
		display: grid;
		place-items: center;
		width: var(--z);
		height: var(--z);
		margin: 0 var(--ds-s2) 0 auto;
		border-radius: 50%;
		font-size: calc(var(--z) * 0.62);
		line-height: 1;
		text-decoration: none;
	}
	.find {
		margin-left: auto;
	}
	.find + .pop {
		margin-left: 0;
	}
	.pop:active {
		background: var(--ds-fill);
	}
	.me:active {
		translate: 2px 2px;
	}
</style>
