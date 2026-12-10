<script lang="ts">
	import type { Snippet } from 'svelte';
	// icon: an optional picture above the title (a paper icon), for empty lists that used to show an emoji
	let { title = '', text = '', icon, action }: { title?: string; text?: string; icon?: Snippet; action?: Snippet } = $props();
</script>

<section class="empty">
	{#if icon}<div class="ico">{@render icon()}</div>{/if}
	{#if title}<h2>{title}</h2>{/if}
	{#if text}<p class="ds-dim">{text}</p>{/if}
	{#if action}<div class="act">{@render action()}</div>{/if}
</section>

<style>
	.empty {
		padding: var(--ds-s7) var(--ds-s4);
		text-align: center;
	}
	h2 {
		font: var(--ds-t-display);
	}
	.ico {
		display: flex;
		justify-content: center;
		margin-bottom: var(--ds-s3);
	}
	.act {
		margin-top: var(--ds-s5);
	}

	/* Emojify: calm, centred, readable */
	:global([data-theme='emojify']) .empty {
		display: grid;
		justify-items: center;
		padding: var(--ds-s8) var(--ds-s4);
	}
	:global([data-theme='emojify']) h2 {
		font-size: 48px;
		line-height: 56px;
		margin: 0 0 var(--ds-s3);
	}
	:global([data-theme='emojify']) p {
		max-width: 32ch;
		margin: 0;
		font-size: 15px;
		line-height: 22px;
	}
	:global([data-theme='emojify']) .act :global(button) {
		min-height: 44px;
		padding: 0 var(--ds-s5);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--sk-pri);
		color: #1a1a1a;
		font-weight: 500;
	}
</style>
