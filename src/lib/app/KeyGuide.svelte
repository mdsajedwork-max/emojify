<!-- "How to get a Gemini key": a short silent tutorial video in a dialog, then a button to the key field. Same video in every theme. -->
<script lang="ts">
	import { Modal } from '#lib/ds/index.js';
	import { calm } from '#lib/ds/motion.svelte.js';
	import { sheet } from '#lib/me.svelte.js';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	// reduced motion / effects off: no autoplay, the viewer starts it
	const still = $derived(open && calm());

	function add() {
		open = false;
		sheet.focus = 'ai';
		sheet.open = true;
	}
</script>

<Modal bind:open title="Get a free Gemini key">
	{#if open}
		<video class="vid" poster="/guides/gemini-key.jpg" muted loop playsinline autoplay={!still} controls={still} preload="none" aria-label="How to get a Gemini API key and add it to Emojify">
			<source src="/guides/gemini-key.webm" type="video/webm" />
			<source src="/guides/gemini-key.mp4" type="video/mp4" />
		</video>
	{/if}
	<p class="ds-small ds-dim note">It's free at aistudio.google.com. The key stays on this device.</p>
	<button class="go" onclick={add}>Add my key</button>
</Modal>

<style>
	.vid {
		display: block;
		width: min(100%, 300px, 52dvh * 9 / 16);
		aspect-ratio: 9 / 16;
		margin: 0 auto;
		border-radius: 16px;
		background: #121212;
		object-fit: cover;
	}
	.note {
		margin: var(--ds-s3) 0 0;
		text-align: center;
	}
	.go {
		width: 100%;
		min-height: 48px;
		margin-top: var(--ds-s4);
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font-weight: var(--ds-w-heavy);
	}
	:global([data-theme='emojify']) .go {
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		color: #1a1a1a;
		font-weight: 500;
	}
</style>
