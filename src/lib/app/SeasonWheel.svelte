<!-- Season picker: tap = the native dropdown; press and hold (or drag) = a 3D wheel around the box.
     Nearer options are clearer; farther ones fade and tilt away. Release picks the one in the box. -->
<script lang="ts">
	let { options, value = $bindable(), label = 'Season' }: { options: { value: number; label: string }[]; value: number | null; label?: string } = $props();

	const ROW = 48; // px between options
	const SHOW = 4; // options visible each side
	const HOLD = 280; // ms

	let box = $state<HTMLElement>();
	let select = $state<HTMLSelectElement>();
	let open = $state(false);
	let pos = $state(0); // fractional index under the box
	let rect = $state<DOMRect>();

	const at = $derived(Math.max(0, options.findIndex((o) => o.value === value)));
	const current = $derived(options[at]?.label ?? '');

	let timer = 0;
	let startY = 0;
	let startPos = 0;
	let wheel = false;

	function start() {
		wheel = true;
		rect = box?.getBoundingClientRect();
		pos = startPos = at;
		open = true;
		navigator.vibrate?.(8);
	}
	function down(e: PointerEvent) {
		if (e.button !== 0) return;
		wheel = false;
		startY = e.clientY;
		box?.setPointerCapture(e.pointerId);
		timer = window.setTimeout(start, HOLD);
	}
	function move(e: PointerEvent) {
		const dy = e.clientY - startY;
		if (!wheel && Math.abs(dy) > 8) {
			clearTimeout(timer);
			start();
		}
		if (wheel) pos = Math.min(options.length - 1, Math.max(0, startPos - dy / ROW));
	}
	function up() {
		clearTimeout(timer);
		if (!wheel) {
			// a plain tap: the native dropdown
			try {
				select?.showPicker();
			} catch {
				select?.focus();
			}
			return;
		}
		const o = options[Math.round(pos)];
		if (o) value = o.value;
		open = false;
	}
	// keyboard: arrows step through seasons, Enter/Space opens the dropdown
	function key(e: KeyboardEvent) {
		const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (step) {
			e.preventDefault();
			const o = options[Math.min(options.length - 1, Math.max(0, at + step))];
			if (o) value = o.value;
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			try {
				select?.showPicker();
			} catch {
				/* not supported: arrows still work */
			}
		}
	}
	function cancel() {
		clearTimeout(timer);
		open = false;
	}
</script>

<span class="wrap">
	<button
		bind:this={box}
		type="button"
		class="box"
		class:held={open}
		aria-label="{label}: {current}"
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={cancel}
		onkeydown={key}
		oncontextmenu={(e) => e.preventDefault()}
	>
		<span class="cur" class:hide={open}>{current}</span>
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M8 9l4-4 4 4M8 15l4 4 4-4" /></svg>
	</button>
	<!-- the native dropdown for taps and keyboard; sits under the button -->
	<select bind:this={select} bind:value tabindex="-1" aria-hidden="true">
		{#each options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
	</select>
</span>

{#if open && rect}
	<div class="drum" aria-hidden="true" style:left="{rect.left}px" style:top="{rect.top + rect.height / 2}px" style:width="{rect.width}px">
		{#each options as o, i (o.value)}
			{@const d = i - pos}
			{#if Math.abs(d) < SHOW + 0.5}
				<span
					class="opt"
					class:mid={Math.abs(d) < 0.5}
					style:transform="translateY({d * ROW}px) rotateX({-d * 18}deg) translateZ({-Math.abs(d) * 24}px)"
					style:opacity={Math.max(0, 1 - Math.abs(d) * 0.28) * (Math.abs(d) < 0.5 ? 1 : 0.55)}
				>{o.label}</span>
			{/if}
		{/each}
	</div>
{/if}

<style>
	.wrap {
		position: relative;
		display: inline-flex;
	}
	.box {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		gap: var(--ds-s2);
		min-height: 40px;
		padding: 0 var(--ds-s3);
		border: 0;
		border-radius: 12px;
		background: var(--ds-fill);
		box-shadow: none;
		color: var(--sk-ink);
		font-weight: 500;
		font-size: 14px;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	.box.held {
		z-index: calc(var(--ds-z-modal) + 1);
		background: var(--sk-card);
		box-shadow: inset 0 0 0 1.5px var(--sk-pri);
	}
	.cur.hide {
		visibility: hidden;
	}
	select {
		position: absolute;
		inset: 0;
		opacity: 0;
		pointer-events: none;
	}
	.drum {
		position: fixed;
		z-index: calc(var(--ds-z-modal) + 2);
		height: 0;
		perspective: 400px;
		pointer-events: none;
	}
	.opt {
		position: absolute;
		left: 0;
		right: 0;
		top: -12px;
		height: 24px;
		padding-left: var(--ds-s3);
		line-height: 24px;
		white-space: nowrap;
		font-weight: 500;
		font-size: 14px;
		color: var(--sk-ink);
		transform-origin: center;
		backface-visibility: hidden;
	}
	.opt:not(.mid) {
		text-shadow: 0 0 6px var(--ds-bg);
	}
</style>
