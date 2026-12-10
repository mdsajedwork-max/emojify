<!-- Emojify hero carousel. Phone: edge to edge, one slide per screen, square corners. Wider: slides peek, arrows show.
     ai: the slides are today's AI picks, marked by the AI icon in each slide's top-right corner. -->
<script lang="ts">
	
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import { Carousel } from '#lib/app/carousel.svelte.js';
	import type { Title } from '#lib/server/tmdb.js';

	let { items, label = 'Trending this week', ai = false }: { items: Title[]; label?: string; ai?: boolean } = $props();

	const c = new Carousel(() => items.length);
	const KIND_ICON = { Movie: 'movies', TV: 'tv', Anime: 'anime', Cartoon: 'palette' } as const;
</script>

<section class="hero" aria-roledescription="carousel" aria-label={label} onpointerdown={c.stop} onfocusin={c.stop}>
	<div class="track" bind:this={c.track} onscroll={c.onscroll}>
		{#each items as t, i (t.type + t.id)}
			<a
				class="slide"
				href="/title/{t.type}/{t.id}"
				data-sveltekit-preload-data="tap"
				aria-roledescription="slide"
				aria-label="{i + 1} of {items.length}: {t.name}"
			>
				<ProgressiveImg src={t.backdrop} loading={i < 2 ? 'eager' : 'lazy'} />
				<span class="badge"><PaperIcon name={KIND_ICON[t.kind]} size={14} />{t.kind}</span>
				{#if ai}<span class="ai" title="Picked by AI for you"><PaperIcon name="ai" size={14} /><span class="ds-sr">Picked by AI</span></span>{/if}
				<div class="info">
					<h2>{t.name}</h2>
					<p>
						{#if t.year}<span>{t.year}</span>{/if}
						{#if t.rating}<span class="rate"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.3l-5.7 3 1.2-6.4-4.7-4.4 6.4-.8z" /></svg> {t.rating}</span>{/if}
					</p>
				</div>
			</a>
		{/each}
	</div>

	<div class="controls">
		<button class="arrow" aria-label="Previous" onclick={() => (c.stop(), c.go(c.index - 1))}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
		<div class="dots" role="tablist" aria-label="Choose slide">
			{#each items as t, i (t.type + t.id)}
				<button
					class="dot"
					role="tab"
					aria-selected={i === c.index}
					aria-label="Slide {i + 1}"
					onclick={() => (c.stop(), c.go(i))}
				></button>
			{/each}
		</div>
		<button class="arrow" aria-label="Next" onclick={() => (c.stop(), c.go(c.index + 1))}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
	</div>
</section>

<style>
	/* phone first: full bleed, one slide per screen, flush under the top bar (cancels main's top padding) */
	.hero {
		margin-top: calc(-1 * var(--ds-s6));
	}
	.track {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 100%;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
		margin-inline: calc(-1 * var(--ds-gutter));
	}
	.track::-webkit-scrollbar {
		display: none;
	}

	.slide {
		position: relative;
		display: block;
		aspect-ratio: 16 / 10;
		overflow: hidden;
		scroll-snap-align: start;
		color: #fff;
		text-decoration: none;
		background: var(--sk-track);
		touch-action: pan-x pan-y;
	}
	.badge,
	.ai {
		position: absolute;
		top: var(--ds-s3);
	}
	/* the type tag: quiet, so the title leads */
	.badge {
		left: var(--ds-s3);
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 22px;
		padding: 0 8px 0 6px;
		background: rgb(0 0 0 / 0.4);
		color: #fff;
		font: var(--ds-t-label);
		border-radius: var(--ds-r-pill);
		-webkit-backdrop-filter: blur(8px);
		backdrop-filter: blur(8px);
	}
	/* same height and style as the type tag, so the two line up across the top */
	.ai {
		right: var(--ds-s3);
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		background: rgb(0 0 0 / 0.4);
		border-radius: var(--ds-r-pill);
		-webkit-backdrop-filter: blur(8px);
		backdrop-filter: blur(8px);
	}
	/* bottom of the slide blurs gradually, starting 16px above the title, so the text reads on any image */
	.info {
		position: absolute;
		inset: auto 0 0 0;
		padding: var(--ds-s4) var(--ds-s4) var(--ds-s3);
		background: linear-gradient(transparent, rgb(0 0 0 / 0.55));
		isolation: isolate;
	}
	.info::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		-webkit-backdrop-filter: blur(16px);
		backdrop-filter: blur(16px);
		-webkit-mask-image: linear-gradient(transparent, #000 70%);
		mask-image: linear-gradient(transparent, #000 70%);
	}
	h2 {
		margin: 0;
		color: inherit;
		font: 600 22px/28px var(--ds-font);
		letter-spacing: -0.02em;
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.info p {
		display: flex;
		gap: var(--ds-s3);
		margin: var(--ds-s1) 0 0;
		font: 400 13px/18px var(--ds-font);
		opacity: 0.85;
	}
	.rate {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		color: var(--ds-sun);
	}

	.controls {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--ds-s3);
		margin-top: var(--ds-s3);
	}
	.arrow {
		display: none;
	}
	.dots {
		display: flex;
		gap: 6px;
	}
	.dot {
		width: 8px;
		height: 8px;
		padding: 0;
		border: 0;
		border-radius: var(--ds-r-pill);
		background: var(--sk-soft);
		box-shadow: none;
		transition: width 0.18s ease;
	}
	.dot[aria-selected='true'] {
		width: 22px;
		background: var(--sk-acc);
	}

	/* wider: back inside the page column, the next slide peeks, arrows */
	@media (min-width: 768px) {
		.hero {
			margin-top: 0;
		}
		.track {
			grid-auto-columns: 88%;
			gap: var(--ds-s4);
			margin-inline: 0;
		}
	}
	@media (min-width: 900px) {
		.track {
			grid-auto-columns: 72%;
		}
		.arrow {
			display: grid;
			place-items: center;
			width: 40px;
			height: 40px;
			padding: 0;
			border-radius: var(--ds-r-pill);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.track {
			scroll-behavior: auto;
		}
		.dot {
			transition: none;
		}
	}
</style>
