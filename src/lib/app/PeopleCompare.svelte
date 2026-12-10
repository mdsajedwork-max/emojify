<!-- Profile page: compare your list with this person's. Two tabs: Lists (what you both have, what they finished that you
     haven't, what you finished that they haven't) and AI match (how your tastes match, from both lists). Their side is
     only what they share publicly. -->
<script lang="ts">
	import { Modal } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import AiKeyHint from '#lib/app/AiKeyHint.svelte';
	import AiOrb from '#lib/app/AiOrbGif.svelte';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { askMatch, cachedMatch, type Match } from '#lib/fit.js';
	import { list, type Saved } from '#lib/list.svelte.js';

	let { uid, name, items }: { uid: string; name: string; items: Saved[] } = $props();
	const first = $derived(name.split(' ')[0] || name);
	let open = $state(false);
	let tab = $state<'lists' | 'ai'>('lists');

	// ---- lists: matched by title; "finished" is the Watched status
	const key = (s: Saved) => `${s.type}-${s.id}`;
	const lists = $derived.by(() => {
		const me = new Map(list.items.map((s) => [key(s), s]));
		const them = new Map(items.map((s) => [key(s), s]));
		return {
			both: items.filter((s) => me.has(key(s))),
			theirs: items.filter((s) => s.status === 'watched' && me.get(key(s))?.status !== 'watched'),
			mine: list.items.filter((s) => s.status === 'watched' && them.get(key(s))?.status !== 'watched')
		};
	});

	// ---- AI match
	let match = $state<Match | null>(null);
	let busy = $state(false);
	let error = $state('');
	async function ask() {
		if (busy) return;
		busy = true;
		error = '';
		try {
			match = await askMatch(uid, name, items);
		} catch (e) {
			error = e instanceof Error ? e.message : 'Something went wrong. Try again.';
		}
		busy = false;
	}
	function openAi() {
		tab = 'ai';
		match = cachedMatch(uid) ?? null;
		if (!match && hasAi() && !error) ask();
	}
</script>

<button class="cmp" onclick={() => (open = true)}>⚖️ Compare</button>

<Modal bind:open title="You & {first}" sheet>
	<div class="tabs" role="tablist">
		<button role="tab" aria-selected={tab === 'lists'} onclick={() => (tab = 'lists')}>📋 Lists</button>
		<button role="tab" aria-selected={tab === 'ai'} onclick={openAi}>✨ AI match</button>
	</div>

	{#if tab === 'lists'}
		<p class="ds-small ds-dim note">From what {first} shares.</p>
		<PosterRow title="🤝 In both lists" items={lists.both} empty="Nothing in common yet." />
		<PosterRow title="👀 {first} finished, you haven't" items={lists.theirs} empty="You've finished everything {first} has." />
		<PosterRow title="🏁 You finished, {first} hasn't" items={lists.mine} empty="{first} has finished everything you have." />
	{:else if !hasAi()}
		<AiKeyHint text="Add your Gemini key and AI will tell you what you and {first} have in common." />
	{:else if busy}
		<div class="wait">
			<AiOrb thinking size={110} />
			<p class="ds-small ds-dim">Reading both lists…</p>
		</div>
	{:else if error}
		<p class="ds-small">{error}</p>
		<button class="go" onclick={ask}>Try again</button>
	{:else if match}
		<div class="score"><b>{match.score}%</b><span class="ds-small ds-dim">taste match</span></div>
		<p>{match.summary}</p>
		{#if match.common.length}
			<h3>🤝 In common</h3>
			<ul>{#each match.common as c (c)}<li>{c}</li>{/each}</ul>
		{/if}
		{#if match.differ.length}
			<h3>↔️ Where you differ</h3>
			<ul>{#each match.differ as d (d)}<li>{d}</li>{/each}</ul>
		{/if}
		{#if match.together.length}
			<h3>🍿 Watch together</h3>
			<ul>{#each match.together as t (t)}<li>{t}</li>{/each}</ul>
		{/if}
	{/if}
</Modal>

<style>
	.cmp,
	.go {
		min-height: 40px;
		padding: 0 var(--ds-s4);
		border: var(--sk-bw) solid var(--sk-ink);
		border-radius: var(--ds-r-pill);
		background: var(--sk-card);
		color: var(--sk-ink);
		font: inherit;
		font-weight: var(--ds-w-heavy);
	}
	.tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		padding: 4px;
		border-radius: 12px;
		background: var(--ds-fill, var(--sk-track));
	}
	.tabs button {
		min-height: 36px;
		border: 0;
		border-radius: 9px;
		background: none;
		color: var(--sk-ink);
		font: inherit;
		font-weight: 500;
	}
	.tabs [aria-selected='true'] {
		background: var(--sk-card);
	}
	.note {
		margin: var(--ds-s3) 0 0;
	}
	.wait {
		display: grid;
		justify-items: center;
		gap: var(--ds-s3);
		padding: var(--ds-s6) 0;
	}
	.score {
		display: flex;
		align-items: baseline;
		gap: var(--ds-s2);
		margin-top: var(--ds-s4);
	}
	.score b {
		font-size: 40px;
		line-height: 1;
	}
	h3 {
		margin: var(--ds-s4) 0 var(--ds-s2);
		font-size: 15px;
	}
	ul {
		display: grid;
		gap: var(--ds-s2);
		margin: 0;
		padding-left: 1.2em;
	}
	:global([data-theme='emojify']) .cmp,
	:global([data-theme='emojify']) .go {
		border: 0;
		background: var(--ds-fill);
	}
</style>
