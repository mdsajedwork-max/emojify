<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { untrack } from 'svelte';
	import { EmptyState, Skeleton } from '#lib/ds/index.js';
	import ListGrid from '#lib/app/ListGrid.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import PersonRow from '#lib/app/PersonRow.svelte';
	import GuidesTab from '#lib/app/GuidesTab.svelte';
	import { list, folders, checkSeasons } from '#lib/watchlist.svelte.js';
	import { social, friendIds, community, getProfiles, findByEmail, type Profile } from '#lib/social.svelte.js';
	import { session } from '#lib/firebase.svelte.js';

	const TABS = [
		{ id: 'mine', label: 'List', icon: 'list' },
		{ id: 'guides', label: 'Guides', icon: 'scroll' },
		{ id: 'community', label: 'Social', icon: 'globe' }
	] as const;
	type Tab = (typeof TABS)[number]['id'];

	const tab = $derived<Tab>(TABS.some((t) => t.id === page.url.searchParams.get('tab')) ? (page.url.searchParams.get('tab') as Tab) : 'mine');
	// series with a newly aired season move back to Ongoing (once per app open; a failure leaves the list as it is)
	$effect(() => {
		// untrack: the check reads the list, and must not re-run this effect on every list change
		if (list.ready && !list.failed && session.user) untrack(() => checkSeasons()).catch((e) => console.error(e));
	});
	const pickTab = (id: Tab) => goto(id === 'mine' ? '?' : `?tab=${id}`, { replace: true, reset: false });
	// Community: people with public lists (not me)
	let people = $state<{ items: Profile[]; loading: boolean; failed: boolean }>({ items: [], loading: true, failed: false });
	let asked = false; // plain flag: fetch once per visit, even when the result is empty
	$effect(() => {
		if (tab !== 'community' || asked) return;
		asked = true;
		community()
			.then((items) => (people = { items: items.filter((p) => p.uid !== session.user?.uid), loading: false, failed: false }))
			.catch((e) => (console.error(e), (people = { items: [], loading: false, failed: true })));
	});

	// Friends: mutual follows, plus one-way in each direction
	let circle = $state<{ friends: Profile[]; following: Profile[]; followers: Profile[] }>({ friends: [], following: [], followers: [] });
	let circleFailed = $state(false);
	const seen = new Map<string, Profile | null>(); // profiles loaded this visit (null = no profile)
	let wanted = ''; // the id set of the latest request; older responses are ignored
	$effect(() => {
		if (tab !== 'community' || !social.ready) return;
		const f = friendIds();
		const out = social.following.filter((u) => !f.includes(u));
		const inn = social.followers.filter((u) => !f.includes(u));
		const ids = [...f, ...out, ...inn];
		const key = (wanted = [...ids].sort().join());
		const missing = ids.filter((u) => !seen.has(u));
		(missing.length ? getProfiles(missing) : Promise.resolve([]))
			.then((ps) => {
				const got = new Map(ps.map((p) => [p.uid, p]));
				missing.forEach((u) => seen.set(u, got.get(u) ?? null));
				if (key !== wanted) return;
				const pick = (us: string[]) => us.flatMap((u) => seen.get(u) ?? []);
				circle = { friends: pick(f), following: pick(out), followers: pick(inn) };
				circleFailed = false;
			})
			.catch((e) => {
				console.error(e);
				if (key === wanted) circleFailed = true;
			});
	});

	// Find by email
	let email = $state('');
	let finding = $state(false);
	let findMsg = $state('');
	let form = $state<HTMLElement>();
	async function find(e: SubmitEvent) {
		e.preventDefault();
		findMsg = '';
		const v = email.trim().toLowerCase();
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
			findMsg = 'Enter a full email address.';
			return;
		}
		if (v === session.user?.email?.toLowerCase()) {
			findMsg = "That's you 🙂";
			return;
		}
		finding = true;
		try {
			const uid = await findByEmail(v);
			if (uid) goto(`/u/${uid}`);
			else {
				findMsg = 'No Emojify user with that email yet.';
			}
		} catch (err) {
			console.error(err);
			findMsg = "Couldn't search right now. Try again.";
		} finally {
			finding = false;
		}
	}
