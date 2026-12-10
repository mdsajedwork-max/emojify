<!-- Pick one emoji: a row of quick picks, plus a field to type any emoji (opens the phone's emoji keyboard). -->
<script lang="ts">
	import { oneEmoji, FOLDER_EMOJI } from '#lib/list.svelte.js';

	let { value = $bindable(FOLDER_EMOJI), label = 'Emoji', disabled = false }: { value?: string; label?: string; disabled?: boolean } = $props();

	const PRESETS = ['📁', '🍿', '❤️', '😂', '😱', '👻', '🔥', '⭐', '🌙', '🤯', '😭', '🎉', '🍕', '🚀', '🐉', '🎄', '👨‍👩‍👧', '💤'];
	const custom = $derived(!PRESETS.includes(value));

	function typed(e: Event & { currentTarget: HTMLInputElement }) {
		const v = e.currentTarget.value;
		if (!v.trim()) return;
		const got = oneEmoji(v);
		if (got === FOLDER_EMOJI && !v.includes(FOLDER_EMOJI)) {
			e.currentTarget.value = ''; // not an emoji
			return;
		}
		value = e.currentTarget.value = got; // keep just the one emoji
	}
</script>

<div class="pick" role="radiogroup" aria-label={label}>
	{#each PRESETS as e (e)}
		<button type="button" role="radio" aria-checked={value === e} aria-label={e} {disabled} onclick={() => (value = e)}>{e}</button>
	{/each}
	<input
		class:on={custom}
		type="text"
		inputmode="text"
		value={custom ? value : ''}
		oninput={typed}
		{disabled}
		placeholder="Any"
		aria-label="Or type any emoji"
		autocomplete="off"
		enterkeyhint="done"
	/>
</div>

<style>
	.pick {
		display: flex;
		gap: var(--ds-s2);
		margin: 0 calc(-1 * var(--ds-s1));
		padding: 2px var(--ds-s1) 8px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	button,
	input {
		flex: none;
		width: 44px;
		height: 44px;
		padding: 0;
		font-size: 22px;
		line-height: 1;
		text-align: center;
		border: var(--ds-bw-sm, 2.4px) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		background: var(--sk-card);
		box-shadow: var(--ds-sh-hard, 2px 3px 0 var(--sk-soft));
		touch-action: manipulation;
	}
	button[aria-checked='true'],
	input.on {
		background: var(--sk-acc);
		box-shadow: var(--ds-sh-hard, 2px 3px 0 var(--sk-ink));
	}
	:disabled {
		opacity: 0.45;
	}
	input {
		width: 64px;
		color: var(--sk-ink);
		font-size: 16px; /* no iOS zoom on focus */
	}
	input.on {
		font-size: 22px;
	}
</style>
