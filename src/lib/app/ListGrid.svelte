<!-- A My List grid with status/folder chips (filter kept in ?f=). Editable = my own list: folder create/rename/delete/add titles. -->
<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { EmptyState, Modal, Toggle, toast } from '#lib/ds/index.js';
	import EmojiPick from '#lib/app/EmojiPick.svelte';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import {
		STATUSES,
		statusInfo,
		sections,
		setSection,
		badgeOf,
		createFolder,
		renameFolder,
		deleteFolder,
		toggleFolder,
		type Saved,
		FOLDER_EMOJI,
		type Folder,
		type Sections,
		type Status
	} from '#lib/watchlist.svelte.js';
	import type { Title } from '#lib/server/tmdb.js';
	import type { Season } from '#lib/seasons.js';
	import ListSheet from '#lib/app/ListSheet.svelte';
	import PaperIcon, { STATUS_ICON } from '#lib/app/PaperIcon.svelte';
	import { session } from '#lib/firebase.svelte.js';
	import { mine } from '#lib/me.svelte.js';

	let {
		items: all,
		folders = [],
		custom,
		editable = false,
		whose = 'Your',
		owner = ''
	}: { items: Saved[]; folders?: Folder[]; custom?: Sections; editable?: boolean; whose?: string; owner?: string } = $props();
	// someone else's list: "See all" opens their section, not mine
	// a public section or folder of my list: copy a link anyone can open, signed in or not (/s/<owner>/<id>)
	async function share(id: string, name: string) {
		const uid = mine.profile?.listOwner ?? session.user?.uid;
		if (!uid) return;
		const url = `${location.origin}/s/${uid}/${id}`;
		try {
			await navigator.clipboard.writeText(url);
			toast(`Link to ${name} copied`);
		} catch {
			toast("Couldn't copy the link", { tone: 'danger' });
		}
	}
	const seeAll = (id: string) => `/my-list/${id}${owner ? `?u=${owner}` : ''}`;

	// statuses as this list's owner named them; visitors (and my own profile page) don't see the hidden ones
	const cust = $derived(custom ?? sections.custom);
	const infos = $derived(STATUSES.map((s) => statusInfo(s.id, cust)));
	const statuses = $derived(editable ? infos : infos.filter((s) => s.public));
	const items = $derived(editable ? all : all.filter((x) => statusInfo(x.status, cust).public));

	const SECTIONS = ['ongoing', 'planning', 'watched', 'dropped'] as const;
	const PER_SECTION = 8;
	const f = $derived(page.url.searchParams.get('f') ?? '');
	const folder = $derived(folders.find((x) => x.id === f));
	const status = $derived(statuses.find((s) => s.id === f));
	const shown = $derived(status ? items.filter((s) => s.status === f) : folder ? items.filter((s) => s.folders.includes(f)) : items);
	const label = $derived(status ? status.label : folder ? `${folder.emoji} ${folder.name}` : `${whose} list`);

	function setF(id: string) {
		const u = new URL(page.url.href);
		if (id) u.searchParams.set('f', id);
		else u.searchParams.delete('f');
		goto(u, { replace: true, reset: false });
	}

	// this list's own review/progress (it may be someone else's list), not mine
	const badge = (t: Title) => badgeOf(t as Saved);

	let busy = $state(false);
	async function run(el: HTMLElement, job: () => Promise<unknown>, done?: string) {
		busy = true;
		try {
			await job();
			if (done) toast(done);
			return true;
		} catch (e) {
			console.error(e);
			const own = e instanceof Error && !(e as { code?: string }).code;
			toast(own ? e.message : "Couldn't update. Try again.", { tone: 'danger' });
			return false;
		} finally {
			busy = false;
		}
	}

	// new folder / edit a folder or a status: one small dialog
	type Naming = { open: boolean; kind: 'folder' | 'status'; id: string; name: string; emoji: string; pub: boolean };
	let naming = $state<Naming>({ open: false, kind: 'folder', id: '', name: '', emoji: FOLDER_EMOJI, pub: false });
	const editFolder = (x: Folder) => (naming = { open: true, kind: 'folder', id: x.id, name: x.name, emoji: x.emoji, pub: x.public });
	const editStatus = (id: Status) => {
		const s = statusInfo(id, cust);
		naming = { open: true, kind: 'status', id, name: s.label, emoji: '', pub: s.public };
	};
	async function submitName(e: SubmitEvent) {
		e.preventDefault();
		const el = e.currentTarget as HTMLElement;
		const { kind, id, name, emoji, pub } = naming;
		const ok = await run(el, async () => {
			if (kind === 'status') await setSection(id as Status, pub);
			else if (id) await renameFolder(id, name, emoji, pub);
			else setF(await createFolder(name, emoji, pub));
		}, kind === 'status' ? 'Saved' : id ? 'Folder renamed' : `Created ${name.trim()}`);
		if (ok) naming.open = false;
	}
	async function del(el: HTMLElement) {
		if (!folder || !confirm(`Delete “${folder.name}”? Its titles stay in My List.`)) return;
		const name = folder.name;
		if (await run(el, () => deleteFolder(folder.id), `Deleted ${name}`)) setF('');
	}

	let adding = $state(false);

	// ✏️ on a card: the same options sheet as the title page (series need their seasons first)
	let editing = $state<{ t: Title; seasons: Season[]; open: boolean } | null>(null);
	async function edit(t: Title) {
		if (busy) return;
		let seasons: Season[] = [];
		if (t.type === 'tv') {
			busy = true;
			const r = await fetch(`/api/seasons?id=${t.id}`).catch(() => null);
			busy = false;
			if (!r?.ok) return void toast("Couldn't load this show. Try again.", { tone: 'danger' });
			seasons = await r.json();
		}
		editing = { t, seasons, open: true };
	}
	const onEdit = $derived(editable ? edit : undefined);
