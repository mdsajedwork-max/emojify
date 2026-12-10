<!-- My List's Guides tab: franchises to watch in order, with my progress. Search finds saved guides and TMDB collections;
     when neither has it, the guide can be built with AI (needs my own Gemini key). -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { EmptyState, Skeleton, toast } from '#lib/ds/index.js';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import GuideTile from '#lib/app/GuideTile.svelte';
	import AiKeyHint from '#lib/app/AiKeyHint.svelte';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import { watchGuides, progressOf, coverOf, type Guide } from '#lib/guides.svelte.js';
	import GuideBuilder from '#lib/app/GuideBuilder.svelte';
	import { search, fromCollection, FranchiseError, type Found } from '#lib/franchise.js';

	let guides = $state<{ items: Guide[]; ready: boolean; failed: boolean }>({ items: [], ready: false, failed: false });
	// a page of 30 first; "Show more" widens the live query (the local cache resumes it, so only new guides cost reads)
	const PAGE = 30;
	let size = $state(PAGE);
	$effect(() => {
		if (!session.user) return;
		return watchGuides(
			(items) => Object.assign(guides, { items, ready: true, failed: false }),
			() => Object.assign(guides, { ready: true, failed: true }),
			size
		);
	});

	// started guides first (I've watched something in them); the list keeps its recent-first order within each group
	const started = (g: Guide) => progressOf(g).watched > 0;
	const sorted = $derived([...guides.items].sort((a, b) => Number(started(b)) - Number(started(a))));

	// search: the text waits 300 ms after the last keystroke; answers for an older text are dropped
	let q = $state('');
	let term = $state('');
	$effect(() => {
		const v = q.trim();
		const t = setTimeout(() => (term = v), 300);
		return () => clearTimeout(t);
	});
	let found = $state<{ term: string; data: Found } | null>(null);
	let searching = $state(false);
	$effect(() => {
		const t = term;
		if (!t || !session.user) {
			found = null;
			searching = false;
			return;
		}
		let stale = false;
		searching = true;
		search(t)
			.then((data) => !stale && (found = { term: t, data }))
			.catch((e) => {
				console.error(e);
				if (!stale) toast("Couldn't search. Try again.", { tone: 'danger' });
			})
			.finally(() => !stale && (searching = false));
		return () => (stale = true);
	});
	const results = $derived(found?.term === term ? found.data : null);

	let opening = $state(false);
	// the new-guide sheet, prefilled with the search text
	let builder = $state({ open: false, name: '' });
	function openBuilder(name: string) {
		builder = { open: true, name };
	}
	/** Creates (on first use) and opens a guide; the name is the search text. */
	async function open(run: () => Promise<{ id: string }>) {
		if (opening) return;
		opening = true;
		try {
			goto(`/guide/${(await run()).id}`);
		} catch (e) {
			console.error(e);
			toast(e instanceof FranchiseError ? e.message : 'Something went wrong. Try again.', { tone: 'danger' });
		} finally {
			opening = false;
		}
	}
</script>

<div class="searchrow">
	<form class="search" role="search" onsubmit={(e) => e.preventDefault()}>
		<label class="field ds-field">
			<span class="ds-sr">Search guides</span>
			<PaperIcon name="search" size={20} />
			<input type="search" bind:value={q} placeholder="Find a franchise, e.g. Star Wars" autocomplete="off" enterkeyhint="search" />
		</label>
	</form>
	<!-- without a Gemini key the sheet shows the add-a-key hint instead of the form -->
	<button class="plus" aria-label="New guide" title="New guide" onclick={() => openBuilder(q.trim())}>＋</button>
</div>

