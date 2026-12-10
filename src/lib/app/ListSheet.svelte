<!-- My List options for one title: status, emoji review (after "Watched" or "Dropped"), folders, remove.
     Series: "Watched" first lists the seasons to tick; all of them → review, some → Ongoing. -->
<script lang="ts">
	import { Modal, toast } from '#lib/ds/index.js';
	import EmojiPick from '#lib/app/EmojiPick.svelte';
	import PaperIcon, { STATUS_ICON } from '#lib/app/PaperIcon.svelte';
	import RatingFace from '#lib/app/RatingFace.svelte';
	import { mount, untrack } from 'svelte';
	import {
		STATUSES,
		statusInfo,
		NOTE_MAX,
		folders,
		entryOf,
		setStatus,
		setSeasons,
		seenNow,
		remove,
		toggleFolder,
		createFolder,
		FOLDER_EMOJI,
		type Status
	} from '#lib/watchlist.svelte.js';
	import type { Title } from '#lib/server/tmdb.js';
	import { airedCount, allSeasons, type Season } from '#lib/seasons.js';
	import { mine } from '#lib/me.svelte.js';
	import { setCover } from '#lib/social.svelte.js';

	/** seasons: a series' seasons (from its details); none = no season tracking */
	let {
		t,
		seasons = [],
		open = $bindable(false),
		review = $bindable(false), // open straight on the review
		watched = $bindable(false) // open straight on marking it watched (seasons, then the review)
	}: { t: Title; seasons?: Season[]; open?: boolean; review?: boolean; watched?: boolean } = $props();

	const entry = $derived(entryOf(t));
	const isCover = $derived(mine.profile?.cover?.type === t.type && mine.profile?.cover?.id === t.id);
	// series: aired seasons, and the ones ticked (watched before season tracking = all of them)
	const total = $derived(t.type === 'tv' ? airedCount(seasons) : 0);
	const ticked = $derived(entry?.seasons ?? (entry?.status === 'watched' ? allSeasons(total) : []));
	const choices = $derived(STATUSES.filter((s) => s.id !== 'ongoing').map((s) => statusInfo(s.id)));

	// the seasons step: ticks being edited, saved on "Save"
	let picked = $state<number[]>([]);
	const aired = $derived(seasons.filter((s) => s.n > 0 && s.aired).map((s) => s.n));
	const done = $derived(aired.filter((n) => picked.includes(n)).length);
	const flip = (n: number) => (picked = picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n]);
	const all = () => (picked = done === aired.length ? picked.filter((n) => !aired.includes(n)) : [...new Set([...picked, ...aired])]);

	async function saveSeasons(el: HTMLElement) {
		const full = done === total;
		let status = '';
		if (!(await run(el, async () => (status = await setSeasons(t, picked, total, true))))) return;
		// part-watched episodes keep a show Ongoing with no full season ticked
		if (!full) toast(status === 'ongoing' ? `${t.name}: Ongoing${done ? ` · S${done} of ${total}` : ''}` : `${t.name}: Planning to watch`);
		if (full) toReview();
		else open = false;
	}
	function toReview(as: 'watched' | 'dropped' = 'watched') {
		reviewAs = as;
		// a dropped title's review counts for what was watched: the whole movie, or a series' seasons/episodes so far
		covers = as !== 'dropped' ? '' : t.type === 'movie' ? 'the whole movie' : '';
		if (as === 'dropped' && total)
			seenNow(t, total)
				.then((s) => (covers = s || 'what you watched (no episodes ticked yet)'))
				.catch(() => (covers = 'the episodes you watched'));
		rating = entry?.review?.rating ?? 0;
		note = entry?.review?.note ?? '';
		step = 'review';
	}

	let step = $state<'options' | 'seasons' | 'review'>('options');
	let reviewAs = $state<'watched' | 'dropped'>('watched'); // the status the review saves with
	let covers = $state(''); // dropped: what the review counts for
	let rating = $state(0);
	let note = $state('');
	let newName = $state('');
	let newEmoji = $state(FOLDER_EMOJI);
	let busy = $state(false);

	// every open starts on the options
	$effect(() => {
		if (!open) return;
		step = 'options';
		untrack(() => {
			if (review) (toReview(entry?.status === 'dropped' ? 'dropped' : 'watched'), (review = false));
			else if (watched) {
				watched = false;
				if (total) (picked = [...ticked]), (step = 'seasons');
				else toReview('watched');
			}
		});
	});

	/** Run a write; friendly message for our own validation errors, generic one for Firestore. */
	// the saved toast leads with the paper face (a static copy: the toast lives in its own shadow DOM)
	function faceNode(r: number) {
		const box = document.createElement('span');
		box.style.cssText = 'display:inline-flex;vertical-align:-5px';
		mount(RatingFace, { target: box, props: { rating: r, size: 22 } });
		return box;
	}
	async function run(el: HTMLElement, job: () => Promise<unknown>, done?: string, lead?: () => Node) {
		busy = true;
		try {
			await job();
			if (done) toast(done, { lead: lead?.() });
			return true;
		} catch (e) {
			console.error(e);
			const own = e instanceof Error && !(e as { code?: string }).code;
			toast(own ? e.message : "Couldn't update My List. Try again.", { tone: 'danger' });
			return false;
		} finally {
			busy = false;
		}
	}

	async function choose(s: Status, el: HTMLElement) {
		if (s === 'watched' && total) {
			picked = [...ticked];
			step = 'seasons';
			return;
		}
		if (s === 'watched' || s === 'dropped') return toReview(s);
		const label = statusInfo(s).label;
		if (await run(el, () => setStatus(t, s, undefined, total), `${t.name}: ${label}`)) open = false;
	}

	async function saveReview(e: SubmitEvent) {
		e.preventDefault();
		const el = e.currentTarget as HTMLElement;
		if (!rating) {
			toast('Pick one emoji first', { tone: 'danger' });
			return;
		}
		if (await run(el, () => setStatus(t, reviewAs, { rating, note: note.trim() }, total), `Saved: ${t.name}`, () => faceNode(rating))) open = false;
	}

	async function skip(el: HTMLElement) {
		if (await run(el, () => setStatus(t, reviewAs, undefined, total), `${t.name}: ${statusInfo(reviewAs).label}`)) open = false;
	}

	async function addFolder(e: SubmitEvent) {
		e.preventDefault();
		const el = e.currentTarget as HTMLElement;
		const name = newName.trim();
		if (await run(el, async () => toggleFolder(t, await createFolder(name, newEmoji)), `Added to ${newEmoji} ${name}`)) {
			newName = '';
			newEmoji = FOLDER_EMOJI;
		}
	}