</script>

<div class="chips" role="group" aria-label="Filter">
	<button class="chip" aria-pressed={!f || (!status && !folder)} onclick={() => setF('')}>All <span class="n">{items.length}</span></button>
	{#each statuses as s (s.id)}
		<button class="chip" aria-pressed={f === s.id} onclick={() => setF(s.id)}>
			<PaperIcon name={STATUS_ICON[s.id]} size={18} /> {s.label}{#if editable && !s.public}&nbsp;<span title="Private: only you see it" aria-label="private"><PaperIcon name="lock" size={16} /></span>{/if}
			<span class="n">{items.filter((x) => x.status === s.id).length}</span>
		</button>
	{/each}
	{#each folders as x (x.id)}
		<span class="fold" class:mine={editable}>
			<button class="chip" aria-pressed={f === x.id} onclick={() => setF(x.id)}
				>{x.emoji} {x.name}{#if editable && !x.public}&nbsp;<span title="Private: only you see it" aria-label="private"><PaperIcon name="lock" size={16} /></span>{/if}</button
			>
			{#if editable}
				<button class="chip edit" aria-label="Edit {x.name}" title="Rename, emoji, public or private"
					onclick={() => editFolder(x)}><PaperIcon name="edit" size={16} /></button
				>
			{/if}
		</span>
	{/each}
	{#if editable}
		<button class="chip new" onclick={() => (naming = { open: true, kind: 'folder', id: '', name: '', emoji: FOLDER_EMOJI, pub: false })}>＋ New folder</button>
	{/if}
</div>

{#if editable && folder}
	<div class="tools">
		<button disabled={busy} onclick={() => (adding = true)}>＋ Add titles</button>
		<button disabled={busy} onclick={() => editFolder(folder)}><PaperIcon name="edit" size={18} /> Edit</button>
		<button class="danger" disabled={busy} onclick={(e) => del(e.currentTarget)}>🗑️ Delete</button>
	</div>
{/if}

{#if !status && !folder && items.length}
	<!-- All: one row per status, newest 8 each; "See all" opens that status as a full grid -->
	{#each SECTIONS as id (id)}
		{@const s = statusInfo(id, cust)}
		{@const these = items.filter((x) => x.status === id)}
		{#if these.length}
			<PosterRow
				title={s.label}
				icon={STATUS_ICON[id]}
				locked={editable && !s.public}
				subtitle="{these.length} title{these.length === 1 ? '' : 's'}"
				items={these.slice(0, PER_SECTION)}
				more={these.length > PER_SECTION ? seeAll(id) : undefined}
				{badge}
				edit={onEdit}
			>
				{#snippet actions()}
					{#if editable}
						{#if s.public}<button class="edit-folder" aria-label="Share {s.label}" title="Copy share link" onclick={() => share(id, s.label)}><PaperIcon name="link" size={18} /></button>{/if}
						<button class="edit-folder" aria-label="Edit {s.label}" onclick={() => editStatus(id)}><PaperIcon name="edit" size={18} /> Edit</button>
					{/if}
				{/snippet}
			</PosterRow>
		{/if}
	{/each}
	<!-- then one row per folder; empty ones only on my own list, so they can be edited and filled -->
	{#each folders as x (x.id)}
		{@const these = items.filter((s) => s.folders.includes(x.id))}
		{#if these.length || editable}
			<PosterRow
				empty="Empty. Add titles from a title’s My List button."
				title="{x.emoji} {x.name}"
				locked={editable && !x.public}
				subtitle="{these.length} title{these.length === 1 ? '' : 's'}"
				items={these.slice(0, PER_SECTION)}
				more={these.length > PER_SECTION ? seeAll(x.id) : undefined}
				{badge}
				edit={onEdit}
			>
				{#snippet actions()}
					{#if editable}
						{#if x.public}<button class="edit-folder" aria-label="Share {x.name}" title="Copy share link" onclick={() => share(x.id, x.name)}><PaperIcon name="link" size={18} /></button>{/if}
						<button class="edit-folder" aria-label="Edit {x.name}" onclick={() => editFolder(x)}><PaperIcon name="edit" size={18} /> Edit</button>
					{/if}
				{/snippet}
			</PosterRow>
		{/if}
	{/each}
{:else if shown.length}
	<PosterRow title={label} icon={status ? STATUS_ICON[status.id] : undefined} locked={editable && !!(status ?? folder) && !(status ?? folder)!.public} subtitle="{shown.length} title{shown.length === 1 ? '' : 's'}" items={shown} grid {badge} edit={onEdit}>
		{#snippet actions()}
			{#if editable && status}
				<button class="edit-folder" aria-label="Edit {status.label}" onclick={() => editStatus(status.id)}><PaperIcon name="edit" size={18} /> Edit</button>
			{/if}
		{/snippet}
	</PosterRow>
{:else if folder}
	<EmptyState title={folder.emoji} text={editable ? 'This folder is empty. Tap “Add titles”, or use the My List button on any title.' : 'This folder is empty.'} />
{:else if status}
	<EmptyState text={editable ? `Nothing here yet. Set a title to “${status.label}” from its page.` : 'Nothing here yet.'}>
		{#snippet icon()}<PaperIcon name={STATUS_ICON[status.id]} size={56} />{/snippet}
	</EmptyState>
{:else}
	<EmptyState text={editable ? 'Nothing saved yet. Tap “Add to My List” on any title.' : 'Nothing saved yet.'}>
		{#snippet icon()}<PaperIcon name="ticket" size={56} />{/snippet}
	</EmptyState>
{/if}

{#if editing}
	<ListSheet t={editing.t} seasons={editing.seasons} bind:open={editing.open} />
{/if}

{#if editable}
	<Modal bind:open={naming.open} title={naming.kind === 'status' ? 'Edit section' : naming.id ? 'Edit folder' : 'New folder'}>
		<form onsubmit={submitName}>
			{#if naming.kind === 'status'}
				<!-- the 4 built-in sections keep their name and icon; only who sees them can change -->
				<div class="sec-icon"><PaperIcon name={STATUS_ICON[naming.id as Status]} size={44} /></div>
			{:else}
				<EmojiPick bind:value={naming.emoji} label="Folder emoji" />
			{/if}
			<div class="name">
				{#if naming.kind === 'folder'}<span class="preview" aria-hidden="true">{naming.emoji}</span>{/if}
				<input bind:value={naming.name} maxlength="40" placeholder="e.g. Date night" aria-label={naming.kind === 'status' ? 'Section name' : 'Folder name'} disabled={naming.kind === 'status'} />
				<button class="go" disabled={busy || !naming.name.trim()}>{naming.id ? 'Save' : 'Create'}</button>
			</div>
			<div class="vis">
				<div>
					<p class="strong"><PaperIcon name={naming.pub ? 'globe' : 'lock'} size={18} /> {naming.pub ? 'Public' : 'Private'}</p>
					<p class="ds-small ds-dim">
						{#if naming.kind === 'status'}{naming.pub ? 'People who visit your profile see these titles.' : 'Only you (and a linked account) see these titles.'}
						{:else}{naming.pub ? 'Shown on your profile to people who visit.' : 'Only you (and a linked account) see it.'}{/if}
					</p>
				</div>
				<Toggle label="Show on my profile" bind:checked={naming.pub} />
			</div>
		</form>
	</Modal>

	{#if folder}
		<Modal bind:open={adding} title="Add to {folder.name}">
			{#if items.length}
				<ul class="pick">
					{#each items as s (s.type + s.id)}
						{@const on = s.folders.includes(folder.id)}
						<li>
							<button aria-pressed={on} disabled={busy} onclick={(e) => run(e.currentTarget, () => toggleFolder(s, folder.id))}>
								<span class="thumb"><ProgressiveImg src={s.poster} /></span>
								<span class="grow">{s.name}</span>
								<span aria-hidden="true">{on ? '✅' : '⬜'}</span>
							</button>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="ds-dim">Save some titles first.</p>
			{/if}
		</Modal>
	{/if}
{/if}

<style>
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
	/* a folder chip and its edit button read as one pill */
	.fold {
		display: flex;
		flex: none;
	}
	.fold.mine > .chip:first-child {
		border-top-right-radius: 0;
		border-bottom-right-radius: 0;
	}
	.chip.edit {
		margin-left: -2px; /* share the border */
		padding: 6px 10px;
		border-top-left-radius: 0;
		border-bottom-left-radius: 0;
	}
	.edit-folder {
		padding: 4px 12px;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		border-radius: var(--ds-r-pill);
	}
	.chip.new {
		border-style: dashed;
	}
	.n {
		opacity: 0.7;
	}
	.vis {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ds-s3);
		margin-top: var(--ds-s4);
	}
	.strong {
		font-weight: var(--ds-w-heavy);
	}
	.vis p {
		margin: 0;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
		margin-top: var(--ds-s3);
	}
	.tools button {
		padding: 6px 12px;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
	}
	.danger {
		color: var(--ds-danger);
	}
	.name {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		margin-top: var(--ds-s3);
	}
	.preview {
		flex: none;
		font-size: 28px;
	}
	.sec-icon {
		display: flex;
		justify-content: center;
	}
	.name input {
		flex: 1;
		min-width: 0;
		height: 44px;
		padding: 0 var(--ds-s3);
		font-size: 16px;
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		background: var(--sk-card);
		color: var(--sk-ink);
	}
	.name button,
	.go {
		padding: 0 var(--ds-s4);
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font-weight: var(--ds-w-heavy);
	}
	.pick {
		display: grid;
		gap: var(--ds-s2);
		max-height: 60vh;
		margin: 0;
		padding: 2px;
		overflow-y: auto;
		list-style: none;
	}
	.pick button {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		width: 100%;
		padding: var(--ds-s2);
		text-align: left;
		font-weight: var(--ds-w-heavy);
	}
	.thumb {
		position: relative;
		flex: none;
		width: 36px;
		aspect-ratio: 2 / 3;
		overflow: hidden;
		background: var(--sk-track);
		border-radius: 6px;
	}
	.grow {
		flex: 1;
	}

	/* Emojify: flat filled chips, logo-yellow when selected */
	:global([data-theme='emojify']) .chip,
	:global([data-theme='emojify']) .edit-folder,
	:global([data-theme='emojify']) .tools button {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: 32px;
		padding: 0 12px;
		border: 0;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-weight: 500;
		font-size: 13px;
		line-height: 18px;
	}
	:global([data-theme='emojify']) .chip[aria-pressed='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .chip.edit {
		margin-left: 1px;
		padding: 0 10px;
	}
	:global([data-theme='emojify']) .chip.new {
		background: none;
		box-shadow: inset 0 0 0 1px var(--ds-edge);
	}
	:global([data-theme='emojify']) .edit-folder {
		color: var(--sk-dim);
		background: none;
	}
	:global([data-theme='emojify']) .tools button {
		border-radius: 10px;
	}
	:global([data-theme='emojify']) .danger {
		color: var(--ds-danger);
	}
	:global([data-theme='emojify']) .n {
		opacity: 0.6;
		font-weight: 400;
	}
	:global([data-theme='emojify']) .strong {
		font-weight: 500;
	}
	:global([data-theme='emojify']) .name input {
		border: 1px solid var(--ds-edge);
		border-radius: 12px;
	}
	:global([data-theme='emojify']) .name button,
	:global([data-theme='emojify']) .go {
		min-height: 44px;
		border: 0;
		border-radius: 12px;
		color: #1a1a1a;
		font-weight: 500;
	}
	:global([data-theme='emojify']) .pick button {
		border: 0;
		background: var(--ds-fill);
		border-radius: 12px;
		font-weight: 500;
	}
</style>
