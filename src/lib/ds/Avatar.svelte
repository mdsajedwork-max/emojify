<!-- Round profile picture. src can be an image or GIF link, or a video link (.mp4/.webm/.mov: plays muted on a loop,
     still when effects are off). Falls back to the first letter of the name when it doesn't load. -->
<script module lang="ts">
	export const isVideo = (url: string) => /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(url);
</script>

<script lang="ts">
	import { calm } from '#lib/ds/motion.svelte.js';

	let { src, name = '', size = 40 }: { src?: string | null; name?: string; size?: number } = $props();
	let failed = $state<string | null>(null); // the src that failed, so a new src gets a fresh try
	const show = $derived(src && src !== failed ? src : null);
</script>

<span class="av" style:--size="{size}px" title={name}>
	{#if show && isVideo(show)}
		<video src={show} muted loop playsinline autoplay={!calm()} preload="metadata" aria-label={name} onerror={() => (failed = show)}></video>
	{:else if show}
		<img src={show} alt={name} referrerpolicy="no-referrer" onerror={() => (failed = show)} />
	{:else}
		<span aria-label={name}>{name.trim().charAt(0).toUpperCase() || '?'}</span>
	{/if}
</span>

<style>
	.av {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: var(--size);
		height: var(--size);
		overflow: hidden;
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font-weight: var(--ds-w-heavy);
		box-shadow: var(--ds-sh-hard, 3px 4px 0 var(--sk-soft));
	}
	img,
	video {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
</style>
