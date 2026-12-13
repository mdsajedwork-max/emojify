<!-- One guide, live: its titles in order, my progress, and the check for new titles. Detail page: Back button, no bottom nav. -->
<script lang="ts">
	import { page } from '$app/state';
	import { EmptyState, Skeleton } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import GuideCheck from '#lib/app/GuideCheck.svelte';
	import GuideEditor from '#lib/app/GuideEditor.svelte';
	import GuideBuilder, { type GuideRef } from '#lib/app/GuideBuilder.svelte';
	import AiKeyHint from '#lib/app/AiKeyHint.svelte';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import { watchGuide, progressOf, coverOf, type Guide } from '#lib/guides.svelte.js';
	import { entryOf } from '#lib/list.svelte.js';

	const id = $derived(page.params.id ?? '');
	let g = $state<{ item: Guide | null; ready: boolean; failed: boolean }>({ item: null, ready: false, failed: false });
	let adder = $state({ open: false });
	// titles always in release order (unknown dates last), filtered by whether I've watched them
	const SHOWS = [
		{ id: 'all', label: 'All' },
		{ id: 'watched', label: 'Watched' },
		{ id: 'not', label: 'Not watched' }
	] as const;
	let show = $state<(typeof SHOWS)[number]['id']>('all');
	const released = $derived(
		[...(g.item?.items ?? [])].sort((a, b) => (a.date || a.year || '9999').localeCompare(b.date || b.year || '9999'))
	);
	const seen = (t: { type: 'movie' | 'tv'; id: number }) => entryOf(t)?.status === 'watched';
	const shown = $derived(show === 'all' ? released : released.filter((t) => seen(t) === (show === 'watched')));
	let editor = $state({ open: false });
	const ref = $derived<GuideRef | null>(
		g.item ? { id: g.item.id, name: g.item.name, about: g.item.about, titles: g.item.items.map((t) => `${t.name} (${t.year})`) } : null
	);
	// re-subscribes when the id changes; waits for the session (the rules allow only signed-in reads)
	$effect(() => {
		const cur = id;
		if (!session.user) return;
		g = { item: null, ready: false, failed: false };
		return watchGuide(
			cur,
			(item) => (g = { item, ready: true, failed: false }),
			() => (g = { item: null, ready: true, failed: true })
		);
	});

	const prog = $derived(g.item ? progressOf(g.item) : { watched: 0, total: 0 });
	const pct = $derived(prog.total ? Math.round((prog.watched / prog.total) * 100) : 0);
</script>

<svelte:head><title>{g.item?.name ?? 'Guide'} · Emojify</title></svelte:head>

<a class="back" href="/social" aria-label="Back to Guides">←</a>

