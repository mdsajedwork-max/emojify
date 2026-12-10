<!-- Build or extend a guide with AI, in one sheet: form (name, example title, description) → asking → preview (untick
     any title) → saving. Nothing is saved until the last step, and closing the sheet at any step saves nothing.
     `guide` set = add titles to that guide; otherwise a new guide. -->
<script module lang="ts">
	/** A guide as the sheet needs it: to add titles to it, and to ask about it. */
	export type GuideRef = { id: string; name: string; about: string | null; titles: string[] };
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { Modal, toast } from '#lib/ds/index.js';
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import AiKeyHint from '#lib/app/AiKeyHint.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { AiError } from '#lib/gemini.js';
	import {
		ABOUT_MAX,
		FEEDBACK_MAX,
		addTo,
		containing,
		create,
		describe,
		FranchiseError,
		preview,
		suggest,
		type Preview,
		type StartTitle
	} from '#lib/franchise.js';
	import type { Title } from '#lib/server/tmdb.js';

	let {
		open = $bindable(false),
		guide = null,
		name: prefill = ''
	}: { open?: boolean; guide?: GuideRef | null; name?: string } = $props();

	const key = (t: { type: string; id: number }) => `${t.type}-${t.id}`;
	const NAME_MAX = 100;

	type Step = 'form' | 'asking' | 'preview' | 'rechecking' | 'saving';
	let step = $state<Step>('form');
	let into = $state<GuideRef | null>(null); // set: adding titles to this guide (its description is kept)
	let title = $state('');
	let start = $state<StartTitle | null>(null);
	let startPoster = $state<string | null>(null);
	let about = $state('');
	let dups = $state<{ id: string; name: string; cover: string | null }[]>([]);
	let err = $state<{ message: string; existingId?: string } | null>(null);
	let data = $state<Preview | null>(null);
	let ticked = $state<string[]>([]);
	let more = $state(''); // recheck: what the preview is missing
	let fresh = $state<string[]>([]); // keys the last recheck added, tagged "New"
	let summary = $state<string | null>(null); // the description, written with each preview (null: the AI couldn't)

	// title picker: the search text waits 300 ms, then asks /api/search
	let q = $state('');
	let qTerm = $state('');
	let results = $state<Title[]>([]);
	$effect(() => {
		const v = q.trim();
		const t = setTimeout(() => (qTerm = v), 300);
		return () => clearTimeout(t);
	});
	$effect(() => {
		const v = qTerm;
		if (!v || start) {
			results = [];
			return;
		}
		let stale = false;
		fetch(`/api/search?q=${encodeURIComponent(v)}`)
			.then((r) => (r.ok ? r.json() : []))
			.then((list: Title[]) => !stale && (results = list.filter((t) => t.type === 'movie' || t.type === 'tv').slice(0, 8)))
			.catch(() => !stale && (results = []));
		return () => (stale = true);
	});

	const adding = $derived(into !== null);
	const startKey = $derived(start ? key(start) : '');
	const canAsk = $derived(!!about.trim() && (adding || (!!title.trim() && !!start)));
	const kept = $derived(data ? data.found.filter((t) => key(t) !== startKey && ticked.includes(key(t))) : []);
	const unfound = $derived(data?.missingNames ?? []);
	const notFound = $derived(data?.missingNames?.length ?? data?.missing ?? 0);
	const alreadyIn = $derived(new Set(data?.already ?? []));
	// the cover follows the ticks: the top box-office (else most-voted) title with a backdrop
	// (the same rule as the server's pickCover, which can't be imported in the browser)
	const cover = $derived.by(() => {
		if (!data) return null;
		const lit = [...(data.start ? [data.start] : []), ...kept].filter((t) => t.backdrop);
		const best = (score: (t: (typeof lit)[number]) => number) =>
			lit.reduce<(typeof lit)[number] | null>((b, t) => (score(t) > 0 && (!b || score(t) > score(b)) ? t : b), null);
		return (best((t) => t.revenue ?? 0) ?? best((t) => t.votes ?? 0))?.backdrop ?? null;
	});

	/** The description, from the titles the preview found. A failure leaves it empty: the guide saves without one. */
	async function writeSummary(p: Preview) {
		const names = [
			...(into ? into.titles : p.start ? [`${p.start.name} (${p.start.year})`] : []),
			...p.found.filter((t) => key(t) !== startKey).map((t) => (t.year ? `${t.name} (${t.year})` : t.name))
		];
		summary = await describe(into?.name ?? title.trim(), names).catch(() => null);
	}

	// a fresh sheet each time it opens
	$effect(() => {
		if (!open) return;
		step = 'form';
		into = guide;
		title = guide ? guide.name : prefill;
		start = null;
		startPoster = null;
		about = guide?.about ?? '';
		dups = [];
		err = null;
		data = null;
		ticked = [];
		more = '';
		fresh = [];
		summary = null;
		q = '';
		qTerm = '';
		results = [];
	});

	const fail = (e: unknown) => (e instanceof FranchiseError || e instanceof AiError ? { message: e.message, existingId: (e as FranchiseError).existingId } : { message: 'Something went wrong. Try again.' });

	async function pickStart(t: Title) {
		start = { id: t.id, type: t.type as 'movie' | 'tv', name: t.name, year: t.year };
		startPoster = t.poster;
		q = '';
		qTerm = '';
		results = [];
		if (adding) return;
		try {
			dups = await containing(start);
		} catch (e) {
			err = fail(e);
		}
	}

	/** Add mode: switch the sheet to the guide that already has the example title. */
	function addInstead(d: { id: string; name: string }) {
		into = { id: d.id, name: d.name, about: about.trim() || null, titles: [] };
		dups = [];
	}

	async function ask() {
		if (!canAsk || step !== 'form') return;
		err = null;
		step = 'asking';
		try {
			const text = about.trim().slice(0, ABOUT_MAX);
			const suggestions = into
				? await suggest({ name: into.name, about: text, known: into.titles })
				: await suggest({ name: title.trim(), about: text, start });
			const p = await preview(suggestions, into?.id, into ? null : start);
			await writeSummary(p);
			data = p;
			// every found title starts ticked, except the ones the guide already has
			ticked = data.found.filter((t) => !alreadyIn.has(key(t)) && key(t) !== startKey).map(key);
			step = 'preview';
		} catch (e) {
			console.error(e);
			err = fail(e);
			step = 'form';
		}
	}

	/** Asks again with the user's note on what's missing. New finds are added to the preview, ticked; ticks so far are kept. */
	async function recheck() {
		const note = more.trim();
		if (!note || !data || step !== 'preview') return;
		err = null;
		step = 'rechecking';
		try {
			const known = [...(into?.titles ?? []), ...data.found.map((t) => `${t.name} (${t.year || '?'})`)];
			const text = about.trim().slice(0, ABOUT_MAX);
			const suggestions = into
				? await suggest({ name: into.name, about: text, known, feedback: note })
				: await suggest({ name: title.trim(), about: text, start, known, feedback: note });
			const p = await preview(suggestions, into?.id, into ? null : start);
			const have = new Set(data.found.map(key));
			const added = p.found.filter((t) => !have.has(key(t)));
			const already = [...new Set([...data.already, ...p.already])];
			// a name found this time no longer counts as unfound
			const now = new Set([...data.found, ...added].map((t) => `${t.type}|${t.name.toLowerCase()}`));
			const missingNames = [...(data.missingNames ?? []), ...(p.missingNames ?? [])].filter(
				(c, i, all) => !now.has(`${c.type}|${c.name.toLowerCase()}`) && all.findIndex((x) => x.name === c.name && x.type === c.type) === i
			);
			// the starting title comes back freshly signed with each preview
			data = { found: [...data.found, ...added], start: p.start ?? data.start, missing: missingNames.length, missingNames, already };
			if (added.length) await writeSummary(data);
			const newKeys = added.filter((t) => !already.includes(key(t)) && key(t) !== startKey).map(key);
			ticked = [...ticked, ...newKeys];
			fresh = newKeys;
			more = '';
			toast(newKeys.length ? `${newKeys.length} more title${newKeys.length === 1 ? '' : 's'} found` : 'Nothing new found. Try saying it differently.');
		} catch (e) {
			console.error(e);
			err = fail(e);
		}
		step = 'preview';
	}

	async function save() {
		if (step !== 'preview' || !data) return;
		err = null;
		step = 'saving';
		try {
			if (into) {
				const r = await addTo(into.id, { about: about.trim(), kept, summary });
				toast(r.added ? `${r.added} title${r.added === 1 ? '' : 's'} added` : 'No new titles to add');
				open = false;
			} else if (data.start) {
				const r = await create({ name: title.trim().slice(0, NAME_MAX), about: about.trim(), start: data.start, kept, summary });
				open = false;
				goto(`/guide/${r.id}`);
			}
		} catch (e) {
			console.error(e);
			err = fail(e);
			step = 'preview';
		}
	}

