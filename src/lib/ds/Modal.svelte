<!-- A sheet or dialog panel over a backdrop; focus moves in on open and back to the opener on close. -->
<script lang="ts">
	import { tick, type Snippet } from 'svelte';

	let {
		open = $bindable(false),
		title,
		sheet = false,
		overlay = false,
		children
	}: {
		open?: boolean;
		title: string;
		/** long content: the panel scrolls inside (title stays put); full screen with a Back button on phones */
		sheet?: boolean;
		/** sheet only (Emojify): the header floats see-through over the top of the content (e.g. a photo backdrop), turning solid once scrolled */
		overlay?: boolean;
		children: Snippet;
	} = $props();

	const FOCUSABLE =
		':is(a[href], button, input, select, textarea, [tabindex]):not([disabled], [tabindex="-1"])';
	const id = `modal-${Math.random().toString(36).slice(2, 8)}`;

	let shown = $state(false);
	let scrolled = $state(false);
	let panel = $state<HTMLElement>();
	let opener: HTMLElement | null = null;

	$effect(() => {
		if (open && !shown) {
			opener = document.activeElement as HTMLElement | null;
			shown = true;
			tick().then(() => {
				if (!panel) return;
				(panel.querySelector<HTMLElement>(FOCUSABLE) ?? panel).focus();
			});
		} else if (!open && shown && panel) {
			shown = false;
			opener?.focus();
		}
	});

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			open = false;
		}
		if (e.key !== 'Tab' || !panel) return;
		const f = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
		if (!f.length) return e.preventDefault();
		const first = f[0];
		const last = f[f.length - 1];
		const at = document.activeElement;
		if (e.shiftKey && (at === first || at === panel)) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && at === last) {
			e.preventDefault();
			first.focus();
		}
	}
</script>

