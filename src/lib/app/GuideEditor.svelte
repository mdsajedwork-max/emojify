<!-- Edit a guide's titles by hand: search to add one, or remove one. Each change saves at once (the guide page is live). -->
<script lang="ts">
	import { Modal, toast } from '#lib/ds/index.js';
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import { editGuide, FranchiseError } from '#lib/franchise.js';
	import type { Item } from '#lib/server/franchise.js';
	import type { Title } from '#lib/server/tmdb.js';

	let { open = $bindable(false), id, items }: { open?: boolean; id: string; items: Item[] } = $props();

	const key = (t: { type: string; id: number }) => `${t.type}-${t.id}`;
	const have = $derived(new Set(items.map(key)));
	let busy = $state<string | null>(null); // key being saved

	// title search: waits 300 ms, then asks /api/search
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
		if (!v) {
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
	$effect(() => {
		if (open) q = '';
	});

	async function run(k: string, op: Parameters<typeof editGuide>[1], done: string) {
		busy = k;
		try {
			await editGuide(id, op);
			toast(done);
		} catch (e) {
			toast(e instanceof FranchiseError ? e.message : 'Something went wrong. Try again.');
		}
		busy = null;
	}
	const add = (t: Title) => run(key(t), { add: { type: t.type as 'movie' | 'tv', id: t.id } }, `Added ${t.name}`);
	const remove = (t: Item) => run(key(t), { remove: key(t) }, `Removed ${t.name}`);
</script>

<Modal bind:open title="Edit titles" sheet>
	<div class="wrap">
		<span class="ds-field box">
			<PaperIcon name="search" size={20} />
			<input type="search" bind:value={q} placeholder="Add a movie or series" autocomplete="off" aria-label="Search a title to add" />
		</span>
		{#if results.length}
			<ul class="list">
				{#each results as t (key(t))}
					<li>
						<span class="name">{t.name} <span class="ds-small ds-dim">{t.year || '—'} · {t.type === 'tv' ? 'Series' : 'Movie'}</span></span>
						{#if have.has(key(t))}
							<span class="ds-small ds-dim">In the guide</span>
						{:else}
							<button type="button" class="act" onclick={() => add(t)} disabled={!!busy}>{busy === key(t) ? '…' : 'Add'}</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		<p class="label">{items.length} titles</p>
		<ul class="list">
			{#each items as t (key(t))}
				<li>
					<span class="thumb"><ProgressiveImg src={t.poster} /></span>
					<span class="name">{t.name} <span class="ds-small ds-dim">{t.year || '—'} · {t.type === 'tv' ? 'Series' : 'Movie'}</span></span>
					<button type="button" class="act" onclick={() => remove(t)} disabled={!!busy} aria-label="Remove {t.name}">
						{busy === key(t) ? '…' : 'Remove'}
					</button>
				</li>
			{/each}
		</ul>
	</div>
</Modal>

<style>
	.wrap {
		display: grid;
		gap: var(--ds-s3);
	}
	.box {
		gap: var(--ds-s2);
		padding: 0 var(--ds-s3);
	}
	.label {
		margin: var(--ds-s2) 0 0;
		font-weight: var(--ds-w-heavy);
	}
	.list {
		display: grid;
		gap: var(--ds-s2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		min-height: 44px;
	}
	.thumb {
		position: relative;
		flex: none;
		width: 36px;
		aspect-ratio: 2 / 3;
		overflow: hidden;
		background: var(--sk-track);
		border-radius: 4px;
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.act {
		flex: none;
		min-width: 76px;
		min-height: 36px;
		padding: 0 var(--ds-s3);
		background: var(--sk-card);
		color: var(--sk-ink);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
	}
	.act:disabled {
		opacity: 0.5;
	}
</style>
