<!-- Emojify search. The field on the page opens a full-screen search. With nothing typed, the search line sits in the
     middle of the screen: no box, just the search icon and a yellow caret. Once there's a query (or filters were
     searched) it moves to the top and results fill the page. Behavior is shared (app/search.svelte.ts). -->
<script lang="ts">
	import { EmptyState } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import PaperIcon, { genreIcon } from '#lib/app/PaperIcon.svelte';
	import { SearchState, KINDS, flip, asYear, type Kind } from '#lib/app/search.svelte.js';
	import { calm } from '#lib/ds/motion.svelte.js';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	let { kind, placeholder, noun, icon = false }: { kind: Kind; placeholder: string; noun: string; icon?: boolean } = $props();
	const s = new SearchState(() => kind);
	const idle = $derived(!s.q.trim() && !s.browsing);

	// filters sheet: drag the top (handle + title) down to close it
	let sheet = $state<HTMLElement>();
	let drag = $state<{ y0: number; t0: number; dy: number } | null>(null);
	let dragged = $state(false); // closed by a drag: it already slid away, so skip the closing transition
	function grab(e: PointerEvent) {
		if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = { y0: e.clientY, t0: e.timeStamp, dy: 0 };
	}
	function move(e: PointerEvent) {
		if (drag) drag.dy = Math.max(0, e.clientY - drag.y0);
	}
	async function release(e: PointerEvent) {
		if (!drag || !sheet) return;
		const { dy, t0 } = drag;
		const fast = dy / Math.max(1, e.timeStamp - t0) > 0.5; // a flick (px per ms)
		drag = null;
		if (dy > sheet.offsetHeight / 3 || (fast && dy > 24)) {
			dragged = true;
			if (!calm()) await sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(100%)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' }).finished;
			s.filtersOpen = false;
		} else if (dy && !calm()) {
			sheet.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
		}
	}
	$effect(() => {
		if (s.filtersOpen) dragged = false;
	});

	// slide the search line from the middle to the top (and back): measure before the layout changes, then animate
	// from the old spot (FLIP)
	let find = $state<HTMLElement>();
	let from = 0;
	$effect.pre(() => {
		void idle;
		from = find?.getBoundingClientRect().top ?? 0;
	});
	$effect(() => {
		void idle;
		if (!find || calm()) return;
		const dy = from - find.getBoundingClientRect().top;
		if (Math.abs(dy) > 1) find.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
	});
</script>