{#if !g.ready}
	<Skeleton height="260px" />
{:else if g.failed}
	<EmptyState title="😵" text="Couldn't load this guide. Try again in a moment." />
{:else if !g.item}
	<EmptyState title="🗺️" text="This guide doesn't exist." />
{:else}
	{@const cover = coverOf(g.item)}
	<header class="hero">
		<span class="cover">{#if cover}<ProgressiveImg src={cover} />{/if}</span>
		<div>
			<h1>{g.item.name}</h1>
			<p class="ds-small ds-dim">{g.item.count} titles · {g.item.source === 'ai' ? 'Built with AI' : 'From TMDB'}</p>
			{#if g.item.summary}<p class="summary">{g.item.summary}</p>{/if}
		</div>
	</header>

	<div class="bar" role="progressbar" aria-label="Watched" aria-valuemin="0" aria-valuemax={prog.total} aria-valuenow={prog.watched}>
		<span style:width="{pct}%"></span>
	</div>
	<p class="ds-small">{prog.watched} of {prog.total} watched</p>

	<div class="actions">
		<GuideCheck id={g.item.id} checkedAt={g.item.checkedAt} />
		{#if hasAi()}
			<button class="go" onclick={() => (adder.open = true)}>✨ Add titles with AI</button>
		{/if}
		<button class="ghost" onclick={() => (editor.open = true)}><PaperIcon name="edit" size={16} /> Edit titles</button>
	</div>

	<div class="shows" role="tablist" aria-label="Show">
		{#each SHOWS as s (s.id)}
			<button role="tab" aria-selected={show === s.id} onclick={() => (show = s.id)}>{s.label}</button>
		{/each}
	</div>
	<PosterRow title="Titles" subtitle="In release order" items={shown} grid caption={(t) => (g.item?.skip.includes(`${t.type}-${t.id}`) ? '✨ Skippable' : undefined)} empty={g.item.items.length ? (show === 'watched' ? 'Nothing watched yet.' : 'You’ve watched them all. 🎉') : 'No titles yet.'} />
	<GuideBuilder bind:open={adder.open} guide={ref} />
	<GuideEditor bind:open={editor.open} id={g.item.id} items={g.item.items} />
{/if}

<style>
	.back {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		margin: var(--ds-s2) 0 var(--ds-s3);
		font-size: 20px;
		font-weight: var(--ds-w-heavy);
		text-decoration: none;
		color: var(--sk-ink);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		background: var(--sk-card);
	}
	.hero {
		display: grid;
		gap: var(--ds-s3);
		margin-bottom: var(--ds-s4);
	}
	.hero h1 {
		margin: 0 0 var(--ds-s1);
		font: var(--ds-t-h2);
	}
	.hero p {
		margin: 0;
	}
	.cover {
		position: relative;
		display: block;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.bar {
		height: 14px;
		margin-top: var(--ds-s2);
		overflow: hidden;
		background: var(--sk-card);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--sk-pri);
	}
	p {
		margin: var(--ds-s2) 0 0;
	}
	.summary {
		margin: var(--ds-s3) 0 0;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ds-s3);
		margin-top: var(--ds-s3);
	}
	.actions :global(.check) {
		margin-top: 0;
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
	.ghost {
		padding: 0 var(--ds-s5);
		min-height: 44px;
		background: var(--sk-card);
		color: var(--sk-ink);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	@media (min-width: 900px) {
		.hero {
			grid-template-columns: 360px 1fr;
			align-items: end;
		}
	}

	/* Emojify: full-bleed cover on phones, clean type, thin progress, flat buttons */
	:global([data-theme='emojify']) .hero {
		gap: var(--ds-s4);
		margin-bottom: var(--ds-s5);
	}
	:global([data-theme='emojify']) .cover {
		margin: calc(-1 * var(--ds-s6)) calc(-1 * var(--ds-gutter)) 0;
		border: 0;
		border-radius: 0;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .hero h1 {
		font-weight: 600;
		font-size: 22px;
		line-height: 28px;
		margin-bottom: 2px;
	}
	:global([data-theme='emojify']) .hero .ds-small {
		font-size: 13px;
		line-height: 18px;
	}
	:global([data-theme='emojify']) .summary {
		font-size: 15px;
		line-height: 22px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .bar {
		height: 6px;
		border: 0;
		background: var(--sk-track);
	}
	:global([data-theme='emojify']) .bar span {
		border-radius: 3px;
	}
	:global([data-theme='emojify']) .bar + p {
		font-size: 13px;
		line-height: 18px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .actions {
		gap: var(--ds-s2);
		margin-top: var(--ds-s4);
	}
	:global([data-theme='emojify']) .go,
	:global([data-theme='emojify']) .ghost {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		font-weight: 500;
		font-size: 14px;
	}
	:global([data-theme='emojify']) .go {
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .ghost {
		background: var(--ds-fill);
	}
	@media (min-width: 900px) {
		:global([data-theme='emojify']) .cover {
			margin: 0;
			border-radius: 16px;
		}
		:global([data-theme='emojify']) .hero {
			gap: var(--ds-s6);
		}
		:global([data-theme='emojify']) .hero h1 {
			font-size: 28px;
			line-height: 34px;
		}
	}
	.shows {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 4px;
		margin-top: var(--ds-s4);
		padding: 4px;
		border-radius: 12px;
		background: var(--ds-fill, var(--sk-track));
	}
	.shows button {
		min-height: 36px;
		border: 0;
		border-radius: 9px;
		background: none;
		color: var(--sk-ink);
		font: inherit;
		font-weight: 500;
	}
	.shows [aria-selected='true'] {
		box-shadow: inset 0 0 0 1.5px var(--sk-ink); /* outlined, not filled */
		font-weight: 600;
	}
</style>
