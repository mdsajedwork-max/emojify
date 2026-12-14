<!-- The idle bot: after 7 s without any input, the logo bot leaves the top bar, rises from a random bottom corner, performs
     a random reference move (a famous movie / anime move from the expression library), then jumps down out of the bottom and lands back on the top bar from above.
     It repeats every 7 s while idle (a different move each time; only reference moves, never everyday ones); any
     input sends it back early. Never with reduced motion or while the tab is hidden. -->
<script lang="ts">
	import { tick } from 'svelte';
	import type MascotT from '#lib/app/Mascot.svelte';
	import { calm, prefs } from '#lib/ds/motion.svelte.js';
	import { REFERENCES, durationOf, FX, fxOf } from '#lib/mascot/index.js';
	import { botOut } from '#lib/mascot/out.svelte.js';

	// idle wait before each show: random, never under 7 s
	const wait = () => 7000 + Math.random() * 23000;
	const SIZE = 96;
	let Mascot = $state<typeof MascotT | null>(null);
	let bot = $state<MascotT>();
	let box = $state<HTMLElement>();
	let phase = $state<'off' | 'in' | 'play' | 'drop'>('off');
	let up = $state(false); // the 3D bot is loaded: jump in (before that it waits below the screen)
	let side = $state<'left' | 'right'>('right');
	let name = '';
	// effects playing now (beam, aura, armour...), from the move's fx list
	let fx = $state<{ id: number; name: string; dur: number }[]>([]);
	let fxT: number[] = [];
	const dir = $derived<1 | -1>(side === 'left' ? 1 : -1); // face the middle of the screen
	let idle = 0,
		done = 0;

	function start() {
		if (phase !== 'off') return;
		if (!prefs.bot || calm() || document.hidden || !REFERENCES.length) return void (idle = window.setTimeout(start, wait()));
		side = Math.random() < 0.5 ? 'left' : 'right';
		const pool = REFERENCES.length > 1 ? REFERENCES.filter((r) => r !== name) : REFERENCES;
		name = pool[Math.floor(Math.random() * pool.length)];
		import('#lib/app/Mascot.svelte')
			.then((m) => {
				Mascot = m.default;
				up = false;
				botOut.out = true; // the logo jumps up out of the top bar...
				phase = 'in'; // ...and the bot rises at the corner a moment later (see .idle's animation-delay)
			})
			.catch(() => (idle = window.setTimeout(start, wait())));
	}
	async function ready() {
		if (phase !== 'in') return;
		up = true;
		await tick();
		// play only once it has fully risen into view, or the start of the move happens off screen
		await Promise.all(box?.getAnimations().map((a) => a.finished.catch(() => {})) ?? []);
		if (phase !== 'in') return;
		phase = 'play';
		bot?.play(name);
		fxOf(name).forEach(([at, f, dur], id) =>
			fxT.push(
				window.setTimeout(() => (fx = [...fx, { id, name: f, dur }]), at * 1000),
				window.setTimeout(() => (fx = fx.filter((x) => x.id !== id)), (at + dur) * 1000 + 50)
			)
		);
		done = window.setTimeout(back, durationOf(name) * 1000 + 400);
	}
	// a little hop, then down out of the bottom; then the logo drops back onto the top bar from above
	function back() {
		if (phase === 'off' || phase === 'drop') return;
		clearTimeout(done);
		fxT.forEach(clearTimeout);
		fxT = [];
		fx = [];
		phase = 'drop';
		done = window.setTimeout(() => {
			phase = 'off';
			botOut.out = false;
			// still idle: the next show in another 7 s
			clearTimeout(idle);
			idle = window.setTimeout(start, wait());
		}, 500);
	}
	function poke() {
		clearTimeout(idle);
		idle = window.setTimeout(start, wait());
		if (phase === 'in' || phase === 'play') back();
	}

	$effect(() => {
		const ev = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
		ev.forEach((e) => addEventListener(e, poke, { passive: true }));
		idle = window.setTimeout(start, wait());
		return () => {
			ev.forEach((e) => removeEventListener(e, poke));
			clearTimeout(idle);
			clearTimeout(done);
			botOut.out = false;
		};
	});
</script>

{#if Mascot && phase !== 'off'}
	<div bind:this={box} class="idle {side}" class:up class:drop={phase === 'drop'} style:--size="{SIZE}px" aria-hidden="true">
		<Mascot bind:this={bot} size={SIZE} props onready={ready} onfail={() => ((phase = 'off'), (botOut.out = false), (idle = window.setTimeout(start, wait())))} />
		{#each fx as f (f.id)}
			{@const Fx = FX[f.name]}
			{#if Fx}<Fx dur={f.dur} {dir} />{/if}
		{/each}
	</div>
{/if}

<style>
	.idle {
		position: fixed;
		/* above the bottom nav */
		bottom: calc(76px + env(safe-area-inset-bottom));
		z-index: var(--ds-z-nav);
		width: var(--size);
		height: var(--size);
		pointer-events: none;
		/* waits below the screen until the 3D bot has loaded */
		transform: translateY(calc(100% + 140px));
		/* the bot is artwork: same colours in light and dark */
		--sk-ink: #1a1a1a;
		--sk-card: #ffffff;
		--sk-soft: #d4d4d4;
	}
	.left {
		left: var(--ds-gutter, 16px);
	}
	.right {
		right: var(--ds-gutter, 16px);
	}
	.idle.drop {
		animation: drop 0.5s cubic-bezier(0.5, -0.4, 0.8, 0.6) both;
	}
	@keyframes drop {
		30% {
			transform: translateY(-24px);
		}
		to {
			transform: translateY(calc(100% + 140px));
		}
	}
	/* jumps up in from below: arcs past its spot, lands with a squash, settles */
	.up {
		transform: none;
		transform-origin: 50% 100%;
		animation: jump-in 0.7s 0.15s both;
	}
	@keyframes jump-in {
		from {
			transform: translateY(calc(100% + 140px)) scale(0.9, 1.15);
			animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);
		}
		55% {
			transform: translateY(-46px) scale(0.95, 1.07);
			animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.5);
		}
		78% {
			transform: translateY(0) scale(1.14, 0.84);
			animation-timing-function: ease-out;
		}
		90% {
			transform: translateY(-5px) scale(0.97, 1.04);
		}
		to {
			transform: none;
		}
	}
	@media (min-width: 900px) {
		.idle {
			bottom: var(--ds-s6, 32px);
		}
	}
</style>
