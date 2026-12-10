<!-- Public profile: who they are, follow state, and their list. -->
<script lang="ts">
	import { page } from '$app/state';
	import { Avatar, EmptyState, Skeleton } from '#lib/ds/index.js';
	import { isVideo } from '#lib/ds/Avatar.svelte';
	import ListGrid from '#lib/app/ListGrid.svelte';
	import FollowButton from '#lib/app/FollowButton.svelte';
	import PeopleCompare from '#lib/app/PeopleCompare.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import { getProfile, listOf, foldersOf, social, type Profile } from '#lib/social.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import { mine as me } from '#lib/me.svelte.js';
	import { list, folders as myFolders, sections, type Folder, type Saved, type Sections } from '#lib/watchlist.svelte.js';

	const uid = $derived(page.params.uid ?? '');
	let state = $state<{ p: Profile | null; items: Saved[]; folders: Folder[]; custom: Sections; loading: boolean; failed: boolean }>({
		p: null,
		items: [],
		folders: [],
		custom: {},
		loading: true,
		failed: false
	});

	$effect(() => {
		const id = uid;
		state = { p: null, items: [], folders: [], custom: {}, loading: true, failed: false };
		// my own list is already live (watchlist); only read other people's (and only their public folders)
		const own = id === session.user?.uid;
		Promise.all([getProfile(id), own ? { items: [], custom: {} } : listOf(id), own ? [] : foldersOf(id).catch((e) => (console.error(e), []))])
			.then(([p, l, folders]) => id === uid && (state = { p, items: l.items, folders, custom: l.custom, loading: false, failed: false }))
			.catch((e) => (console.error(e), id === uid && (state = { p: null, items: [], folders: [], custom: {}, loading: false, failed: true })));
	});

	const mine = $derived(session.user?.uid === uid);
	// their chosen cover (a title's backdrop) is the profile's theme; mine updates live
	const cover = $derived((mine ? me.profile?.cover : state.p?.cover) ?? null);
	const items = $derived(mine ? list.items : state.items);
	// no cover chosen: their photo (or clip), frosted, stands in as the cover
	const photo = $derived((mine ? me.profile?.photo : state.p?.photo) ?? null);
	const friends = $derived(social.following.includes(uid) && social.followers.includes(uid));
</script>

<svelte:head><title>{state.p?.name ?? 'Profile'} · Emojify</title></svelte:head>

<button class="ds-back" onclick={() => history.back()} aria-label="Back">←</button>

