<!-- Emojify search section: search field + Filters button (hidden when no genres are passed, e.g. on Home).
     Flat: filled surfaces, no borders or shadows. Behavior is shared (app/filterbar.svelte.ts). -->
<script lang="ts">
	import { Modal } from '#lib/ds/index.js';
	import Search from '#lib/app/Search.svelte';
	import PaperIcon, { genreIcon } from '#lib/app/PaperIcon.svelte';
	import { FilterSheet, type Filters } from '#lib/app/filterbar.svelte.js';

	let {
		filters,
		genres = [],
		sorts = {},
		kind,
		noun,
		placeholder
	}: {
		filters: Filters;
		genres?: { id: number; name: string }[];
		sorts?: Record<string, string>;
		kind: 'all' | 'movies' | 'tv' | 'anime';
		noun: string;
		placeholder: string;
	} = $props();

	const fs = new FilterSheet(() => filters);
</script>

<div class="bar">
	<Search {kind} {noun} {placeholder} />
	{#if genres.length}
		<button type="button" class="filter" class:on={fs.count > 0} onclick={fs.show} aria-label="Filters{fs.count ? `, ${fs.count} on` : ''}">
			<PaperIcon name="filter" />
			<span class="flabel">Filters</span>
			{#if fs.count}<span class="badge" aria-hidden="true">{fs.count}</span>{/if}
		</button>
	{/if}
</div>

<Modal bind:open={fs.open} title="Filters">
	<div class="sheet">
		<fieldset>
			<legend>Sort by</legend>
			<div class="chips">
				{#each Object.entries(sorts) as [key, label] (key)}
					<button type="button" class="chip" aria-pressed={fs.sort === key} onclick={() => (fs.sort = key)}>{label}</button>
				{/each}
			</div>
		</fieldset>

		<fieldset>
			<legend>Genres <span class="ds-dim ds-small">any of</span></legend>
			<div class="chips scroll">
				{#each genres as g (g.id)}
					<button type="button" class="chip" aria-pressed={fs.pick.includes(g.id)} onclick={() => fs.toggle(g.id)}><PaperIcon name={genreIcon(g.name)} size={18} /> {g.name}</button>
				{/each}
			</div>
		</fieldset>

		<label class="year">
			<span>Year</span>
			<input type="number" inputmode="numeric" min="1900" max={fs.thisYear + 2} placeholder="Any" bind:value={fs.year} />
		</label>
	</div>

	<div class="actions">
		<button type="button" onclick={fs.reset}>Reset</button>
		<button
			type="button"
			class="go"
			onclick={fs.submit}>Show results</button
		>
	</div>
</Modal>

<style>
	/* phone first */
	.bar {
		display: flex;
		gap: var(--ds-s2);
		margin-block: var(--ds-s4);
	}
	.filter {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--ds-s2);
		width: 44px;
		height: 44px;
		padding: 0;
		background: var(--ds-fill);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		touch-action: manipulation;
	}
	.flabel {
		display: none;
		font: var(--ds-t-body);
		font-weight: var(--ds-w-bold);
	}
	.filter.on {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.badge {
		position: absolute;
		top: -6px;
		right: -6px;
		display: grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		background: var(--sk-ink);
		color: var(--sk-card);
		font: var(--ds-t-label);
		border-radius: var(--ds-r-pill);
	}
	/* wider: the button gets its label */
	@media (min-width: 480px) {
		.filter {
			width: auto;
			padding: 0 var(--ds-s4);
		}
		.flabel {
			display: inline;
		}
	}

	.sheet {
		display: grid;
		gap: var(--ds-s5);
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: var(--ds-s2);
		font: var(--ds-t-h2);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
	}
	.scroll {
		max-height: 176px;
		overflow-y: auto;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 36px;
		padding: 0 14px;
		background: var(--ds-fill);
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-bold);
	}
	.chip[aria-pressed='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.year {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ds-s3);
		font: var(--ds-t-h2);
	}
	.year input {
		width: 120px;
		height: 44px;
		padding: 0 var(--ds-s3);
		border-radius: 12px;
		background: var(--sk-card);
		font: var(--ds-t-body);
		font-size: 16px;
		color: var(--sk-ink);
	}
	.actions {
		display: flex;
		gap: var(--ds-s2);
		margin-top: var(--ds-s6);
	}
	.actions button {
		flex: 1;
		height: 48px;
		padding: 0 var(--ds-s4);
		background: var(--ds-fill);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		font-weight: var(--ds-w-heavy);
	}
	.actions .go {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
</style>
