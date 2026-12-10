<!-- The small Emojify AI orbs (title page button, thinking wait, chat face, the AI picks tab): a looping image recorded from AiOrb (one exact loop, see its loop prop),
     so they cost no drawing work. Only the big orb on the AI picks page stays live. Still frame with reduced motion or `still`. -->
<script lang="ts">
	import { calm } from '#lib/ds/motion.svelte.js';

	let { thinking = false, still = false, size = 64 }: { thinking?: boolean; still?: boolean; size?: number } = $props();
	const src = $derived(still || (typeof matchMedia !== 'undefined' && calm()) ? '/orb/still.webp' : thinking ? '/orb/think.avif' : '/orb/idle.avif');
</script>

<img class="orb" {src} alt="" aria-hidden="true" width={size * 1.5} height={size * 1.5} style:--z="{size * 1.5}px" />

<style>
	.orb {
		display: block;
		width: var(--z);
		height: var(--z);
		margin: calc(var(--z) / -6) auto; /* the glow room overlaps the space around it, as AiOrb's canvas does */
		filter: drop-shadow(0 0 10px rgb(255 120 200 / 0.35));
		pointer-events: none;
	}
</style>
