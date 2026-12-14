<script lang="ts">
	import type { Snippet } from 'svelte';

	// dock: fixed UI (e.g. a bottom nav), kept outside <main>.
	let { nav, dock, children }: { nav?: Snippet; dock?: Snippet; children: Snippet } = $props();
	let main = $state<HTMLElement>();

	// Android app only (html.apk, immersive: no status bar): a clock in the space kept free for it
	const apk = typeof document !== 'undefined' && document.documentElement.classList.contains('apk');
	const fmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
	let now = $state(new Date());
	$effect(() => {
		if (!apk) return;
		// tick on the minute
		let t = setTimeout(function tick() {
			now = new Date();
			t = setTimeout(tick, 60_000 - (Date.now() % 60_000));
		}, 60_000 - (Date.now() % 60_000));
		return () => clearTimeout(t);
	});

</script>

{#if nav}
	<header>
		{#if apk}<time class="clock" aria-hidden="true">{fmt.format(now)}</time>{/if}
		<div class="col">{@render nav()}</div>
	</header>
{/if}
<main data-shell="emojify" bind:this={main} class="col">{@render children()}</main>
{@render dock?.()}

<style>
	.col {
		width: 100%;
		max-width: var(--ds-max);
		margin-inline: auto;
		padding-inline: var(--ds-gutter);
	}
	header {
		position: sticky;
		top: 0;
		z-index: var(--ds-z-nav);
		padding-top: var(--safe-top);
		/* the status-bar strip (Android app) fades from the page background at the very top into the bar */
		background: linear-gradient(var(--ds-bg), var(--sk-card) var(--safe-top));
		border-bottom: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
	}
	.clock {
		position: absolute;
		inset: 0 0 auto;
		height: var(--safe-top);
		display: flex;
		align-items: center;
		justify-content: flex-end;
		padding-inline: var(--ds-gutter);
		font: 500 13px/1 Roboto, Inter, system-ui, sans-serif;
		font-variant-numeric: tabular-nums;
		color: var(--sk-ink);
		pointer-events: none;
	}
	main {
		padding-block: var(--ds-s6);
	}
</style>
