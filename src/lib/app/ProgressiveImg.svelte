<!-- A TMDB picture that shows a tiny blurred copy of the same image (w92) at once, then sharpens to the full size once it
     has loaded. It fills its parent, which must be positioned and sized, so the swap moves nothing. A failed full image
     keeps the preview; a failed preview leaves the parent's background. Effects off or reduced motion: no fade. -->
<script lang="ts">
	let {
		src,
		alt = '',
		loading = 'lazy'
	}: { src: string | null | undefined; alt?: string; loading?: 'lazy' | 'eager' } = $props();

	// TMDB image URLs carry a size segment (/t/p/w342/…). w92 is the same picture, a few KB, from the same CDN.
	const preview = $derived(src?.replace(/\/t\/p\/[^/]+\//, '/t/p/w92/'));
	let sharp = $state(false);
	let previewFailed = $state(false);
	// a new picture starts again from its preview
	$effect(() => {
		src;
		sharp = false;
		previewFailed = false;
	});
</script>

{#if src}
	<span class="pi">
		{#if !previewFailed}
			<img class="pre" src={preview} alt="" aria-hidden="true" {loading} onerror={() => (previewFailed = true)} />
		{/if}
		<img class="full" class:on={sharp} {src} {alt} {loading} onload={() => (sharp = true)} />
	</span>
{/if}

<style>
	/* fills the positioned parent; the parent sets the size and clips */
	.pi {
		position: absolute;
		inset: 0;
		display: block;
		overflow: hidden;
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	/* scaled up a little so the blurred edge stays out of view */
	.pre {
		filter: blur(12px);
		transform: scale(1.1);
	}
	.full {
		opacity: 0;
		transition: opacity 0.3s ease;
	}
	.full.on {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.full {
			transition: none;
		}
	}
	:global(html[data-fx='off']) .full {
		transition: none;
	}
</style>
