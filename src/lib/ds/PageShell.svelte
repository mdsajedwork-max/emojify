<script lang="ts">
	import type { Snippet } from 'svelte';

	// dock: fixed UI (e.g. a bottom nav), kept outside <main>.
	let { nav, dock, children }: { nav?: Snippet; dock?: Snippet; children: Snippet } = $props();
	let main = $state<HTMLElement>();

</script>

{#if nav}
	<header>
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
		background: var(--sk-card);
		border-bottom: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
	}
	main {
		padding-block: var(--ds-s6);
	}
</style>