{#if icon}
	<button type="button" class="icon" class:named={!s.open} onclick={() => s.show()} aria-label="Search" aria-haspopup="dialog"><PaperIcon name="search" /></button>
{:else}
<label class="field ds-field" class:named={!s.open}>
	<span class="ds-sr">Search</span>
	<span class="lead" aria-hidden="true"><PaperIcon name="search" size={18} /></span>
	<input bind:this={s.field} type="search" {placeholder} autocomplete="off" onfocus={() => s.show()} onclick={() => s.show()} oninput={s.typed} aria-haspopup="dialog" />
</label>
{/if}

{#if s.open}
	<div class="panel" class:idle role="dialog" aria-modal="true" aria-label="Search {noun}" tabindex="-1" onkeydown={(e) => e.key === 'Escape' && (s.filtersOpen ? (s.filtersOpen = false) : s.hide())}>
		<div class="bar">
			<button type="button" class="icon" aria-label="Close search" onclick={s.hide}>
				<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</button>
			<button
				type="button"
				class="icon tune"
				class:on={s.count > 0}
				aria-expanded={s.filtersOpen}
				aria-controls="search-filters"
				aria-label="Filters{s.count ? `, ${s.count} on` : ''}"
				onclick={() => (s.filtersOpen = !s.filtersOpen)}
				><PaperIcon name="filter" size={20} />{#if s.count}<span class="n" aria-hidden="true">{s.count}</span>{/if}</button
			>
		</div>

		<div class="col">
			<form class="find" bind:this={find} role="search" onsubmit={(e) => (e.preventDefault(), s.submit())}>
				<label class="line">
					<span class="ds-sr">Search {noun}</span>
					<span class="ico" aria-hidden="true"><PaperIcon name="search" size={22} /></span>
					<input bind:this={s.box} type="search" value={s.q} oninput={(e) => s.type(e.currentTarget.value)} enterkeyhint="search" autocomplete="off" />
					{#if s.q}
						<button type="button" class="clear" aria-label="Clear search" onclick={() => (s.type(''), s.box?.focus())}>
							<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></svg>
						</button>
					{/if}
				</label>
				{#if idle && !s.filtersOpen}<p class="hint">Type a name, or pick filters and tap Search.</p>{/if}
			</form>


			{#if !idle}
				<div class="body">
					{#if s.failed}
						<EmptyState title="😵" text="Couldn't search right now. Try again in a moment." />
					{:else if s.loading && !s.items.length}
						<PosterRow title="Searching…" items={[]} grid />
					{:else if !s.items.length}
						<EmptyState title="🤷" text={s.q.trim() ? `Nothing matches “${s.q.trim()}”. Try another title.` : 'Nothing matches these filters. Try fewer of them.'} />
					{:else}
						<PosterRow title={s.q.trim() ? `Results for “${s.q.trim()}”` : 'Matching your filters'} items={s.items} grid />
					{/if}
				</div>
			{/if}
		</div>
		{#if s.filtersOpen}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="scrim" onclick={() => (s.filtersOpen = false)} transition:fade={{ duration: calm() ? 0 : 200 }}></div>
			<div class="filters" bind:this={sheet} id="search-filters" role="dialog" aria-label="Filters" style:transform={drag ? `translateY(${drag.dy}px)` : undefined} transition:fly={{ y: 480, duration: calm() || dragged ? 0 : 280, easing: cubicOut }}>
				<!-- svelte-ignore a11y_no_static_element_interactions (drag is a shortcut; tapping outside or Escape also close) -->
				<div class="top" onpointerdown={grab} onpointermove={move} onpointerup={release} onpointercancel={release}>
					<span class="grab" aria-hidden="true"></span>
					<div class="fhead">
						<span class="lbl">Filters</span>
						{#if s.count}<button type="button" class="reset" onclick={() => s.setSf(s.start())}>Reset</button>{/if}
					</div>
				</div>
				<div class="kinds" role="group" aria-label="Type">
					{#each KINDS as k (k.id)}
						<button type="button" class="kind" aria-pressed={s.sf.types.includes(k.id)} onclick={() => s.setSf({ types: flip(s.sf.types, k.id) })}
							><PaperIcon name={k.icon} size={20} />{k.label}</button
						>
					{/each}
				</div>
				<div class="years" role="group" aria-labelledby="years-label">
					<span class="sub" id="years-label"><PaperIcon name="calendar" size={16} /> Years</span>
					<div class="yrow">
					<input
						type="text"
						inputmode="numeric"
						maxlength="4"
						placeholder="From"
						aria-label="From year"
						value={s.sf.from}
						onchange={(e) => s.setSf({ from: (e.currentTarget.value = asYear(e.currentTarget.value)) })}
					/>
					<span class="dash" aria-hidden="true">to</span>
					<input
						type="text"
						inputmode="numeric"
						maxlength="4"
						placeholder="To"
						aria-label="To year"
						value={s.sf.to}
						onchange={(e) => s.setSf({ to: (e.currentTarget.value = asYear(e.currentTarget.value)) })}
					/>
					</div>
				</div>
				<span class="sub"><PaperIcon name="genres" size={16} /> Genres <span class="dim">· any of</span></span>
				<div class="chips genres" role="group" aria-label="Genres, any of">
					{#each s.genreNames as g (g)}
						<button type="button" class="chip" aria-pressed={s.sf.genres.includes(g)} onclick={() => s.setSf({ genres: flip(s.sf.genres, g) })}><PaperIcon name={genreIcon(g)} size={16} /> {g}</button>
					{:else}
						<span class="dim">Loading genres…</span>
					{/each}
				</div>
				<div class="go-row">
					<button type="button" class="go" onclick={s.submit}>Show results</button>
					<button type="button" class="ai" onclick={s.aiSearch}><PaperIcon name="ai" size={16} /> AI search</button>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	/* icon trigger (top bar): bare, like the bar's other icons */
	.icon {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		box-shadow: none;
		color: var(--sk-ink);
	}
	.icon:active {
		background: var(--ds-fill);
	}
	/* the field on the page (styled by the theme's .ds-field) */
	.field {
		flex: 1;
	}
	/* only one element at a time may carry the name: the field while closed, the panel while open */
	.named,
	.panel {
		view-transition-name: search;
	}
	.lead {
		display: grid;
		padding-inline: var(--ds-s3) var(--ds-s2);
	}
	input[type='search']::-webkit-search-cancel-button {
		display: none;
	}

	/* the open search: full screen, phone first */
	.panel {
		position: fixed;
		inset: 0;
		z-index: var(--ds-z-modal);
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		background: var(--ds-bg);
		color: var(--sk-ink);
	}
	.bar {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		justify-content: space-between;
		padding: calc(var(--ds-s2) + env(safe-area-inset-top)) var(--ds-s2) var(--ds-s2);
		background: var(--ds-bg);
	}
	.icon {
		position: relative;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		background: none;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		color: var(--sk-ink);
	}
	.icon:active {
		background: var(--ds-fill);
	}
	.tune.on {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.n {
		position: absolute;
		top: 2px;
		right: 2px;
		display: grid;
		place-items: center;
		min-width: 18px;
		height: 18px;
		padding: 0 4px;
		background: var(--sk-ink);
		color: var(--sk-card);
		font: var(--ds-t-label);
		border-radius: var(--ds-r-pill);
	}

	.col {
		display: flex;
		flex: 1;
		flex-direction: column;
		width: 100%;
		max-width: var(--ds-max);
		margin-inline: auto;
		padding: 0 var(--ds-gutter) calc(var(--ds-s6) + env(safe-area-inset-bottom));
	}
	/* nothing typed: the search line sits in the middle of the screen */
	.idle .find {
		margin-block: auto;
		padding-bottom: 15vh; /* optical middle: a touch above center, where the eye lands */
	}

	/* the search line: no box, border or fill; just the icon and a yellow caret */
	.line {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		color: var(--sk-dim);
	}
	.line input {
		flex: 1;
		min-width: 0;
		height: 48px;
		padding: 0;
		background: none;
		border: 0;
		outline: none;
		color: var(--sk-ink);
		caret-color: var(--sk-acc);
		font: 400 22px/28px var(--ds-font);
		letter-spacing: -0.01em;
	}
	.ico {
		display: grid;
		flex: none;
	}
	/* nothing typed: the search emoji becomes a big faded picture behind the blinking caret */
	.idle .line {
		position: relative;
		isolation: isolate;
	}
	.idle .ico {
		position: absolute;
		top: 50%;
		left: 50%;
		z-index: -1;
		translate: -50% -50%;
		opacity: 0.14;
		pointer-events: none;
	}
	.idle .ico :global(img) {
		width: 140px;
		height: 140px;
	}
	.idle .line input {
		text-align: center;
	}
	.clear {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		background: var(--ds-fill);
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		color: var(--sk-ink);
	}
	.hint {
		margin: var(--ds-s2) 0 0;
		font: var(--ds-t-small);
		color: var(--sk-dim);
		text-align: center;
	}

	/* filters: a bottom sheet over the search */
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 2;
		background: rgb(0 0 0 / 0.4);
	}
	.filters {
		position: fixed;
		inset: auto 0 0 0;
		z-index: 3;
		display: grid;
		/* minmax(0, 1fr): no child (e.g. the year fields) can push the sheet wider than the screen */
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ds-s4);
		max-height: 85vh;
		overflow-y: auto;
		padding: var(--ds-s2) var(--ds-gutter) 0;
		background: var(--sk-card);
		border-radius: 20px 20px 0 0;
		overscroll-behavior: contain;
	}
	/* drag area: the handle and the title row */
	.top {
		display: grid;
		gap: var(--ds-s3);
		margin: calc(-1 * var(--ds-s2)) calc(-1 * var(--ds-gutter)) 0;
		padding: var(--ds-s2) var(--ds-gutter) 0;
		touch-action: none;
		cursor: grab;
	}
	.grab {
		justify-self: center;
		width: 36px;
		height: 4px;
		border-radius: var(--ds-r-pill);
		background: var(--ds-edge);
	}
	.fhead {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.lbl {
		font: 500 18px/24px var(--ds-font);
		letter-spacing: -0.01em;
	}
	.reset {
		padding: 0;
		background: none;
		border: 0;
		box-shadow: none;
		font: var(--ds-t-small);
		color: var(--sk-dim);
	}
	.sub {
		display: flex;
		align-items: center;
		gap: 6px;
		font: var(--ds-t-small);
		font-weight: 500;
	}
	.dim {
		color: var(--sk-dim);
		font: var(--ds-t-small);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
	}
	/* the three types: full-width select buttons, any number on */
	.kinds {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--ds-s2);
	}
	.kind {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		height: 64px;
		padding: 0;
		background: var(--ds-fill);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		font: var(--ds-t-small);
		font-weight: 500;
	}
	.kind[aria-pressed='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.genres {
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
		font-weight: 500;
	}
	.chip[aria-pressed='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	/* years: the label, then both fields in one row */
	.years {
		display: grid;
		gap: var(--ds-s2);
	}
	.yrow {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
	}
	.years input {
		flex: 1;
		width: 0; /* an input's built-in width (~20 characters) would otherwise set the row's minimum */
		min-width: 0;
		height: 44px;
		padding: 0 var(--ds-s3);
		text-align: center;
		border-radius: 12px;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font: var(--ds-t-body);
		font-size: 16px;
	}
	.dash {
		font: var(--ds-t-small);
		color: var(--sk-dim);
	}
	/* the two actions: edge to edge along the bottom of the sheet, no gap, always visible */
	.go-row {
		position: sticky;
		bottom: 0;
		display: flex;
		margin: var(--ds-s2) calc(-1 * var(--ds-gutter)) 0;
	}
	.go-row button {
		display: inline-flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: calc(56px + env(safe-area-inset-bottom));
		padding: 0 0 env(safe-area-inset-bottom);
		border: 0;
		border-radius: 0;
		box-shadow: none;
		font-weight: var(--ds-w-heavy);
	}
	.go {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.ai {
		/* solid, so scrolled chips don't show through the sticky row */
		background: color-mix(in srgb, var(--sk-ink) 6%, var(--sk-card));
	}

	.body {
		margin-top: var(--ds-s2);
	}

	/* laptop: the same page, the column stays readable */
	@media (min-width: 900px) {
		.bar {
			padding-inline: var(--ds-s4);
		}
		.line input {
			font-size: 28px;
			line-height: 34px;
		}
		.col {
			max-width: 760px;
		}
		/* laptop: the sheet stays a centered column */
		.filters {
			left: 50%;
			right: auto;
			width: min(560px, 100%);
			translate: -50% 0;
		}
	}
</style>
