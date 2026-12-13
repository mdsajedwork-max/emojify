<!-- Import a list from IMDb, MyAnimeList, a Letterboxd-style CSV or an Emojify export: preview, resolve each conflict
     by hand (or accept AI suggestions, only when asked), then merge. Titles reviewed here are never touched. -->
<script lang="ts">
	import { Modal } from '#lib/ds/index.js';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import AiKeyHint from '#lib/app/AiKeyHint.svelte';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { STATUSES, RATINGS } from '#lib/list.svelte.js';
	import { ImportRun } from '#lib/app/import.svelte.js';
	import { SOURCE_NAME, type Entry } from '#lib/import.js';
	import type { Title } from '#lib/server/tmdb.js';
	import type { Status } from '#lib/seasons.js';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	const run = new ImportRun();
	const label = (s: Status) => STATUSES.find((x) => x.id === s)?.label ?? s;
	const rated = (r?: number) => (r ? ` · ${RATINGS[r - 1]} ${r}/10` : '');
	const what = (e: Entry) => [e.rows[0].year, e.rows[0].season, e.rows[0].extra].filter(Boolean).join(' · ');
	const WHY: Record<Entry['state'], string> = {
		ambiguous: 'Several matches: pick one',
		notFound: 'Not found on TMDB: search for it',
		seasons: 'These are seasons of one show',
		existing: 'Already in My List',
		locked: 'You reviewed this here: yours stays',
		ready: 'Ready',
		skipped: 'Not a movie or show'
	};

	// one row's search at a time
	let editing = $state<string | null>(null);
	let q = $state('');
	let found = $state<Title[]>([]);
	let searching = $state(false);
	function edit(e: Entry) {
		editing = e.id;
		q = e.rows[0].name;
		found = [];
	}
	async function find(ev: SubmitEvent) {
		ev.preventDefault();
		if (!q.trim()) return;
		searching = true;
		found = await run.search(q.trim()).catch(() => []);
		searching = false;
	}
	function pick(e: Entry, t: Title) {
		run.pick(e, t);
		editing = null;
	}
	function onFile(ev: Event) {
		const input = ev.currentTarget as HTMLInputElement;
		const f = input.files?.[0];
		input.value = '';
		if (f) run.load(f);
	}
</script>

