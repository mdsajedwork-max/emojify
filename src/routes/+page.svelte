<script lang="ts">
	import { goto } from '$app/navigation';
	import { session, signInWithGoogle, redirect } from '#lib/firebase.svelte.js';
	import { Logo, toast } from '#lib/ds/index.js';

	// Emojify backdrop: trending posters in tilted rows, alternating direction
	let posters = $state<string[]>([]);
	$effect(() => {
		if (posters.length) return;
		// show only once the images are decoded, so the wall never appears as a black block
		const show = (p: string[]) =>
			Promise.allSettled(p.map((src) => Object.assign(new Image(), { src }).decode())).then(() => (posters = p));
		fetch('/api/posters')
			.then((r) => (r.ok ? r.json() : []))
			.then((p: string[]) => { if (p.length) show(p); })
			.catch(() => {});
	});
	const ROWS = 8;
	const row = (i: number) => {
		const k = (i * 5) % Math.max(posters.length, 1);
		const r = [...posters.slice(k), ...posters.slice(0, k)];
		return [...r, ...r, ...r, ...r]; // 4 copies: slide one copy (-25%) so both ends stay off screen
	};

	let busy = $state(false);
	let btn = $state<HTMLElement>();

	// Signed in already (or just now): go straight to the app.
	$effect(() => {
		if (session.user) goto('/home');
	});
	// signed in last time on this device: the boot skeleton stays up (app.html) until the session is known, so a
	// signed-in person never sees this screen. Nobody signed in after all: drop the skeleton and show it.
	const hinted = (() => {
		try {
			return localStorage.getItem('emojify:in') === '1';
		} catch {
			return false;
		}
	})();
	const show = $derived(!hinted || (session.ready && !session.user));
	$effect(() => {
		if (session.ready && !session.user) document.documentElement.classList.remove('booting');
	});

	// a failed redirect sign-in (popup was blocked) reports here
	$effect(() => {
		if (!redirect.error) return;
		toast(redirect.error, { tone: 'danger' });
		redirect.error = null;
	});

	async function signIn() {
		if (busy) return;
		busy = true;
		const message = await signInWithGoogle();
		busy = false;
		if (message) {
			toast(message, { tone: message === 'Sign-in cancelled.' ? 'info' : 'danger' });
		}
	}

	const floaters = ['🍿', '🎬', '😂', '📺', '🍥', '😱'];
</script>

<svelte:head><title>Sign in · Emojify</title></svelte:head>

