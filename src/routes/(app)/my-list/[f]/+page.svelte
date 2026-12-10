<!-- "See all" of one My List section or folder, full screen: All / Movies / TV / Anime tabs and genre chips (no bottom nav).
     Tabs and genre live in ?k= and ?g=. -->
<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { EmptyState, Skeleton } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import PaperIcon, { STATUS_ICON } from '#lib/app/PaperIcon.svelte';
	import { list, folders, statusInfo, badgeOf, STATUSES, type Saved, type Folder } from '#lib/watchlist.svelte.js';
	import { listOf, foldersOf } from '#lib/social.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import type { Title } from '#lib/server/tmdb.js';

	const TABS = [
		{ id: '', label: 'All', has: (_: Saved) => true },
		{ id: 'movie', label: 'Movies', has: (x: Saved) => x.type === 'movie' }, // anime films too
		{ id: 'tv', label: 'TV', has: (x: Saved) => x.type === 'tv' },
		{ id: 'anime', label: 'Anime', has: (x: Saved) => x.kind === 'Anime' } // series and films
	] as const;

	const f = $derived(page.params.f ?? '');
	// ?u=<uid>: someone else's section or folder (from their profile), read once; only what they share
	const who = $derived(page.url.searchParams.get('u') ?? '');
	const other = $derived(!!who && who !== session.user?.uid);
	let theirs = $state<{ items: Saved[]; folders: Folder[]; ready: boolean }>({ items: [], folders: [], ready: false });
	$effect(() => {
		const u = who;
		if (!other) return;
		theirs = { items: [], folders: [], ready: false };
		Promise.all([listOf(u), foldersOf(u).catch(() => [])])
			.then(([l, fs]) => u === who && (theirs = { items: l.items, folders: fs, ready: true }))
			.catch((e) => (console.error(e), u === who && (theirs = { items: [], folders: [], ready: true })));
	});
	const all = $derived(other ? theirs.items : list.items);
	const ready = $derived(other ? theirs.ready : list.ready);
	const status = $derived(STATUSES.some((s) => s.id === f) ? statusInfo(f as Saved['status']) : null);
	const folder = $derived((other ? theirs.folders : folders.items).find((x) => x.id === f));
	const title = $derived(status ? status.label : folder ? `${folder.emoji} ${folder.name}` : 'My List');
	const these = $derived(all.filter((x) => (status ? x.status === f : x.folders.includes(f))));

	const k = $derived(TABS.find((t) => t.id === page.url.searchParams.get('k')) ?? TABS[0]);
	const g = $derived(page.url.searchParams.get('g') ?? '');
	function set(key: 'k' | 'g', v: string) {
		const u = new URL(page.url.href);
		if (v) u.searchParams.set(key, v);
		else u.searchParams.delete(key);
		if (key === 'k') u.searchParams.delete('g'); // a genre may not exist in the new tab
		goto(u, { replace: true, reset: false });
	}

	// genres saved on the list item (when it was added from a title page) come first; the rest are looked up once per device
	const STORE = 'emojify:genres';
	let genres = $state<Record<string, string[]>>(load());
	let loading = $state(false);
	let failed = $state(false);
	function load(): Record<string, string[]> {
		try {
			return JSON.parse(localStorage.getItem(STORE) ?? '{}');
		} catch {
			return {};
		}
	}
	const keyOf = (x: Title) => `${x.type}-${x.id}`;
	const known = (x: Title) => (x as Saved).genres ?? genres[keyOf(x)];
	const asked = new Set<string>(); // plain: each title is looked up at most once per visit, even if it failed
	$effect(() => {
		const missing = these.filter((x) => !known(x) && !asked.has(keyOf(x))).map(keyOf);
		if (!missing.length || loading) return;
		for (const x of missing) asked.add(x);
		loading = true;
		(async () => {
			const got: Record<string, string[]> = {};
			for (let i = 0; i < missing.length; i += 50) {
				const r = await fetch(`/api/genres?ids=${missing.slice(i, i + 50).join(',')}`).catch(() => null);
				if (!r?.ok) {
					failed = true;
					break;
				}
				Object.assign(got, await r.json());
			}
			genres = { ...genres, ...got };
			try {
				localStorage.setItem(STORE, JSON.stringify(genres));
			} catch {
				/* full storage: lookups just repeat next visit */
			}
			loading = false;
		})();
	});

	const inTab = $derived(these.filter(k.has));
	// chips: genres in this tab, most titles first
	const chips = $derived.by(() => {
		const n = new Map<string, number>();
		for (const x of inTab) for (const name of known(x) ?? []) n.set(name, (n.get(name) ?? 0) + 1);
		// a genre every title has (Animation in Anime) filters nothing, so it gets no chip
		return [...n].filter(([, c]) => c < inTab.length || inTab.length < 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	});
	const shown = $derived(g ? inTab.filter((x) => known(x)?.includes(g)) : inTab);
	const badge = (t: Title) => badgeOf(t as Saved);
</script>

<svelte:head><title>{title} · Emojify</title></svelte:head>

<header class="head">
	<a class="back" href="/my-list" aria-label="Back to My List">←</a>
	<h1>{#if status}<PaperIcon name={STATUS_ICON[status.id]} size={26} />{/if} {title}</h1>
</header>

<div class="tabs" role="tablist" aria-label="Kind">
	{#each TABS as t (t.id)}
		<button role="tab" class="tab" aria-selected={k.id === t.id} onclick={() => set('k', t.id)}>
			{t.label} <span class="n">{these.filter(t.has).length}</span>
		</button>
	{/each}
</div>

<div class="chips" role="group" aria-label="Genre">
	<button class="chip" aria-pressed={!g} onclick={() => set('g', '')}>All genres</button>
	{#each chips as [name, n] (name)}
		<button class="chip" aria-pressed={g === name} onclick={() => set('g', g === name ? '' : name)}>{name} <span class="n">{n}</span></button>
	{/each}
	{#if loading}<span class="chip wait" aria-live="polite">Loading genres…</span>{/if}
</div>
{#if failed}<p class="ds-small ds-dim">Some genres couldn't load. They'll retry next time.</p>{/if}

{#if !ready}
	<Skeleton height="220px" />
{:else if shown.length}
	<PosterRow title="{g ? `${g} · ` : ''}{k.id ? k.label : title}" subtitle="{shown.length} title{shown.length === 1 ? '' : 's'}" items={shown} grid {badge} />
{:else}
	<EmptyState text={these.length ? 'Nothing here with these filters.' : 'Nothing here yet.'}>
		{#snippet icon()}<PaperIcon name="ticket" size={56} />{/snippet}
	</EmptyState>
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		margin: var(--ds-s2) 0 var(--ds-s3);
	}
	.head h1 {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		margin: 0;
		font: var(--ds-t-h2);
	}
	.back {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		font-size: 20px;
		font-weight: var(--ds-w-heavy);
		text-decoration: none;
		color: var(--sk-ink);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		background: var(--sk-card);
	}
	.tabs {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: var(--ds-s2);
		margin-bottom: var(--ds-s3);
	}
	.tab {
		padding: 8px 4px;
		font-weight: var(--ds-w-heavy);
		white-space: nowrap;
	}
	.tab[aria-selected='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.chips {
		display: flex;
		gap: var(--ds-s2);
		margin: 0 calc(-1 * var(--ds-gutter));
		padding: 2px var(--ds-gutter) 8px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.chip {
		flex: none;
		padding: 6px 12px;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		white-space: nowrap;
		border-radius: var(--ds-r-pill);
		box-shadow: var(--ds-sh-hard, 3px 3px 0 var(--sk-soft));
	}
	.chip[aria-pressed='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		box-shadow: var(--ds-sh-hard, 3px 3px 0 var(--sk-acc));
	}
	.wait {
		border: var(--sk-bw) dashed var(--sk-soft);
		box-shadow: none;
	}
	.n {
		opacity: 0.7;
	}

	/* Emojify: title, a flat segmented kind control, flat filled genre chips */
	:global([data-theme='emojify']) .head h1 {
		font-weight: 600;
		font-size: 22px;
		line-height: 28px;
	}
	:global([data-theme='emojify']) .head h1 :global(img) {
		width: 24px;
		height: 24px;
	}
	:global([data-theme='emojify']) .tabs {
		gap: 2px;
		padding: 3px;
		background: var(--ds-fill);
		border-radius: 12px;
	}
	:global([data-theme='emojify']) .tab {
		min-height: 36px;
		padding: 0 4px;
		border: 0;
		border-radius: 10px;
		background: none;
		box-shadow: none;
		color: var(--sk-dim);
		font-weight: 500;
		font-size: 13px;
	}
	:global([data-theme='emojify']) .tab[aria-selected='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .chip {
		min-height: 32px;
		padding: 0 12px;
		border: 0;
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-weight: 500;
		font-size: 13px;
	}
	:global([data-theme='emojify']) .chip[aria-pressed='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .wait {
		display: inline-flex;
		align-items: center;
		background: none;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .n {
		opacity: 0.6;
		font-weight: 400;
	}
</style>