{#snippet choice(e: Entry, t: Title)}
	<button class="li cand" onclick={() => pick(e, t)}>
		{#if t.poster}<img src={t.poster} alt="" width="32" height="48" loading="lazy" />{:else}<span class="ph"></span>{/if}
		<span class="lt">{t.name}<small>{t.year || '?'} · {t.kind}</small></span>
		<span class="chev" aria-hidden="true">›</span>
	</button>
{/snippet}

{#snippet line(e: Entry, act?: { text: string; run: () => void })}
	<div class="li">
		<span class="lt">{e.title?.name ?? e.rows[0].raw}<small>{label(e.status)}{rated(e.rating)}{e.rows.length > 1 ? ` · ${e.rows.length} rows` : ''}</small></span>
		{#if act}<button class="pick" onclick={act.run}>{act.text}</button>{/if}
	</div>
{/snippet}

<Modal bind:open title="Import a list" sheet>
	{#if run.step === 'pick'}
		{#if run.draft}
			<div class="e-card">
				<p>You have an unfinished import from <b>{run.draft.file}</b>.</p>
				<div class="acts"><button class="go" onclick={() => run.resume()}>Continue</button><button onclick={() => run.discard()}>Discard</button></div>
			</div>
		{/if}
		<label class="e-list file">
			<span class="li"><PaperIcon name="folder" size={22} /><span class="lt">Choose a file</span><span class="lv">.csv .xml .json</span><span class="chev" aria-hidden="true">›</span></span>
			<input type="file" accept=".csv,.xml,.json,text/csv,text/xml,application/json" onchange={onFile} />
		</label>
		{#if run.error}<p class="error" role="alert">{run.error}</p>{/if}
		<p class="e-group">Where to get it</p>
		<div class="e-list">
			<div class="li"><PaperIcon name="movies" size={22} /><span class="lt">IMDb<small>Your ratings or watchlist → ⋯ → Export</small></span></div>
			<div class="li"><PaperIcon name="anime" size={22} /><span class="lt">MyAnimeList<small>Profile → Export → Anime list (unzip the .xml)</small></span></div>
			<div class="li"><PaperIcon name="ticket" size={22} /><span class="lt">Rotten Tomatoes, Letterboxd<small>A CSV with Name, Year and Rating (0.5–5) columns</small></span></div>
			<div class="li"><PaperIcon name="note" size={22} /><span class="lt">Emojify<small>A list you downloaded from here (CSV or JSON)</small></span></div>
		</div>
		<p class="e-note">Nothing is saved until you merge. Titles you reviewed here keep your review.</p>
	{:else if run.step === 'matching'}
		<div class="e-card center">
			<p>Matching {run.file} on TMDB…</p>
			<progress max={run.progress.total || 1} value={run.progress.done}></progress>
			<p class="ds-small ds-dim">{run.progress.done} of {run.progress.total}</p>
		</div>
	{:else if run.step === 'preview' || run.step === 'merging'}
		<p class="e-note top">{run.source ? SOURCE_NAME[run.source] : ''} · {run.entries.length} entries · {run.groups.ready.length} to add</p>

		{#if run.aiTargets.length}
			<div class="e-card">
				{#if hasAi()}
					<p>AI can suggest matches for {run.aiTargets.length} unmatched {run.aiTargets.length === 1 ? 'title' : 'titles'} (other names, seasons). You approve each one.</p>
					<div class="acts">
						<button class="go" disabled={run.aiBusy} onclick={() => run.askAi()}>{run.aiBusy ? 'Asking AI…' : 'Ask AI to help'}</button>
						{#if run.green.length}<button onclick={() => run.acceptAllGreen()}>Accept {run.green.length} green</button>{/if}
					</div>
					{#if run.aiError}<p class="error" role="alert">{run.aiError}</p>{/if}
				{:else}
					<AiKeyHint text="AI can suggest matches for unmatched titles." />
				{/if}
			</div>
		{/if}

		{#if run.groups.needs.length}
			<p class="e-group">Needs you · {run.groups.needs.length}</p>
			{#each run.groups.needs as e (e.id)}
				<div class="e-card conflict">
					<div class="head">
						<b>{e.rows[0].raw}</b>
						<small>{what(e)}{what(e) ? ' · ' : ''}{label(e.status)}{rated(e.rating)}</small>
						<span class="why">{WHY[e.state]}</span>
					</div>

					{#if e.ai}
						<div class="ai" class:green={e.ai.green}>
							<span class="lt">{e.ai.green ? '🟢' : '🟡'} {e.ai.title ? `${e.ai.title.name} (${e.ai.title.year || '?'})` : 'No match'}<small>{e.ai.why}</small></span>
							{#if e.ai.title}<button class="pick" onclick={() => run.acceptAi(e)}>Accept</button>{/if}
						</div>
					{/if}

					{#if e.state === 'seasons'}
						<ul class="rows">{#each e.rows as r (r.n)}<li>{r.raw} · {label(r.status)}{rated(r.rating)}</li>{/each}</ul>
						<p class="ds-small">One entry: <b>{e.title?.name}</b> · {label(e.status)}{rated(e.rating)}</p>
						<div class="acts"><button class="go" onclick={() => run.confirm(e)}>Looks right</button><button onclick={() => edit(e)}>Different show</button><button onclick={() => run.skip(e)}>Skip</button></div>
					{:else if e.state === 'existing'}
						<p class="ds-small">Import: {label(e.status)}{rated(e.rating)}</p>
						<div class="acts"><button class="go" onclick={() => run.choose(e, 'keep')}>Keep mine</button><button onclick={() => run.choose(e, 'take')}>Use import</button></div>
					{:else}
						{#if e.candidates.length && editing !== e.id}
							<div class="e-list">{#each e.candidates as t (t.type + t.id)}{@render choice(e, t)}{/each}</div>
						{/if}
						{#if editing !== e.id}
							<div class="acts"><button onclick={() => edit(e)}>Search</button><button onclick={() => run.skip(e)}>Skip</button></div>
						{/if}
					{/if}

					{#if editing === e.id}
						<form class="e-form" onsubmit={find}>
							<input bind:value={q} aria-label="Search TMDB" placeholder="Title" />
							<button class="go" disabled={searching}>Find</button>
						</form>
						{#if found.length}<div class="e-list">{#each found.slice(0, 8) as t (t.type + t.id)}{@render choice(e, t)}{/each}</div>{/if}
						{#if !searching && !found.length}<p class="ds-small ds-dim">Search, then pick the match.</p>{/if}
						<div class="acts"><button onclick={() => (editing = null)}>Cancel</button><button onclick={() => run.skip(e)}>Skip</button></div>
					{/if}
				</div>
			{/each}
		{/if}

		{#if run.groups.ready.length}
			<details>
				<summary class="e-group">Ready to add · {run.groups.ready.length}</summary>
				<div class="e-list">{#each run.groups.ready as e (e.id)}{@render line(e, { text: 'Skip', run: () => run.skip(e) })}{/each}</div>
			</details>
		{/if}
		{#if run.groups.here.length}
			<details>
				<summary class="e-group">Staying as they are · {run.groups.here.length}</summary>
				<div class="e-list">{#each run.groups.here as e (e.id)}{@render line(e, e.state === 'existing' ? { text: 'Use import', run: () => run.choose(e, 'take') } : undefined)}{/each}</div>
			</details>
		{/if}
		{#if run.groups.skipped.length}
			<details>
				<summary class="e-group">Skipped · {run.groups.skipped.length}</summary>
				<div class="e-list">{#each run.groups.skipped as e (e.id)}{@render line(e, e.rows[0].skip ? undefined : { text: 'Undo', run: () => run.unskip(e) })}{/each}</div>
			</details>
		{/if}

		{#if run.error}<p class="error" role="alert">{run.error}</p>{/if}
		<div class="bar">
			<button class="go wide" disabled={!!run.left || run.step === 'merging'} onclick={() => run.merge()}>
				{run.step === 'merging' ? 'Merging…' : run.left ? `${run.left} left to resolve` : `Merge ${run.groups.ready.length} titles`}
			</button>
			<button class="text" disabled={run.step === 'merging'} onclick={() => run.discard()}>Discard import</button>
		</div>
	{:else if run.step === 'done' && run.result}
		<div class="e-card center">
			<PaperIcon name="check" size={48} />
			<p><b>{run.result.added} added</b> · {run.result.kept} kept as they were · {run.result.skipped} skipped</p>
			<div class="acts"><button class="go" onclick={() => ((open = false), run.discard())}>Done</button></div>
		</div>
	{/if}
</Modal>

<style>
	.e-list {
		display: grid;
		overflow: hidden;
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.li {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		width: 100%;
		min-height: 52px;
		margin: 0;
		padding: var(--ds-s2) var(--ds-s4);
		border: 0;
		border-radius: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-ink);
		font: inherit;
		font-size: 15px;
		text-align: left;
	}
	.li + .li {
		box-shadow: inset 0 1px 0 var(--sk-soft);
	}
	button.li:active:not(:disabled) {
		translate: none;
		background: rgb(127 127 127 / 0.12);
	}
	.lt {
		display: grid;
		flex: 1;
		min-width: 0;
	}
	small {
		color: var(--sk-dim);
		font-size: 13px;
	}
	.lv,
	.chev {
		color: var(--sk-dim);
		font-size: 14px;
		white-space: nowrap;
	}
	.chev {
		font-size: 20px;
		line-height: 1;
	}
	.pick {
		height: 32px;
		padding: 0 var(--ds-s2);
		border: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-ink);
		font-size: 14px;
		font-weight: 500;
	}
	.e-group {
		margin: var(--ds-s5) 0 var(--ds-s2) var(--ds-s4);
		color: var(--sk-dim);
		font-size: 13px;
		font-weight: 500;
	}
	summary.e-group {
		cursor: pointer;
	}
	.e-note {
		margin: var(--ds-s3) var(--ds-s4) 0;
		color: var(--sk-dim);
		font-size: 13px;
	}
	.e-note.top {
		margin: 0 0 var(--ds-s3);
	}
	.e-card {
		display: grid;
		gap: var(--ds-s3);
		margin-bottom: var(--ds-s3);
		padding: var(--ds-s4);
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.e-card p {
		margin: 0;
	}
	.e-card .e-list {
		background: var(--sk-card);
	}
	.center {
		justify-items: center;
		text-align: center;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
	}
	.acts button:not(.go),
	.text {
		min-height: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: 10px;
		box-shadow: none;
		background: var(--sk-card);
		color: var(--sk-ink);
		font-size: 13px;
		font-weight: 500;
	}
	.go {
		min-height: 36px;
		padding: 0 var(--ds-s4);
		border: 0;
		border-radius: 10px;
		box-shadow: none;
		background: var(--sk-pri);
		color: #1a1a1a;
		font-weight: 500;
	}
	.go:disabled {
		opacity: 0.5;
	}
	.head {
		display: grid;
		gap: 2px;
	}
	.why {
		color: #d9a400;
		font-size: 13px;
		font-weight: 500;
	}
	.ai {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		padding: var(--ds-s2) var(--ds-s3);
		border-radius: 10px;
		background: rgb(217 164 0 / 0.12);
	}
	.ai.green {
		background: rgb(47 179 107 / 0.14);
	}
	.rows {
		margin: 0;
		padding-left: var(--ds-s4);
		font-size: 14px;
	}
	.cand img,
	.ph {
		flex: none;
		width: 32px;
		height: 48px;
		border-radius: 4px;
		object-fit: cover;
		background: var(--ds-fill);
	}
	.file {
		cursor: pointer;
	}
	.file input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	.file:focus-within {
		box-shadow: inset 0 0 0 2px var(--sk-acc);
	}
	.e-form {
		display: flex;
		gap: var(--ds-s2);
	}
	.e-form input {
		flex: 1;
		min-width: 0;
		height: 44px;
		padding: 0 var(--ds-s3);
		border: 1px solid var(--sk-soft);
		border-radius: 12px;
		background: var(--sk-card);
		color: var(--sk-ink);
		font-size: 16px;
		outline: none;
	}
	.e-form input:focus {
		box-shadow: inset 0 0 0 2px var(--sk-acc);
	}
	progress {
		width: 100%;
		accent-color: var(--sk-pri);
	}
	.error {
		margin: var(--ds-s2) 0 0;
		color: var(--ds-danger);
		font-size: 14px;
	}
	.bar {
		position: sticky;
		bottom: 0;
		display: grid;
		gap: var(--ds-s2);
		margin-top: var(--ds-s5);
		padding: var(--ds-s3) 0;
		background: var(--ds-bg);
	}
	.wide {
		min-height: 52px;
		border-radius: 14px;
		font-size: 15px;
	}
	.text {
		background: none;
	}
</style>
