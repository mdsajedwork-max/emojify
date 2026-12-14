<!-- Emojify logo: the 3D buddy bot (Mascot.svelte), over a still image of the same bot at rest (static/mascot/still.webp,
     rendered from Mascot) as the placeholder and fallback, so the swap doesn't show. The still sits exactly where the
     bot's canvas will (same zoom); the bot loads after first paint and fades in. It plays one expression on each page load and thinks while AI works. If 3D can't
     run, the still simply stays. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import type MascotT from '#lib/app/Mascot.svelte';
	import { botOut } from '#lib/mascot/out.svelte.js';
	// the idle bot: jumps up out of the top bar when it goes, drops back in from above when it's done
	let wasOut = $state(false);
	$effect(() => {
		if (botOut.out) wasOut = true;
	});

	let { size = 64, label = 'Emojify', animated: _ }: { size?: number; label?: string; animated?: boolean } = $props();
	const zoom = $derived(size * 1.38); // Mascot's ZOOM: its canvas is larger than the slot

	let Mascot = $state<typeof MascotT | null>(null);
	let bot = $state<MascotT>();
	let ready = $state(false);
	let failed = $state(false);

	onMount(() => {
		const go = () =>
			import('#lib/app/Mascot.svelte')
				.then((m) => (Mascot = m.default))
				.catch(() => (failed = true));
		if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1500 });
		else setTimeout(go, 300);
	});
	// every page after the first (the first plays once the bot is ready)
	afterNavigate(() => {
		if (ready) bot?.play();
	});
</script>

<span class="fit" class:ready class:away={botOut.out} class:land={wasOut && !botOut.out} data-logo style:--size="{size}px" style:--z="{zoom}px" style:--pull="{(size - zoom) / 2}px">
	<img class="flat" src="/mascot/still.webp" alt={label} width={zoom} height={zoom} />
	{#if Mascot && !failed}
		<span class="bot">
			<Mascot
				bind:this={bot}
				{size}
				onready={() => {
					ready = true;
					bot?.play();
				}}
				onfail={() => (failed = true)}
			/>
		</span>
	{/if}
</span>

<style>
	/* the idle bot is out of the top bar (IdleBot.svelte) */
	.away {
		animation: jump-out 0.4s cubic-bezier(0.3, 0, 0.7, 0.4) both;
	}
	.land {
		animation: land 0.55s cubic-bezier(0.3, 0, 0.3, 1) both;
	}
	@keyframes jump-out {
		25% {
			transform: translateY(4px) scale(1.08, 0.9);
		}
		to {
			transform: translateY(-160px);
			opacity: 0;
		}
	}
	@keyframes land {
		from {
			transform: translateY(-160px);
			opacity: 1;
		}
		65% {
			transform: translateY(0) scale(1.1, 0.88);
		}
		82% {
			transform: translateY(-6px) scale(0.97, 1.04);
		}
		to {
			transform: none;
		}
	}
	.fit {
		position: relative;
		display: inline-block;
		flex: none;
		width: var(--size);
		height: var(--size);
		/* the logo is artwork: same colors in light and dark (the theme flips ink and card in dark mode) */
		--sk-ink: #1a1a1a;
		--sk-card: #ffffff;
		--sk-soft: #d4d4d4;
	}
	.flat {
		display: block;
		width: var(--z);
		height: var(--z);
		margin: var(--pull);
		transition: opacity 0.25s;
	}
	.bot {
		position: absolute;
		inset: 0;
		opacity: 0;
		transition: opacity 0.25s;
	}
	.ready .bot {
		opacity: 1;
	}
	.ready .flat {
		opacity: 0;
	}
</style>