{#snippet brand()}
	<h1>Emojify</h1>
	<p class="tag">Movies, TV, cartoons &amp; anime.<br />Rated the way you feel.</p>
{/snippet}

{#if show}
{#if posters.length}
	<div class="wall" aria-hidden="true">
		<div class="tilt">
			{#each { length: ROWS } as _, i (i)}
				<div class="row" class:rev={i % 2} style="--d:{50 + i * 7}s">
					{#each row(i) as src, j (j)}<img {src} alt="" />{/each}
				</div>
			{/each}
		</div>
	</div>
{/if}

<div class="login">
	<section class="hero">
		<div class="floaters" aria-hidden="true">
			{#each floaters as e, i (e)}<span style="--i:{i}">{e}</span>{/each}
		</div>
		<Logo size={112} />
	</section>

	<section class="card">
		{@render brand()}

		{#if !session.ready}
			<div class="google skeleton" aria-busy="true">Loading…</div>
		{:else}
			<button bind:this={btn} class="google" onclick={signIn} disabled={busy}>
				<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
					<path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
					<path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
					<path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
					<path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
				</svg>
				{busy ? 'Signing in…' : 'Continue with Google'}
			</button>
		{/if}

	</section>
</div>
{/if}

<style>
	/* Mobile first: one column, fills the screen. */
	.login {
		display: grid;
		gap: var(--ds-s6);
		align-content: center;
		min-height: calc(100dvh - 2 * var(--ds-s6));
	}
	.hero {
		position: relative;
		display: grid;
		justify-items: center;
		text-align: center;
	}
	h1 {
		font: var(--ds-t-display);
		margin: var(--ds-s3) 0 var(--ds-s2);
	}
	.tag {
		font: var(--ds-t-h2);
		font-weight: 600;
		color: var(--sk-dim);
		margin: 0;
	}

	.floaters span {
		position: absolute;
		font-size: 28px;
		/* spread around the logo */
		left: calc(50% + cos(calc(180deg + var(--i) * 36deg)) * 120px - 14px);
		top: calc(64px + sin(calc(180deg + var(--i) * 36deg)) * 72px - 14px);
		animation: bob 3.2s ease-in-out infinite;
		animation-delay: calc(var(--i) * -0.5s);
		pointer-events: none;
	}
	@keyframes bob {
		50% {
			translate: 0 -8px;
			rotate: 8deg;
		}
	}

	.card {
		background: var(--sk-card);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--sk-sh);
		padding: var(--ds-s5);
	}

	.google {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--ds-s3);
		width: 100%;
		min-height: 56px;
		margin-top: var(--ds-s4);
		padding: var(--ds-s3) var(--ds-s4);
		background: var(--sk-card);
		color: var(--sk-ink);
		font: var(--ds-t-body);
		font-weight: var(--ds-w-heavy);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--sk-sh);
		touch-action: manipulation;
		transition:
			box-shadow 0.12s,
			translate 0.12s;
	}
	button.google:hover:not(:disabled) {
		box-shadow: var(--ds-sh-lift);
	}
	button.google:active:not(:disabled) {
		box-shadow: var(--ds-sh-press);
		translate: 4px 5px;
	}
	.skeleton {
		color: var(--sk-dim);
		border-style: dashed;
		box-shadow: none;
	}

	/* Laptop: hero left, card right. */
	@media (min-width: 900px) {
		.login {
			grid-template-columns: 1.2fr 1fr;
			align-items: center;
			gap: var(--ds-s8);
		}
		.hero {
			justify-items: start;
			text-align: left;
		}
		.floaters span {
			left: calc(56px + cos(calc(180deg + var(--i) * 36deg)) * 130px - 14px);
		}
		h1 {
			font-size: 56px;
		}
		.card {
			padding: var(--ds-s6);
		}
	}

	/* Emojify: hero in the top half, a flat sheet pinned to the bottom edge. */
	:global([data-theme='emojify']) .login {
		display: block;
		min-height: 0;
	}
	:global([data-theme='emojify']) .hero {
		display: grid;
		place-content: center;
		justify-items: center;
		text-align: center;
		height: calc(50vh - var(--ds-s6));
	}
	/* poster wall behind the top half, tinted dark for contrast */
	.wall {
		position: fixed;
		inset: 0;
		overflow: hidden;
		z-index: 0;
		animation: wall-in 0.6s ease both;
	}
	@keyframes wall-in {
		from {
			opacity: 0;
		}
	}
	.wall::after {
		content: '';
		position: absolute;
		inset: 0;
		background: rgb(0 0 0 / 0.62);
	}
	.tilt {
		position: absolute;
		left: 50%;
		top: 50%;
		translate: -50% -50%;
		rotate: -15deg;
		display: grid;
	}
	.row {
		display: flex;
		width: max-content;
		animation: slide var(--d) linear infinite;
	}
	.row.rev {
		animation-direction: reverse;
	}
	.row img {
		display: block;
		width: 110px;
		height: 165px;
		object-fit: cover;
	}
	@keyframes slide {
		to {
			translate: -25% 0;
		}
	}
	:global([data-theme='emojify']) .hero {
		position: relative;
		z-index: 1;
		color: #fff;
	}
	:global([data-theme='emojify']) .login {
		position: relative;
	}

	/* emoji orbit the logo in 3D: a tilted ring; near side bigger and in front, far side small and behind */
	@property --a {
		syntax: '<angle>';
		inherits: false;
		initial-value: 0deg;
	}
	@property --t {
		syntax: '<angle>';
		inherits: false;
		initial-value: 0deg;
	}
	:global([data-theme='emojify']) .floaters {
		position: absolute;
		left: 50%;
		top: 50%;
	}
	:global([data-theme='emojify']) .hero :global(> :not(.floaters)) {
		position: relative;
		z-index: 1;
	}
	:global([data-theme='emojify']) .floaters span {
		/* ring point (cos a * 120, sin a * 36), tilted by --t */
		left: calc(cos(var(--a)) * 120px * cos(var(--t)) - sin(var(--a)) * 36px * sin(var(--t)) - 14px);
		top: calc(cos(var(--a)) * 120px * sin(var(--t)) + sin(var(--a)) * 36px * cos(var(--t)) - 14px);
		scale: calc(0.8 + sin(var(--a)) * 0.35);
		opacity: calc(0.75 + sin(var(--a)) * 0.25);
		z-index: calc(sin(var(--a)) * 2 + 1);
		rotate: none;
		translate: none;
		animation:
			orbit 12s linear infinite,
			tilt 18s ease-in-out infinite;
		animation-delay: calc(var(--i) * -2s), 0s;
	}
	@keyframes orbit {
		to {
			--a: 360deg;
		}
	}
	@keyframes tilt {
		0%, 100% { --t: 0deg; }
		30% { --t: 28deg; }
		65% { --t: -22deg; }
	}
	:global([data-theme='emojify']) .card {
		text-align: center;
	}
	/* text centred in the space above, CTA pinned to the bottom */
	:global([data-theme='emojify']) .card h1 {
		margin: auto auto var(--ds-s2);
	}
	:global([data-theme='emojify']) .card .tag {
		margin-bottom: auto;
	}
	:global([data-theme='emojify']) .card .google {
		margin-top: var(--ds-s6);
	}
	:global([data-theme='emojify']) .tag {
		font: var(--ds-t-body);
	}
	:global([data-theme='emojify']) .card {
		position: fixed;
		inset: auto 0 0 0;
		min-height: 50vh;
		display: flex;
		flex-direction: column;
		justify-content: center;
		border: 0;
		border-radius: 16px 16px 0 0;
		box-shadow: none;
		/* frosted: the poster wall shows through, blurred */
		background: color-mix(in srgb, var(--sk-card) 86%, transparent);
		backdrop-filter: blur(24px) saturate(1.4);
		-webkit-backdrop-filter: blur(24px) saturate(1.4);
		z-index: 1;
		padding: var(--ds-s6) var(--ds-gutter) calc(var(--ds-s6) + env(safe-area-inset-bottom));
	}
	:global([data-theme='emojify']) .card > * {
		width: 100%;
		max-width: 420px;
		margin-inline: auto;
	}
	:global([data-theme='emojify']) .google {
		border: 0;
		box-shadow: none;
		background: var(--sk-pri);
		color: #1a1a1a;
		border-radius: 12px;
		font-weight: 500;
		translate: none;
	}
	:global([data-theme='emojify']) .skeleton {
		background: var(--ds-fill);
		color: var(--sk-dim);
	}
	@media (min-width: 900px) {
		/* PC: hero on the left half, frosted panel on the right half */
		:global([data-theme='emojify']) .hero {
			justify-items: center;
			text-align: center;
			position: fixed;
			inset: 0 auto 0 0;
			width: 50vw;
			height: 100vh;
		}
		:global([data-theme='emojify']) .card {
			inset: 0 0 0 auto;
			width: 50%;
			min-height: 0;
			border-radius: 16px 0 0 16px;
			padding: var(--ds-s8) var(--ds-s8) calc(var(--ds-s8) + env(safe-area-inset-bottom));
		}
		:global([data-theme='emojify']) h1 {
			font: var(--ds-t-display);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.row {
			animation: none;
		}
		.floaters span {
			animation: none;
		}
		.google {
			transition: none;
		}
	}
</style>