{#if shown}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="back" class:sheet class:closing={!open} onclick={(e) => e.target === e.currentTarget && (open = false)}>
		<div
			bind:this={panel}
			class="panel"
			role="dialog"
			aria-modal="true"
			aria-labelledby={id}
			tabindex="-1"
			{onkeydown}
		>
			{#if sheet}
				<header class:overlay class:solid={scrolled}>
					<button type="button" class="home" aria-label="Back" onclick={() => (open = false)}>←</button>
					<h2 {id}>{title}</h2>
				</header>
				<div class="body" class:overlay onscroll={(e) => overlay && (scrolled = e.currentTarget.scrollTop > 48)}>{@render children()}</div>
			{:else}
				<h2 {id}>{title}</h2>
				{@render children()}
			{/if}
		</div>
	</div>
{/if}

<style>
	/* closing: taps already go through to the page */
	.back.closing {
		pointer-events: none;
	}
	.back {
		position: fixed;
		inset: 0;
		z-index: var(--ds-z-modal);
		display: grid;
		/* a fixed track, so the panel's width comes from the screen, not its contents (inputs have a wide built-in size) */
		grid-template-columns: minmax(0, 480px);
		/* safe: a panel taller than the screen starts at the top and the backdrop scrolls */
		place-content: safe center;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: var(--ds-gutter);
		background: rgb(29 26 74 / 0.35);
	}
	.panel {
		/* Tall panels scroll with the backdrop. */
		min-width: 0;
		padding: var(--ds-s5);
		background: var(--sk-card);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-lift);
	}
	.panel:focus {
		outline: none;
	}

	/* sheet: header fixed, content scrolls inside the panel */
	.sheet .panel {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - 2 * var(--ds-gutter));
		padding: 0;
		overflow: hidden;
	}
	.sheet header {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		padding: var(--ds-s4) var(--ds-s5);
		border-bottom: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
	}
	.sheet h2 {
		margin: 0;
	}
	.home {
		display: none;
		flex: none;
		width: 44px;
		height: 44px;
		padding: 0;
		border-radius: var(--ds-r-pill);
		font-size: 20px;
	}
	.sheet .body {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: var(--ds-s5);
	}
	/* phones: the whole screen, with a Back button */
	@media (max-width: 599px) {
		.sheet.back {
			grid-template-columns: 100%;
			padding: 0;
		}
		.sheet .panel {
			height: 100dvh;
			max-height: none;
			border: 0;
			border-radius: 0;
			box-shadow: none;
		}
		.sheet header {
			padding-top: calc(var(--ds-s3) + env(safe-area-inset-top));
		}
		.home {
			display: grid;
			place-items: center;
		}
		.sheet .body {
			flex: 1;
			padding-bottom: calc(var(--ds-s6) + env(safe-area-inset-bottom));
		}
	}

	/* Emojify: flat panel, soft scrim; on phones a bottom sheet that slides up */
	:global([data-theme='emojify']) .back {
		background: rgb(0 0 0 / 0.45);
		animation: emo-fade 0.2s ease;
	}
	:global([data-theme='emojify']) .panel {
		border: 0;
		border-radius: 20px;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .panel > h2,
	:global([data-theme='emojify']) .sheet header h2 {
		font-weight: 500;
		font-size: 17px;
		line-height: 22px;
		margin-bottom: var(--ds-s4);
	}
	:global([data-theme='emojify']) .sheet header h2 {
		margin: 0;
	}
	:global([data-theme='emojify']) .sheet header {
		border-bottom: 0;
	}
	/* the sheet's top row matches the app's top bar: 52px, a plain chevron Back */
	:global([data-theme='emojify']) .sheet header {
		gap: var(--ds-s1);
		min-height: calc(52px + env(safe-area-inset-top));
		padding: env(safe-area-inset-top) var(--ds-gutter) 0;
	}
	:global([data-theme='emojify']) .home {
		width: 40px;
		height: 40px;
		margin-left: -8px;
		border: 0;
		border-radius: 12px;
		background: none;
		box-shadow: none;
		font-size: 0;
		color: var(--sk-ink);
	}
	:global([data-theme='emojify']) .home {
		position: relative;
		color: transparent;
	}
	/* drawn on top of the hidden ← text, centred in the button */
	:global([data-theme='emojify']) .home::before {
		content: '';
		position: absolute;
		inset: 0;
		margin: auto;
		color: var(--sk-ink);
		width: 24px;
		height: 24px;
		background: var(--sk-ink);
		mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 18l-6-6 6-6'/%3E%3C/svg%3E") center / contain no-repeat;
	}
	:global([data-theme='emojify']) .home:active {
		background: var(--ds-fill);
	}
	:global([data-theme='emojify']) .sheet header h2 {
		font-weight: 600;
		font-size: 17px;
	}
	@media (max-width: 599px) {
		:global([data-theme='emojify']) .back:not(.sheet) {
			grid-template-columns: 100%;
			align-content: end;
			padding: 0;
		}
		:global([data-theme='emojify']) .back:not(.sheet) .panel {
			border-radius: 20px 20px 0 0;
			padding-bottom: calc(var(--ds-s5) + env(safe-area-inset-bottom));
			animation: emo-up 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		:global([data-theme='emojify']) .back:not(.sheet) .panel::before {
			content: '';
			display: block;
			width: 36px;
			height: 4px;
			margin: calc(-1 * var(--ds-s2)) auto var(--ds-s4);
			border-radius: 2px;
			background: var(--sk-track);
		}
		:global([data-theme='emojify']) .sheet .panel {
			border-radius: 0;
		}
	}
	@keyframes emo-fade {
		from {
			opacity: 0;
		}
	}
	@keyframes emo-up {
		from {
			translate: 0 100%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global([data-theme='emojify']) .back,
		:global([data-theme='emojify']) .panel {
			animation: none !important;
		}
	}

	/* overlay header: floats over the content's top; solid card colour once scrolled */
	:global([data-theme='emojify']) .sheet .panel {
		position: relative;
	}
	:global([data-theme='emojify']) .sheet header.overlay {
		position: absolute;
		inset: 0 0 auto 0;
		z-index: 2;
		color: #fff;
		background: transparent;
		transition: background 0.2s, color 0.2s;
	}
	:global([data-theme='emojify']) .sheet header.overlay .home::before {
		background: currentColor;
	}
	:global([data-theme='emojify']) .sheet header.overlay.solid {
		background: var(--sk-card);
		color: var(--sk-ink);
	}
	:global([data-theme='emojify']) .sheet .body.overlay {
		padding-top: 0;
	}
</style>
