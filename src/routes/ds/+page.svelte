<script lang="ts">
	import { Avatar, Skeleton, EmptyState, Modal, Toggle, toast } from '#lib/ds/index.js';
	import PageSkeleton from '#lib/app/PageSkeleton.svelte';
	let skel = $state<'browse' | 'title' | 'grid'>('browse');

	let notify = $state(true);
	let modal = $state(false);
	let items = $state(['🍕 Pizza', '🌮 Taco', '🍣 Sushi']);

	const colors = ['card', 'ink', 'dim', 'soft', 'pri', 'acc', 'track'].map((c) => `--sk-${c}`);
	function del(item: string) {
		items = items.filter((i) => i !== item);
		toast(`Deleted ${item}`);
	}
</script>

<h1>Design system</h1>
<p class="ds-dim">The tokens and components the app uses. Dev only.</p>

<section>
	<h2>Colors</h2>
	<div class="row">
		{#each colors as c (c)}
			<div class="sw"><span style:background="var({c})"></span><code>{c}</code></div>
		{/each}
		<div class="sw"><span style:background="var(--ds-danger)"></span><code>--ds-danger</code></div>
	</div>
</section>

<section>
	<h2>Type</h2>
	<p style:font="var(--ds-t-display)">Display 40</p>
	<p style:font="var(--ds-t-h1)">Heading 28</p>
	<p style:font="var(--ds-t-h2)">Heading 21</p>
	<p>Body 15. The quick brown fox.</p>
	<p class="ds-small ds-dim">Small 13, dim.</p>
</section>

<section>
	<h2>Toggle</h2>
	<div class="row">
		<Toggle label="Notifications" bind:checked={notify} />
		<span class="ds-small ds-dim">{notify ? 'on' : 'off'}</span>
	</div>
</section>

<section>
	<h2>Avatars and skeletons</h2>
	<div class="grid">
		<div class="row"><Avatar name="Ada Lovelace" /><Avatar name="" /><Avatar src="/broken.png" name="Bob" size={56} /></div>
		<div>
			<Skeleton height="20px" width="60%" />
			<br />
			<Skeleton height="12px" />
		</div>
	</div>
</section>

<section>
	<h2>Modal and toast</h2>
	<div class="row">
		<button onclick={() => (modal = true)}>open modal</button>
		<button onclick={() => toast('Something broke.', { tone: 'danger' })}>danger toast</button>
	</div>
	<ul class="list">
		{#each items as item (item)}
			<li><div class="item">{item} <button onclick={() => del(item)}>Delete</button></div></li>
		{/each}
	</ul>
</section>

<section>
	<h2>Page skeletons</h2>
	<div class="row">
		{#each ['browse', 'title', 'grid'] as const as k (k)}
			<button aria-pressed={skel === k} onclick={() => (skel = k)}>{k}</button>
		{/each}
	</div>
	<PageSkeleton kind={skel} />
</section>

<section>
	<h2>Empty state</h2>
	<EmptyState title="No emoji yet" text="Pick a few to get started.">
		{#snippet action()}<button>Browse emoji</button>{/snippet}
	</EmptyState>
</section>

<Modal bind:open={modal} title="A modal">
	<p>It lands, traps focus, and closes on Escape.</p>
	<div class="row">
		<button onclick={() => (modal = false)}>Close</button>
	</div>
</Modal>

<style>
	section {
		margin-block: var(--ds-s7);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ds-s4);
		margin-block: var(--ds-s3);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: var(--ds-s5);
	}
	.sw {
		display: grid;
		gap: var(--ds-s1);
		justify-items: center;
	}
	.sw span {
		width: 56px;
		height: 56px;
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-sm);
	}
	.list {
		display: grid;
		gap: var(--ds-s4);
		padding: 0;
		list-style: none;
	}
	.item {
		padding: var(--ds-s3) var(--ds-s4);
		background: var(--sk-card);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--sk-sh);
	}
</style>
