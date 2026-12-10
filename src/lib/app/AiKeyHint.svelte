<!-- Stands in for an AI action when no Gemini key is saved: says why, and opens the Account sheet at the key field. -->
<script lang="ts">
	import { sheet } from '#lib/me.svelte.js';
	import KeyGuide from '#lib/app/KeyGuide.svelte';

	let { text = 'Add your Gemini key to use AI.' }: { text?: string } = $props();

	let guide = $state(false);
	function openKey() {
		sheet.focus = 'ai';
		sheet.open = true;
	}
</script>

<p class="hint ds-small">
	{text}
	<button class="link" onclick={openKey}>Add my key</button>
	· <button class="link" onclick={() => (guide = true)}>How to get one ▶</button>
</p>
<KeyGuide bind:open={guide} />

<style>
	.hint {
		margin: var(--ds-s3) 0 0;
	}
	.link {
		padding: 0;
		background: none;
		border: 0;
		box-shadow: none;
		font: inherit;
		font-weight: var(--ds-w-heavy);
		text-decoration: underline;
		color: var(--sk-ink);
	}
</style>