</script>

<svelte:head><title>{TABS.find((t) => t.id === tab)?.label} · Emojify</title></svelte:head>

<h1 class="ds-sr">My List</h1>

<div class="tabs" role="tablist" aria-label="My List sections">
	{#each TABS as t (t.id)}
		<button role="tab" class="tab" aria-selected={tab === t.id} onclick={() => pickTab(t.id)}>
			<PaperIcon name={t.icon} size={20} />
			{t.label}
		</button>
	{/each}
</div>

<div role="tabpanel">
	{#if tab === 'mine'}
		{#if !list.ready}
			<Skeleton height="220px" />
		{:else if list.failed}
			<EmptyState title="😵" text="Couldn't load your list. Try again in a moment." />
		{:else}
			<ListGrid items={list.items} folders={folders.items} editable />
		{/if}
	{:else if tab === 'guides'}
		<GuidesTab />
	{:else}
		<h2 class="first"><PaperIcon name="family" size={26} /> Friends</h2>
		<form class="find" bind:this={form} onsubmit={find}>
			<label class="field ds-field">
				<span class="ds-sr">Friend's email</span>
				<span aria-hidden="true">✉️</span>
				<input type="email" bind:value={email} placeholder="Find a friend by email" autocomplete="off" enterkeyhint="search" />
			</label>
			<button class="go" disabled={finding}>{finding ? '…' : 'Find'}</button>
		</form>
		{#if findMsg}<p class="msg ds-small" role="status">{findMsg}</p>{/if}
		<p class="ds-small ds-dim">Follow each other to become friends 🤝</p>

		{#if !social.ready}
			<Skeleton height="72px" />
		{:else if circleFailed}
			<EmptyState title="😵" text="Couldn't load your friends. Try again in a moment." />
		{:else if !social.following.length && !social.followers.length}
			<EmptyState title="🤝" text="No friends yet. Find someone by their email and follow them." />
		{:else}
			{#each [['Friends', circle.friends], ['Follows you', circle.followers], ['You follow', circle.following]] as const as [title, ps] (title)}
				{#if ps.length}
					<h3>{title} <span class="ds-dim">{ps.length}</span></h3>
					<ul class="people">
						{#each ps as p (p.uid)}<PersonRow {p} />{/each}
					</ul>
				{/if}
			{/each}
		{/if}

		<h2><PaperIcon name="globe" size={26} /> Global</h2>
		<p class="ds-small ds-dim">Everyone's list is public. Tap a person to see what they saved.</p>
		{#if people.loading}
			<Skeleton height="72px" />
		{:else if people.failed}
			<EmptyState title="😵" text="Couldn't load the community. Try again in a moment." />
		{:else if !people.items.length}
			<EmptyState title="🌍" text="No one else is here yet. Invite a friend!" />
		{:else}
			<ul class="people">
				{#each people.items as p (p.uid)}<PersonRow {p} />{/each}
			</ul>
		{/if}
	{/if}
</div>

<style>
	/* segmented tabs: same ink + soft-shadow language as the bottom nav pill */
	.tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--ds-s1);
		padding: var(--ds-s1);
		margin-bottom: var(--ds-s5);
		background: var(--sk-card);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.tab {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
		min-width: 0;
		min-height: 40px;
		padding: 0 var(--ds-s1);
		border: var(--ds-bw-sm, 2.4px) solid transparent;
		border-radius: var(--ds-r-pill);
		background: none;
		box-shadow: none;
		color: var(--sk-dim);
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		white-space: nowrap;
		touch-action: manipulation;
	}
	.tab[aria-selected='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		border-color: var(--ds-edge, var(--sk-ink));
		box-shadow: var(--ds-sh-hard, 3px 3px 0 var(--sk-acc));
	}
	.tab:active {
		translate: 1px 1px;
	}

	h2 {
		margin-top: var(--ds-s7);
	}
	h2.first {
		margin-top: 0;
	}
	h3 {
		margin-top: var(--ds-s5);
	}
	.people {
		display: grid;
		gap: var(--ds-s3);
		margin: var(--ds-s3) 0 0;
		padding: 0;
		list-style: none;
	}
	@media (min-width: 900px) {
		.people {
			grid-template-columns: 1fr 1fr;
		}
	}

	.find {
		display: flex;
		gap: var(--ds-s3);
	}
	.field {
		gap: var(--ds-s2);
		padding-left: var(--ds-s3);
	}
	.go {
		padding: 0 var(--ds-s5);
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
	}
	.msg {
		margin: var(--ds-s3) 0 0;
		font-weight: var(--ds-w-bold);
	}

	/* Emojify: flat segmented control, quiet headings, flat find form */
	:global([data-theme='emojify']) .tabs {
		gap: 2px;
		padding: 3px;
		background: var(--ds-fill);
		border-radius: 12px;
	}
	/* Emojify: the tabs sit flush at the top of the page, edge to edge on phones */
	:global([data-theme='emojify']) .tabs {
		margin-top: calc(-1 * var(--ds-s6));
		border-radius: 0 !important;
	}
	@media (max-width: 899px) {
		:global([data-theme='emojify']) .tabs {
			margin-inline: calc(-1 * var(--ds-gutter));
			border-radius: 0;
		}
	}
	:global([data-theme='emojify']) .tab {
		min-height: 36px;
		border: 0;
		border-radius: 0;
		font-weight: 500;
		font-size: 13px;
		line-height: 18px;
	}
	:global([data-theme='emojify']) .tab[aria-selected='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .tab:active {
		translate: none;
	}
	:global([data-theme='emojify']) h2 {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		font-weight: 400;
		font-size: 18px;
		line-height: 24px;
		margin-bottom: var(--ds-s3);
	}
	:global([data-theme='emojify']) h3 {
		font-weight: 500;
		font-size: 14px;
		line-height: 18px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .go {
		min-height: 44px;
		border: 0;
		border-radius: 12px;
		color: #1a1a1a;
		font-weight: 500;
	}
	:global([data-theme='emojify']) .msg {
		font-weight: 400;
	}
	:global([data-theme='emojify']) .people {
		gap: var(--ds-s2);
	}

	/* Emojify Social: smaller section icons, tidy spacing, find row like the search field */
	:global([data-theme='emojify']) h2 :global(img) {
		width: 22px;
		height: 22px;
	}
	:global([data-theme='emojify']) h2 {
		margin-top: var(--ds-s6);
	}
	:global([data-theme='emojify']) h2.first {
		margin-top: var(--ds-s2);
	}
	:global([data-theme='emojify']) h3 {
		display: flex;
		gap: var(--ds-s2);
		margin: var(--ds-s5) 0 var(--ds-s2);
	}
	:global([data-theme='emojify']) .find {
		gap: var(--ds-s2);
	}
	:global([data-theme='emojify']) .find .field {
		flex: 1;
		min-width: 0;
	}
	:global([data-theme='emojify']) .msg,
	:global([data-theme='emojify']) [role='tabpanel'] > .ds-small {
		margin: var(--ds-s2) 0 var(--ds-s3);
		font-size: 13px;
		line-height: 18px;
	}

	/* Emojify: field and Find button joined, no gap */
	:global([data-theme='emojify']) .find {
		gap: 0;
	}
	:global([data-theme='emojify']) .find .field {
		border-top-right-radius: 0;
		border-bottom-right-radius: 0;
	}
	:global([data-theme='emojify']) .find .go {
		border-top-left-radius: 0;
		border-bottom-left-radius: 0;
	}
</style>
