<!-- Emojify switch: flat track, white knob, yellow when on; a plain ease, no bounce. -->
<script lang="ts">
	// A switch: a native checkbox with role="switch", so Space and screen readers work with no script.
	// The visible text sits beside it in the row; `label` is its accessible name.
	let {
		checked = $bindable(false),
		onchange,
		label,
		...rest
	}: { checked?: boolean; onchange?: (checked: boolean) => void; label?: string } & Record<string, unknown> = $props();
</script>

<label class="switch">
	<input
		type="checkbox"
		role="switch"
		aria-label={label}
		{...rest}
		{checked}
		onchange={(e) => ((checked = e.currentTarget.checked), onchange?.(checked))}
	/>
	<span class="track" aria-hidden="true"></span>
</label>

<style>
	.switch {
		position: relative;
		display: inline-block;
		flex: none;
		width: 48px;
		height: 28px;
		cursor: pointer;
	}
	.switch input {
		/* covers the switch: clicks and Tab/Space go to the real checkbox */
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: inherit;
	}
	.track {
		position: absolute;
		inset: 0;
		border-radius: var(--ds-r-pill);
		background: var(--sk-track);
		transition: background-color 0.2s ease;
	}
	.track::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: #fff;
		transition: transform 0.2s ease;
	}
	.switch input:checked + .track {
		background: var(--sk-pri);
	}
	.switch input:checked + .track::after {
		transform: translateX(20px);
	}
	.switch input:focus-visible + .track {
		outline: var(--ds-focus);
		outline-offset: 3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.track,
		.track::after {
			transition: none;
		}
	}
</style>
