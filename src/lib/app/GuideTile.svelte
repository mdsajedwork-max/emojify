<!-- A guide as a tile: cover, name, and a line under it. Links to the guide, or runs `onclick` (e.g. to create it first). -->
<script lang="ts">
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import type { Snippet } from 'svelte';

	let {
		cover,
		name,
		sub = '',
		href,
		onclick,
		disabled = false,
		extra
	}: {
		cover: string | null;
		name: string;
		sub?: string;
		href?: string;
		onclick?: () => void;
		disabled?: boolean;
		/** a line under the sub text (e.g. a progress bar) */
		extra?: Snippet;
	} = $props();
</script>

{#snippet body()}
	<span class="cover">
		{#if cover}<ProgressiveImg src={cover} />{:else}<span class="blank"><PaperIcon name="scroll" size={40} /></span>{/if}
	</span>
	<span class="name">{name}</span>
	{#if sub}<span class="ds-small ds-dim">{sub}</span>{/if}
	{@render extra?.()}
{/snippet}

{#if href}
	<a class="tile" {href} data-sveltekit-preload-data="tap">{@render body()}</a>
{:else}
	<button class="tile" {disabled} {onclick}>{@render body()}</button>
{/if}

<style>
	.tile {
		display: grid;
		gap: 2px;
		align-content: start;
		width: 100%;
		padding: 0;
		text-align: left;
		font: inherit;
		color: var(--sk-ink);
		background: none;
		border: 0;
		box-shadow: none;
		text-decoration: none;
	}
	.tile:disabled {
		opacity: 0.6;
	}
	.cover {
		position: relative;
		display: block;
		aspect-ratio: 16 / 10;
		margin-bottom: var(--ds-s2);
		overflow: hidden;
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
		transition:
			box-shadow 0.12s,
			translate 0.12s;
	}
	.tile:active .cover {
		box-shadow: var(--ds-sh-press);
		translate: 2px 3px;
	}
	.blank {
		display: grid;
		place-items: center;
		height: 100%;
	}
	.name {
		font-weight: var(--ds-w-heavy);
		line-height: 1.25;
	}
	@media (prefers-reduced-motion: reduce) {
		.cover {
			transition: none;
		}
	}

	/* Emojify: flat cover, quieter type */
	:global([data-theme='emojify']) .cover {
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		transition: none;
	}
	:global([data-theme='emojify']) .tile:active .cover {
		translate: none;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .name {
		font-weight: 500;
		font-size: 14px;
		line-height: 18px;
	}
</style>
