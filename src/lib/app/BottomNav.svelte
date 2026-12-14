<!-- Emojify bottom nav: icons only (24px); the tab you're on shows its label beside the icon. AI picks is the AI orb:
     grey and still like the other icons, in colour and moving when it's the tab you're on. -->
<script lang="ts">
	import NavIcon from '#lib/app/NavIcon.svelte';
	import AiOrbGif from '#lib/app/AiOrbGif.svelte';
	import { bottomNav, links } from '#lib/app/bottomnav.svelte.js';

	let { hidden = false }: { hidden?: boolean } = $props();
	const { taps, go, isOn } = bottomNav();
</script>

<nav aria-label="Main" class:hidden inert={hidden}>
	{#each links as { href, label, icon } (href)}
		{@const on = isOn(href)}
		<a {href} aria-current={on ? 'page' : undefined} onclick={(e) => go(e, href)}>
			<span class="ic">{#if icon === 'ai'}<AiOrbGif size={30} still={!on} />{:else}{#key taps[href]}<NavIcon name={icon} play={!!taps[href]} size={24} />{/key}{/if}</span>
			<span class={on ? 'label' : 'ds-sr'}>{label}</span>
		</a>
	{/each}
</nav>

<style>
	/* phone first: a bar pinned to the bottom edge, above the home indicator */
	nav {
		position: fixed;
		inset: auto 0 0 0;
		/* one below the top bar, so a modal opened from the top bar covers it */
		z-index: calc(var(--ds-z-nav) - 1);
		/* equal columns: a label appearing on one tab never moves the other icons */
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		align-items: center;
		padding: var(--ds-s2) var(--ds-s4) calc(var(--ds-s2) + var(--safe-bottom));
		/* the gesture-bar strip (Android app) fades from the nav into the page background at the very bottom */
		background: linear-gradient(to top, var(--ds-bg), var(--sk-card) var(--safe-bottom));
		border-top: var(--sk-bw) solid var(--sk-soft);
		transition: translate 0.2s ease;
	}
	/* detail pages: slid away, not unmounted, so it never flickers in and out */
	nav.hidden {
		translate: 0 110%;
		pointer-events: none;
	}
	a {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		min-width: 48px;
		min-height: 44px;
		justify-content: center;
		padding: 0 var(--ds-s3);
		color: var(--sk-ink);
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		text-decoration: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
	}
	.ic {
		display: grid;
		place-items: center;
		filter: grayscale(1) opacity(0.55);
		transition:
			filter 0.18s,
			scale 0.18s ease;
	}
	a:active .ic {
		scale: 0.88;
	}
	a[aria-current='page'] .ic {
		filter: none;
	}
	.label {
		white-space: nowrap;
	}

	/* laptop: the same nav as a floating dock */
	@media (min-width: 900px) {
		nav {
			left: 50%;
			right: auto;
			bottom: var(--ds-s5);
			translate: -50% 0;
			gap: var(--ds-s2);
			padding: var(--ds-s2);
			border: var(--sk-bw) solid var(--sk-soft);
			border-radius: var(--ds-r-pill);
			box-shadow: var(--ds-sh-lift);
		}
		nav.hidden {
			translate: -50% calc(100% + var(--ds-s6));
		}
		a:hover:not([aria-current='page']) .ic {
			filter: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		nav,
		.ic {
			transition: none;
		}
	}
</style>