{#if term}
	{#if searching && !results}
		<Skeleton height="72px" />
	{:else if results}
		{#if results.stored.length}
			<h2><PaperIcon name="folder" size={22} /> In Emojify</h2>
			<ul class="grid">
				{#each results.stored as s (s.id)}
					<li><GuideTile href="/guide/{s.id}" cover={s.cover} name={s.name} sub="{s.count} titles" /></li>
				{/each}
			</ul>
		{/if}
		{#if results.tmdb.length}
			<h2><PaperIcon name="globe" size={22} /> From TMDB</h2>
			<ul class="grid">
				{#each results.tmdb as t (t.collectionId)}
					<li>
						<GuideTile cover={t.cover} name={t.name} sub="Create from TMDB" disabled={opening} onclick={() => open(() => fromCollection(t.collectionId))} />
					</li>
				{/each}
			</ul>
		{/if}
		{#if !results.stored.length && !results.tmdb.length}
			<EmptyState title="🔎" text="Nothing called “{term}” yet.">
				{#snippet action()}
					{#if hasAi()}
						<button class="go" onclick={() => openBuilder(q.trim())}>✨ Build with AI</button>
					{:else}
						<AiKeyHint text="Add your Gemini key to build a guide for “{term}” with AI." />
					{/if}
				{/snippet}
			</EmptyState>
		{/if}
	{/if}
{:else if !guides.ready}
	<Skeleton height="220px" />
{:else if guides.failed}
	<EmptyState title="😵" text="Couldn't load guides. Try again in a moment." />
{:else if !sorted.length}
	<EmptyState title="🗺️" text="No guides yet. Search for a franchise to start one." />
{:else}
	<ul class="grid">
		{#each sorted as g (g.id)}
			{@const p = progressOf(g)}
			<li>
				<GuideTile href="/guide/{g.id}" cover={coverOf(g)} name={g.name} sub="{p.watched}/{p.total} watched" />
			</li>
		{/each}
	</ul>
	{#if guides.items.length >= size}
		<button type="button" class="more" onclick={() => (size += PAGE)}>Show more</button>
	{/if}
{/if}

<GuideBuilder bind:open={builder.open} name={builder.name} />

<style>
	.more {
		display: block;
		margin: var(--ds-s4) auto 0;
	}
	.searchrow {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		margin-bottom: var(--ds-s4);
	}
	.search {
		flex: 1;
		min-width: 0;
	}
	.plus {
		flex: none;
		width: 48px;
		height: 48px;
		padding: 0;
		font-size: 24px;
		font-weight: var(--ds-w-heavy);
		line-height: 1;
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.field {
		gap: var(--ds-s2);
		padding-left: var(--ds-s3);
	}
	h2 {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		margin: var(--ds-s6) 0 var(--ds-s3);
	}
	.grid {
		display: grid;
		gap: var(--ds-s5) var(--ds-s4);
		margin: 0;
		padding: 0;
		list-style: none;
		grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
	}
	.go {
		padding: 0 var(--ds-s5);
		min-height: 44px;
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.go:disabled {
		opacity: 0.6;
	}

	/* Emojify: flat yellow buttons, quiet headings, phone-first 2-col grid */
	:global([data-theme='emojify']) .plus {
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: 12px;
		color: #1a1a1a;
		font-weight: 400;
	}
	:global([data-theme='emojify']) .go {
		border: 0;
		border-radius: 12px;
		color: #1a1a1a;
		font-weight: 500;
	}
	:global([data-theme='emojify']) h2 {
		font-weight: 400;
		font-size: 18px;
		line-height: 24px;
	}
	:global([data-theme='emojify']) .grid {
		gap: var(--ds-s4) var(--ds-s3);
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	@media (min-width: 600px) {
		:global([data-theme='emojify']) .grid {
			grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
		}
	}

	/* Emojify: search field and + joined, no gap */
	:global([data-theme='emojify']) .searchrow {
		gap: 0;
	}
	:global([data-theme='emojify']) .search .field {
		border-top-right-radius: 0;
		border-bottom-right-radius: 0;
	}
	:global([data-theme='emojify']) .plus {
		border-top-left-radius: 0;
		border-bottom-left-radius: 0;
	}
</style>