</script>

<Modal bind:open title={into ? `Add titles to ${into.name}` : 'New guide'} sheet>
	{#if !hasAi()}
		<AiKeyHint text="Add your Gemini key to build guides with AI." />
	{:else if step === 'form' || step === 'asking'}
		<form class="form" onsubmit={(e) => (e.preventDefault(), ask())}>
			{#if !adding}
				<label class="field">
					<span class="label">Name</span>
					<span class="ds-field box">
						<input bind:value={title} maxlength={NAME_MAX} placeholder="Star Wars Collection" autocomplete="off" disabled={step === 'asking'} />
					</span>
				</label>

				<div class="field">
					<span class="label" id="start-label">Example title</span>
					<span class="ds-small ds-dim hint">Any movie or series from it, not necessarily the first. It helps the AI know which franchise you mean.</span>
					{#if start}
						<p class="picked">
							<strong>{start.name}</strong> <span class="ds-dim">{start.year || '—'} · {start.type === 'tv' ? 'Series' : 'Movie'}</span>
							<button type="button" class="link" onclick={() => (start = null)} disabled={step === 'asking'}>Change</button>
						</p>
						{#if dups.length}
							<div class="dups" role="status">
								<p class="ds-small">Already in {dups.length === 1 ? dups[0].name : 'these guides'}.</p>
								{#each dups as d (d.id)}
									<button type="button" class="chip" onclick={() => addInstead(d)}>Add to {d.name}</button>
								{/each}
								<button type="button" class="chip" onclick={() => (dups = [])}>Create a separate guide</button>
							</div>
						{/if}
					{:else}
						<span class="ds-field box">
							<PaperIcon name="search" size={20} />
							<input type="search" bind:value={q} placeholder="Search a movie or series" autocomplete="off" aria-labelledby="start-label" />
						</span>
						{#if results.length}
							<ul class="results">
								{#each results as t (t.type + t.id)}
									<li>
										<button type="button" class="result" onclick={() => pickStart(t)}>
											{t.name} <span class="ds-dim">{t.year || '—'} · {t.type === 'tv' ? 'Series' : 'Movie'}</span>
										</button>
									</li>
								{/each}
							</ul>
						{/if}
					{/if}
				</div>
			{:else}
				<p class="ds-small ds-dim">New titles are added to {into?.name}. Its description is kept.</p>
			{/if}

			<label class="field">
				<span class="label">What should it include?</span>
				<span class="ds-field box">
					<textarea bind:value={about} maxlength={ABOUT_MAX} rows="4" placeholder="Live-action and animated series, no LEGO specials" disabled={step === 'asking'}></textarea>
				</span>
				<span class="ds-small ds-dim count">{about.length}/{ABOUT_MAX}</span>
			</label>

			{#if err}<p class="err ds-small" role="alert">{err.message}{#if err.existingId} <a href="/guide/{err.existingId}">Open it</a>{/if}</p>{/if}

			<div class="row">
				<button type="button" class="ghost" onclick={() => (open = false)}>Cancel</button>
				<button class="go" disabled={!canAsk || step === 'asking'}>{step === 'asking' ? 'Asking…' : 'Ask AI'}</button>
			</div>
		</form>
	{:else}
		<div class="preview">
			{#if cover || summary}
				<div class="about">
					{#if cover}<img class="cover" src={cover} alt="" loading="lazy" />{/if}
					{#if summary}<p class="ds-small">{summary}</p>{/if}
				</div>
			{/if}
			{#if start && !adding}
				<p class="label">Your example title (included)</p>
				<div class="cards">
					<div class="card locked">
						<span class="poster"><ProgressiveImg src={startPoster} /></span>
						<span class="name">{start.name}</span>
						<span class="ds-small ds-dim">{start.year || '—'}</span>
					</div>
				</div>
			{/if}

			<p class="label">Titles the AI found</p>
			<p class="ds-small">{kept.length} to add{notFound ? ` · ${notFound} not found on TMDB` : ''}</p>
			{#if data?.found.length}
				<div class="cards">
					{#each data.found.filter((t) => key(t) !== startKey) as t (key(t))}
						{@const have = alreadyIn.has(key(t))}
						<label class="card" class:off={have || !ticked.includes(key(t))}>
							<span class="poster">
								<ProgressiveImg src={t.poster} />
								<input
									type="checkbox"
									class="tick"
									disabled={have || step !== 'preview'}
									checked={ticked.includes(key(t))}
									onchange={(e) => (ticked = e.currentTarget.checked ? [...ticked, key(t)] : ticked.filter((k) => k !== key(t)))}
									aria-label="Include {t.name}"
								/>
							</span>
							<span class="name">{#if fresh.includes(key(t))}<span class="new">New</span> {/if}{t.name}</span>
							<span class="ds-small ds-dim">{have ? 'Already in the guide' : `${t.year || '—'} · ${t.type === 'tv' ? 'Series' : 'Movie'}${t.from === 'tmdb' ? ' · From TMDB' : ''}`}</span>
						</label>
					{/each}
				</div>
			{:else}
				<p class="ds-small ds-dim">None of the suggestions were found on TMDB.</p>
			{/if}
			{#if unfound.length}
				<details class="unfound">
					<summary class="ds-small">{unfound.length} not found on TMDB</summary>
					<ul class="ds-small ds-dim">
						{#each unfound as c (c.type + c.name + (c.year ?? ''))}
							<li>{c.name} ({c.year ?? '?'}) · {c.type === 'tv' ? 'Series' : 'Movie'}</li>
						{/each}
					</ul>
				</details>
			{/if}
			{#if !kept.length && !adding}
				<p class="ds-small">No titles besides your example. Tell the AI what is missing below, change the description, or create the guide with just the example.</p>
			{/if}

			<!-- not what you expected: tell the AI what's missing and ask again; new finds join this list -->
			<div class="field again">
				<label class="label" for="more">Missing something? Ask again</label>
				<span class="ds-field box">
					<textarea
						id="more"
						bind:value={more}
						maxlength={FEEDBACK_MAX}
						rows="3"
						placeholder="e.g. The animated series are missing, like The Clone Wars and Rebels"
						disabled={step !== 'preview'}
					></textarea>
				</span>
				<div class="againrow">
					<span class="ds-small ds-dim">{more.length}/{FEEDBACK_MAX}</span>
					<button type="button" class="ghost" onclick={recheck} disabled={!more.trim() || step !== 'preview'}>
						{step === 'rechecking' ? 'Asking…' : 'Ask AI again'}
					</button>
				</div>
			</div>

			{#if err}<p class="err ds-small" role="alert">{err.message}{#if err.existingId} <a href="/guide/{err.existingId}">Open it</a>{/if}</p>{/if}

			<div class="row">
				<button type="button" class="ghost" onclick={() => (step = 'form')} disabled={step !== 'preview'}>Back</button>
				<button class="go" onclick={save} disabled={step !== 'preview'}>
					{step === 'saving' ? 'Saving…' : adding ? `Add ${kept.length} title${kept.length === 1 ? '' : 's'}` : 'Create guide'}
				</button>
			</div>
		</div>
	{/if}
</Modal>

<style>
	.about {
		display: grid;
		gap: var(--ds-s2);
		margin-bottom: var(--ds-s4);
	}
	.cover {
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: var(--sk-r, 12px);
		background: var(--ds-fill);
	}
	.about p {
		margin: 0;
	}
	.form,
	.preview {
		display: grid;
		gap: var(--ds-s4);
	}
	.label {
		display: block;
		margin: 0 0 var(--ds-s1);
		font-weight: var(--ds-w-heavy);
	}
	.field {
		display: grid;
		gap: var(--ds-s2);
		min-width: 0;
	}
	.field .label {
		margin: 0;
	}
	/* the framed box (ds-field) around one input or textarea, label above it */
	.box {
		gap: var(--ds-s2);
		padding: 0 var(--ds-s3);
	}
	.box textarea {
		flex: 1;
		min-width: 0;
		min-height: 104px;
		padding: var(--ds-s3) 0;
		border: 0;
		background: none;
		color: var(--sk-ink);
		font: var(--ds-t-body);
		font-size: 16px; /* 16px stops iOS zooming in on focus */
		line-height: 1.4;
		resize: vertical;
		outline: none;
	}
	.box:has(textarea) {
		align-items: stretch;
	}
	.hint {
		margin-top: calc(-1 * var(--ds-s1));
	}
	.again {
		padding-top: var(--ds-s4);
		border-top: var(--ds-bw-sm, 2px) dashed var(--sk-track);
	}
	.againrow {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ds-s3);
	}
	.unfound summary {
		cursor: pointer;
	}
	.unfound ul {
		margin: 6px 0 0;
		padding-left: 18px;
		max-height: 160px;
		overflow-y: auto;
	}
	.new {
		padding: 0 6px;
		font-size: 12px;
		color: var(--sk-on-pri);
		background: var(--sk-pri);
		border-radius: var(--ds-r-pill);
	}
	.picked {
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ds-s2);
	}
	.results {
		display: grid;
		gap: var(--ds-s1);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.results {
		max-height: 240px;
		overflow-y: auto;
		padding: var(--ds-s1);
		background: var(--sk-card);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
	}
	.result {
		width: 100%;
		min-height: 44px;
		text-align: left;
		padding: var(--ds-s2) var(--ds-s3);
		border: 0;
		border-radius: calc(var(--sk-r) - 4px);
		background: none;
		box-shadow: none;
		font-weight: var(--ds-w-bold);
	}
	.result:hover,
	.result:focus-visible {
		background: var(--sk-track);
	}
	.dups {
		display: grid;
		gap: var(--ds-s2);
		justify-items: start;
	}
	.count {
		justify-self: end;
	}
	.row {
		display: flex;
		justify-content: flex-end;
		gap: var(--ds-s3);
	}
	/* phones: full-width buttons, main action first */
	@media (max-width: 480px) {
		.row {
			flex-direction: column-reverse;
		}
		.row > button {
			width: 100%;
		}
	}
	.go,
	.ghost,
	.chip {
		min-height: 44px;
		padding: 0 var(--ds-s4);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.go {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.chip {
		min-height: 36px;
		border-radius: var(--ds-r-pill);
		font-weight: var(--ds-w-heavy);
	}
	.link {
		padding: 0;
		background: none;
		border: 0;
		box-shadow: none;
		font-weight: var(--ds-w-heavy);
		text-decoration: underline;
	}
	.go:disabled,
	.ghost:disabled {
		opacity: 0.6;
	}
	.err {
		margin: 0;
		font-weight: var(--ds-w-bold);
		color: var(--ds-coral, #c2185b);
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
		gap: var(--ds-s4);
	}
	.card {
		display: grid;
		gap: 2px;
		align-content: start;
		font-weight: var(--ds-w-heavy);
		line-height: 1.25;
	}
	.card.off {
		opacity: 0.55;
	}
	.poster {
		position: relative;
		display: block;
		aspect-ratio: 2 / 3;
		overflow: hidden;
		margin-bottom: var(--ds-s1);
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
	}
	.tick {
		position: absolute;
		top: var(--ds-s2);
		left: var(--ds-s2);
		width: 22px;
		height: 22px;
		margin: 0;
	}
	.name {
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
</style>