{#if state.loading}
	<Skeleton height="96px" />
{:else if state.failed}
	<EmptyState title="😵" text="Couldn't load this profile. Try again in a moment." />
{:else if !state.p}
	<EmptyState title="🙈" text="We couldn't find that person." />
{:else}
	<header class="who" class:on-cover={!!(cover || photo)}>
		{#if cover || photo}
			<!-- the cover they chose (a title's backdrop) behind this row; none set: their photo, frosted (as in the account sheet) -->
			<div class="who-bg" class:sharp={!!cover} aria-hidden="true">
				{#if cover}<img src={cover.backdrop} alt="" />{:else if photo && isVideo(photo)}<video src={photo} muted loop playsinline autoplay></video>{:else if photo}<img src={photo} alt="" referrerpolicy="no-referrer" />{/if}
			</div>
			{#if cover}<a class="cover-name" href="/title/{cover.type}/{cover.id}">🖼️ {cover.name}</a>{/if}
		{/if}
		<Avatar src={state.p.photo} name={state.p.name} size={72} />
		<div class="id">
			<h1>{state.p.name}</h1>
			<p class="ds-small ds-dim">
				<PaperIcon name="list" size={14} /> {items.length} saved{#if friends} · 🤝 Friends{:else if social.followers.includes(uid) && !mine} · Follows you{/if}
			</p>
		</div>
		{#if !mine}<FollowButton uid={state.p.uid} name={state.p.name} />{/if}
	</header>
	{#if !mine && session.user}<div class="compare"><PeopleCompare uid={state.p.uid} name={state.p.name} {items} /></div>{/if}

	{#if items.length}
		<div class="list"><ListGrid {items} folders={mine ? myFolders.items : state.folders} custom={mine ? sections.custom : state.custom} whose={mine ? 'Your' : `${state.p.name.split(' ')[0]}'s`} owner={mine ? '' : uid} /></div>
	{:else}
		<EmptyState text="{mine ? 'You haven’t' : `${state.p.name.split(' ')[0]} hasn’t`} saved anything yet.">
			{#snippet icon()}<PaperIcon name="ticket" size={56} />{/snippet}
		</EmptyState>
	{/if}
{/if}

<style>
	.who {
		position: relative;
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
	}
	.id {
		flex: 1;
		min-width: 0;
	}
	h1 {
		margin: 0;
		font-weight: 600;
		font-size: 22px;
		line-height: 28px;
		overflow-wrap: anywhere;
	}
	.id p {
		display: flex;
		align-items: center;
		gap: 4px;
		margin: var(--ds-s1) 0 0;
		font-size: 13px;
		line-height: 18px;
	}

	/* on a cover: full-bleed on phones, name and count in white, the avatar's bottom pokes out of the cover */
	.who.on-cover {
		isolation: isolate;
		align-items: flex-end;
		min-height: 220px;
		margin: calc(-1 * var(--ds-s6)) calc(-1 * var(--ds-gutter)) 30px; /* bottom: room for the avatar hanging out */
		padding: var(--ds-s6) var(--ds-gutter) 8px;
		color: #fff;
	}
	.who.on-cover > :global(.av) {
		position: relative;
		z-index: 1;
		margin-bottom: -30px;
		border-radius: 50%;
		box-shadow: 0 0 0 4px var(--ds-bg);
	}
	.who.on-cover .ds-dim {
		color: rgb(255 255 255 / 0.7);
	}
	.who-bg {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		border-radius: inherit;
	}
	/* a soft blur that grows toward the bottom, so the name reads on any cover */
	.who-bg::before {
		content: '';
		position: absolute;
		inset: 35% 0 0;
		z-index: 1;
		-webkit-backdrop-filter: blur(12px);
		backdrop-filter: blur(12px);
		-webkit-mask: linear-gradient(transparent, #000 70%);
		mask: linear-gradient(transparent, #000 70%);
	}
	.who-bg :is(img, video) {
		position: absolute;
		inset: -32px;
		width: calc(100% + 64px);
		height: calc(100% + 64px);
		object-fit: cover;
		filter: blur(24px) saturate(1.3);
	}
	.who-bg.sharp :is(img, video) {
		inset: 0;
		width: 100%;
		height: 100%;
		filter: none;
	}
	.who-bg::after {
		content: '';
		position: absolute;
		inset: 0;
		background: rgb(0 0 0 / 0.55);
	}
	.who-bg.sharp::after {
		background: linear-gradient(rgb(0 0 0 / 0.25), rgb(0 0 0 / 0.7));
	}
	.cover-name {
		position: absolute;
		top: var(--ds-s2);
		right: var(--ds-s2);
		max-width: calc(100% - 2 * var(--ds-s2));
		padding: 0 10px;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		line-height: 22px;
		border-radius: var(--ds-r-pill);
		background: rgb(0 0 0 / 0.5);
		-webkit-backdrop-filter: blur(8px);
		backdrop-filter: blur(8px);
		color: #fff;
		font-size: 12px;
		font-weight: 500;
	}
	.list {
		margin-top: var(--ds-s6);
	}
	@media (min-width: 900px) {
		.who.on-cover {
			margin: 0 0 30px;
			padding-inline: var(--ds-s5);
			border-radius: 16px;
		}
	}
	.compare {
		display: flex;
		justify-content: flex-end;
		margin-top: var(--ds-s3);
	}
</style>