</script>

<Modal bind:open title={step === 'review' ? (reviewAs === 'dropped' ? `How was ${t.name} before you dropped it?` : `How was ${t.name}?`) : step === 'seasons' ? 'Which seasons did you watch?' : 'My List'}>
	{#if step === 'options'}
		{#if entry?.status === 'ongoing'}
			<p class="now">
				<PaperIcon name="tv" size={16} /> Ongoing · S{ticked.filter((n) => n > 0).length} of {total}
				{#if entry.newSeason}<span class="new-tag">🆕 New season</span>{:else if entry.newEpisodes}<span class="new-tag">🆕 New episodes</span>{/if}
			</p>
			{#if t.backdrop}
				<button
					class="opt cover"
					aria-pressed={isCover}
					disabled={busy}
					onclick={(e) => run(e.currentTarget, () => setCover(isCover ? null : t), isCover ? 'Profile cover removed' : `${t.name} is now your profile cover`)}
				>
					<img src={t.backdrop} alt="" />
					<span class="grow">{isCover ? '✓ Your profile cover' : '🖼️ Use as my profile cover'}</span>
					<span class="ds-small ds-dim">{isCover ? 'Remove' : 'Everyone sees it'}</span>
				</button>
			{/if}
			{#if entry.review}
				<p class="ds-small ds-dim">
					Your review <RatingFace rating={entry.review.rating} size={18} />{#if entry.review.seasons}&nbsp;· reviewed at S{entry.review.seasons}{/if}. Finish the
					show to edit it.
				</p>
			{/if}
		{/if}
		<div class="opts" role="group" aria-label="Status">
			{#each choices as s (s.id)}
				<button class="opt" aria-pressed={entry?.status === s.id} disabled={busy} onclick={(e) => choose(s.id, e.currentTarget)}>
					<PaperIcon name={STATUS_ICON[s.id]} size={22} />
					<span class="grow">{s.label}</span>
					{#if entry?.status === s.id && entry.review}<RatingFace rating={entry.review.rating} size={22} />{/if}
					{#if s.id === 'watched' && total}<span class="ds-small ds-dim">Pick seasons ›</span>
					{:else if entry?.status === s.id}<span class="ds-small ds-dim">{s.id === 'watched' || s.id === 'dropped' ? (entry.review ? 'Edit review' : 'Review') : 'Current'}</span>{/if}
				</button>
			{/each}
		</div>

		<h3><PaperIcon name="folder" size={20} /> Folders</h3>
		{#if folders.items.length}
			<div class="chips">
				{#each folders.items as f (f.id)}
					{@const on = !!entry?.folders.includes(f.id)}
					<button
						class="chip"
						aria-pressed={on}
						disabled={busy}
						onclick={(e) => run(e.currentTarget, () => toggleFolder(t, f.id), on ? `Removed from ${f.name}` : `Added to ${f.name}`)}
						>{on ? '✓ ' : ''}{f.emoji} {f.name}</button
					>
				{/each}
			</div>
		{/if}
		<form onsubmit={addFolder}>
			<div class="new">
				<span class="preview" aria-hidden="true">{newEmoji}</span>
				<input bind:value={newName} maxlength="40" placeholder="New folder name" aria-label="New folder name" />
				<button disabled={busy || !newName.trim()}>＋ Add</button>
			</div>
			<!-- the emoji choice appears once you start naming a folder -->
			{#if newName.trim()}<div class="emo"><EmojiPick bind:value={newEmoji} label="Folder emoji" /></div>{/if}
		</form>

		{#if entry}
			<button class="remove" disabled={busy} onclick={(e) => run(e.currentTarget, () => remove(t), 'Removed from My List').then((ok) => ok && (open = false))}>
				Remove from My List
			</button>
		{/if}
	{:else if step === 'seasons'}
		<button class="opt all" aria-pressed={done === aired.length} disabled={busy} onclick={all}>
			<span class="box" aria-hidden="true">{done === aired.length ? '✅' : '⬜'}</span>
			<span class="grow">All seasons</span>
			<span class="ds-small ds-dim">{done} of {total}</span>
		</button>
		<ul class="seasons" aria-label="Seasons">
			{#each seasons.filter((s) => s.n > 0).concat(seasons.filter((s) => s.n === 0)) as s (s.n)}
				{@const on = picked.includes(s.n)}
				<li>
					<button class="opt" aria-pressed={on} disabled={busy || !s.aired} onclick={() => flip(s.n)}>
						<span class="box" aria-hidden="true">{on ? '✅' : '⬜'}</span>
						<span class="grow">{s.name}</span>
						<span class="ds-small ds-dim">{s.aired ? `${s.episodes} eps` : 'Not aired yet'}</span>
					</button>
				</li>
			{/each}
		</ul>
		<div class="row">
			<button type="button" class="back" disabled={busy} onclick={() => (step = 'options')}>← Back</button>
			<button class="go" disabled={busy || (!done && !entry)} onclick={(e) => saveSeasons(e.currentTarget)}>
				{done === total ? 'Watched · Review ›' : done ? `Save · S${done} of ${total}` : 'Save'}
			</button>
		</div>
	{:else}
		<form onsubmit={saveReview}>
			{#if covers}<p class="ds-small ds-dim">Your review counts for <strong>{covers}</strong>{#if total}. Tick episodes on the title page to change that{/if}.</p>{/if}
			<div class="scale" role="radiogroup" aria-label="Your review, worst to best">
				{#each Array(10) as _, i (i)}
					<button
						type="button"
						role="radio"
						class="emo"
						aria-checked={rating === i + 1}
						aria-label="{i + 1} of 10"
						onclick={(e) => (rating = i + 1)}
							><RatingFace rating={i + 1} size={34} loop /></button
					>
				{/each}
			</div>
			<p class="ds-small ds-dim ends"><span>Hated it</span><span>Loved it</span></p>
			<label class="note">
				<span class="ds-small">Note (optional)</span>
				<textarea bind:value={note} maxlength={NOTE_MAX} rows="3" placeholder="What stuck with you?"></textarea>
				<span class="ds-small ds-dim count">{note.length}/{NOTE_MAX}</span>
			</label>
			<div class="row">
				<button type="button" class="back" disabled={busy} onclick={() => (step = total && reviewAs === 'watched' ? 'seasons' : 'options')}>← Back</button>
				<button type="button" class="ghost" class:cancel={entry?.status === reviewAs} disabled={busy} onclick={(e) => skip(e.currentTarget)}>{entry?.status === reviewAs ? 'Cancel' : 'Skip'}</button>
				<button class="go" disabled={busy}>Save review</button>
			</div>
		</form>
	{/if}
</Modal>

<style>
	.opts {
		display: grid;
		gap: var(--ds-s2);
	}
	.opt {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		min-height: 52px;
		padding: 0 var(--ds-s4);
		text-align: left;
		font-weight: var(--ds-w-heavy);
	}
	.opt[aria-pressed='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.opt[aria-pressed='true'] .ds-dim {
		color: inherit;
		opacity: 0.85;
	}
	.cover {
		margin-bottom: var(--ds-s3);
		overflow: hidden;
	}
	.cover img {
		flex: none;
		width: 64px;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 6px;
	}
	.grow {
		flex: 1;
	}
	.now {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ds-s2);
		margin: 0 0 var(--ds-s2);
		font-weight: var(--ds-w-heavy);
	}
	.new-tag {
		padding: 2px 10px;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		border-radius: var(--ds-r-pill);
		background: var(--ds-sun);
		color: var(--sk-ink);
	}
	.seasons {
		display: grid;
		gap: var(--ds-s2);
		margin: var(--ds-s3) 0 0;
		padding: 0;
		list-style: none;
	}
	.seasons .opt {
		width: 100%;
		min-height: 48px;
		font-weight: var(--ds-w-bold);
	}
	.opt:disabled {
		opacity: 0.45;
	}
	.all {
		width: 100%;
	}
	h3 {
		margin: var(--ds-s5) 0 var(--ds-s2);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
		margin-bottom: var(--ds-s3);
	}
	.chip {
		padding: 4px 12px;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		border-radius: var(--ds-r-pill);
	}
	.chip[aria-pressed='true'] {
		background: var(--sk-acc);
		color: var(--sk-on-pri);
	}
	.new {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
	}
	.preview {
		flex: none;
		font-size: 26px;
	}
	.emo {
		margin-top: var(--ds-s3);
	}
	.new input {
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
	.new button {
		padding: 0 var(--ds-s4);
		white-space: nowrap;
	}
	.remove {
		width: 100%;
		margin-top: var(--ds-s5);
		min-height: 48px;
		color: var(--ds-danger);
		font-weight: var(--ds-w-heavy);
	}

	.scale {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: var(--ds-s2);
	}
	.emo {
		aspect-ratio: 1;
		padding: 0;
		font-size: 28px;
		border-radius: var(--sk-r);
	}
	.emo[aria-checked='true'] {
		background: var(--ds-sun);
		box-shadow: var(--ds-sh-hard, 3px 3px 0 var(--sk-ink));
	}
	.ends {
		display: flex;
		justify-content: space-between;
		margin: var(--ds-s2) 0 var(--ds-s4);
	}
	.note {
		display: grid;
		gap: var(--ds-s1);
	}
	textarea {
		width: 100%;
		padding: var(--ds-s3);
		font: var(--ds-t-body);
		font-size: 16px;
		resize: vertical;
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		background: var(--sk-card);
		color: var(--sk-ink);
	}
	.count {
		justify-self: end;
	}
	.row {
		display: flex;
		justify-content: end;
		gap: var(--ds-s3);
		margin-top: var(--ds-s4);
	}
	.row button {
		padding: var(--ds-s2) var(--ds-s5);
		font-weight: var(--ds-w-heavy);
	}
	.back {
		margin-right: auto;
	}
	.go {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	/* Emojify: flat rows, joined folder field on an off-black band, edge-to-edge action bar */
	:global([data-theme='emojify']) .opt {
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: none;
		font-weight: 600;
	}
	:global([data-theme='emojify']) .opt:not([aria-pressed='true']):active {
		background: var(--ds-fill);
	}
	:global([data-theme='emojify']) .opt[aria-pressed='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	/* season rows: no fill, a round check on the right (as on the episode list) */
	:global([data-theme='emojify']) .opt:has(.box)[aria-pressed='true'] {
		background: none;
		color: var(--sk-ink);
	}
	:global([data-theme='emojify']) .opt:has(.box)[aria-pressed='true'] .ds-dim {
		color: var(--sk-dim);
		opacity: 1;
	}
	:global([data-theme='emojify']) .box {
		order: 1;
		flex: none;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1.5px var(--sk-soft);
		font-size: 0;
	}
	:global([data-theme='emojify']) [aria-pressed='true'] > .box {
		box-shadow: none;
		background: var(--sk-pri)
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231a1a1a' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5 9-10'/%3E%3C/svg%3E")
			center / 14px no-repeat;
	}
	:global([data-theme='emojify']) .chip {
		border: 0;
		border-radius: 999px;
		box-shadow: none;
		background: var(--ds-fill);
		font-weight: 500;
	}
	:global([data-theme='emojify']) .chip[aria-pressed='true'] {
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) h3 {
		font-weight: 600;
	}
	:global([data-theme='emojify']) .new {
		gap: 0;
		padding-left: var(--ds-s3);
		border-radius: 12px;
		background: #f0f0f0;
		overflow: hidden;
	}
	:global([data-theme='emojify'][data-mode='dark']) .new {
		background: #121212;
	}
	:global([data-theme='emojify']) .preview {
		font-size: 22px;
	}
	:global([data-theme='emojify']) .new input {
		height: 52px;
		border: 0;
		border-radius: 0;
		background: none;
	}
	:global([data-theme='emojify']) .new input:focus {
		outline: none;
	}
	:global([data-theme='emojify']) .new button {
		align-self: stretch;
		border: 0;
		border-radius: 0;
		box-shadow: none;
		background: var(--ds-sun);
		color: #1a1a1a;
		font-weight: 600;
	}
	:global([data-theme='emojify']) .new button:disabled {
		background: none;
		color: var(--sk-dim);
	}
	/* shorter emoji cells and note: the review fits a phone sheet without scrolling */
	:global([data-theme='emojify']) .scale .emo {
		aspect-ratio: auto;
		height: 48px;
		font-size: 26px;
	}
	:global([data-theme='emojify']) .emo[aria-checked='true'] {
		box-shadow: none;
	}
	:global([data-theme='emojify']) textarea {
		border: 0;
		height: 72px;
		border-radius: 12px;
		background: var(--ds-fill);
	}
	:global([data-theme='emojify']) .ends {
		margin-bottom: var(--ds-s3);
	}
	/* the dialog's body keeps no bottom padding under the action bar (it differs on phone and PC) */
	:global([data-theme='emojify'] :is(.body, .panel):has(.row)) {
		padding-bottom: 0 !important;
	}
	:global([data-theme='emojify']) .row {
		display: grid;
		grid-template-columns: 1fr 1fr 2fr;
		gap: 0;
		margin: var(--ds-s4) calc(-1 * var(--ds-s5)) 0;
		padding-bottom: env(safe-area-inset-bottom);
		background: var(--sk-card);
	}
	/* Emojify: Back already leaves without saving, so no Cancel beside it */
	:global([data-theme='emojify']) .row .cancel {
		display: none;
	}
	:global([data-theme='emojify']) .row:has(> :nth-child(2):last-child),
	:global([data-theme='emojify']) .row:has(> .cancel) {
		grid-template-columns: 1fr 2fr;
	}
	:global([data-theme='emojify']) .row button {
		min-height: 56px;
		margin: 0;
		padding: 0 var(--ds-s2);
		border: 0;
		border-radius: 0;
		box-shadow: none;
		background: var(--ds-fill);
		font-weight: 600;
		white-space: nowrap;
	}
	:global([data-theme='emojify']) .row .go {
		background: var(--ds-sun);
		color: #1a1a1a;
	}
</style>
