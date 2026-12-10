<!-- Emojify poster row: clear type steps (row heading > card title > year), flat posters. On AI rows the
     "Picked for you" line is left out: the AI icon by the heading says it. -->
<script lang="ts">
	import { badgeOf, entryOf } from '#lib/list.svelte.js';
	import RatingFace from '#lib/app/RatingFace.svelte';
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import { calm } from '#lib/ds/index.js';
	import type { Title } from '#lib/server/tmdb.js';
	import { untrack, type Snippet } from 'svelte';
	import PaperIcon, { type PaperName } from '#lib/app/PaperIcon.svelte';
	import ListSheet from '#lib/app/ListSheet.svelte';
	import { session } from '#lib/firebase.svelte.js';
	import { toast } from '#lib/ds/index.js';
	import type { Season } from '#lib/seasons.js';

	let {
		title,
		icon,
		locked = false,
		ai = false,
		subtitle = '',
		items,
		failed = false,
		more,
		grid = false,
		badge,
		actions,
		edit,
		empty,
		caption
	}: {
		title: string;
		/** a paper icon before the title */
		icon?: PaperName;
		/** private: a padlock after the title */
		locked?: boolean;
		/** the row was picked by AI: an AI mark at the right of the title */
		ai?: boolean;
		subtitle?: string;
		items: Title[];
		failed?: boolean;
		more?: string;
		grid?: boolean;
		badge?: (t: Title) => { text: string; rating?: number } | undefined;
		/** extra buttons at the right of the title (before "See all") */
		actions?: Snippet;
		/** shows an edit button on each card (My List: status, review, folders) */
		edit?: (t: Title) => void;
		/** text shown when there are no items (otherwise an empty row means "loading") */
		empty?: string;
		/** a line under each card's year (AI picks: why it was picked) */
		caption?: (t: Title) => string | undefined;
	} = $props();
	const seg = new Intl.Segmenter();

	// new picks replacing old ones (AI rows, "as you liked"): a quick wave, each card rises, swaps at the top, drops back
	const STEP = 45; // ms between cards
	const HALF = 170; // ms to the top of a card's rise (the swap)
	let shown = $state<Title[]>(untrack(() => items));
	let wave = $state(false);
	const ids = (l: Title[]) => l.map((t) => t.type + t.id).join();
	$effect(() => {
		const next = items;
		const prev = untrack(() => $state.snapshot(shown)) as Title[];
		if (!prev.length || !next.length || untrack(calm) || ids(prev) === ids(next)) return void (shown = next, wave = false);
		wave = true;
		const n = Math.max(prev.length, next.length);
		const timers = Array.from({ length: n }, (_, i) =>
			setTimeout(() => (i < next.length ? (shown[i] = next[i]) : null), i * STEP + HALF)
		);
		timers.push(setTimeout(() => ((shown = next), (wave = false)), n * STEP + 2 * HALF + 20));
		return () => timers.forEach(clearTimeout);
	});
	// ＋ on a card with no review yet: the title page's options sheet, right here (series need their seasons first)
	let adding = $state<{ t: Title; seasons: Season[]; open: boolean } | null>(null);
	let loading = false;
	async function add(t: Title) {
		if (loading) return;
		let seasons: Season[] = [];
		if (t.type === 'tv') {
			loading = true;
			const r = await fetch(`/api/seasons?id=${t.id}`).catch(() => null);
			loading = false;
			if (!r?.ok) return void toast("Couldn't load this show. Try again.", { tone: 'danger' });
			seasons = await r.json();
		}
		adding = { t, seasons, open: true };
	}
	// default: my own review (and series progress) on any title I've saved
	const mineBadge = (t: Title) => {
		const e = entryOf(t);
		return e && badgeOf(e);
	};
</script>

<section aria-label={title}>
	<header>
		<div>
			<h2>{#if icon}<PaperIcon name={icon} size={24} />&nbsp;{/if}{title}{#if locked}&nbsp;<PaperIcon name="lock" size={20} />{/if}{#if ai}&nbsp;<span class="ai" title="Picked by AI for you"><PaperIcon name="ai" size={22} /><span class="ds-sr">Picked by AI</span></span>{/if}</h2>
			{#if subtitle && !ai}<p class="sub">{subtitle}</p>{/if}
		</div>
		{#if actions || more}
			<div class="end">
				{@render actions?.()}
				{#if more}<a class="more" href={more}>See all <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg></a>{/if}
			</div>
		{/if}
	</header>

	{#if failed}
		<p class="ds-dim">Couldn't load titles, try again in a moment.</p>
	{:else if empty && !items.length}
		<p class="ds-small ds-dim">{empty}</p>
	{:else}
		<ul class="row" class:grid>
			{#each shown.length ? shown : Array(6) as t, i (i)}
				<li class:editable={!!edit} class:wave style:--i={i}>
					{#if t && edit}
						<button class="edit" aria-label="Edit {t.name}" title="Status, review, folders" onclick={() => edit(t)}><PaperIcon name="edit" size={18} /></button>
					{/if}
					{#if t}
						{@const b = (badge ?? mineBadge)(t)}
						<!-- preload on press, not hover: sweeping across a row must not fetch every title -->
						{#if !b && !edit && session.user}
							<!-- not watched or reviewed: manage it from here, without opening the title -->
							<span class="add-ovl"><button class="add" aria-label="Add {t.name} to my list" onclick={() => add(t)}>＋</button></span>
						{/if}
						<a class="card" href="/title/{t.type}/{t.id}" data-sveltekit-preload-data="tap">
							<span class="poster">
								{#key t.poster}<ProgressiveImg src={t.poster} />{/key}
								{#if t.rating}<span class="rate"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.3l-5.7 3 1.2-6.4-4.7-4.4 6.4-.8z" /></svg> {t.rating}</span>{/if}
								<!-- one emoji: a round badge; more (e.g. "🆕 S4 of 5 🤩"): a pill that grows -->
								{#if b}
									<span class="badge" class:pill={b.rating ? !!b.text : [...seg.segment(b.text)].length > 1}
										>{b.text}{#if b.rating}{#if b.text}&nbsp;{/if}<RatingFace rating={b.rating} size={18} />{/if}</span
									>
								{/if}
							</span>
							<span class="name">{t.name}</span>
							<span class="year">{t.year || '—'}</span>
							{#if caption?.(t)}<span class="caption">{caption(t)}</span>{/if}
						</a>
					{:else}
						<span class="ghost" aria-hidden="true"><span class="gp"></span><span class="gl"></span><span class="gl short"></span></span>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

{#if adding}
	<ListSheet t={adding.t} seasons={adding.seasons} bind:open={adding.open} />
{/if}

<style>
	/* type steps, phone first: heading 18/400 > card title 14/500 > year and meta 12/400 dim */
	section {
		margin-top: var(--ds-s6);
	}
	header {
		display: flex;
		align-items: end;
		justify-content: space-between;
		gap: var(--ds-s3);
		margin-bottom: var(--ds-s3);
	}
	h2 {
		margin: 0;
		font: 400 18px/24px var(--ds-font);
		letter-spacing: -0.02em;
	}
	.ai {
		display: inline-flex;
		vertical-align: -2px;
	}
	.sub {
		margin: 2px 0 0;
		font: var(--ds-t-small);
		color: var(--sk-dim);
	}
	.end {
		display: flex;
		flex: none;
		align-items: center;
		gap: var(--ds-s3);
	}
	.more {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		white-space: nowrap;
		font: var(--ds-t-small);
		font-weight: 500;
		color: var(--sk-dim);
		text-decoration: none;
	}

	.row {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 124px;
		gap: var(--ds-s3);
		margin: 0 calc(-1 * var(--ds-gutter));
		padding: 0 var(--ds-gutter);
		list-style: none;
		overflow-x: auto;
		scroll-snap-type: x proximity;
		scroll-padding-inline: var(--ds-gutter);
		scrollbar-width: none;
	}
	.row::-webkit-scrollbar {
		display: none;
	}
	li {
		position: relative;
		scroll-snap-align: start;
	}
	li.editable {
		position: relative;
	}
	/* over the poster's top-left corner (the rating sits top-right) */
	.edit {
		position: absolute;
		z-index: 1;
		top: var(--ds-s2);
		left: var(--ds-s2);
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		background: rgb(0 0 0 / 0.45);
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
	}

	.card {
		display: grid;
		gap: 2px;
		color: var(--sk-ink);
		text-decoration: none;
		touch-action: pan-x pan-y;
	}
	.poster {
		position: relative;
		display: block;
		aspect-ratio: 2 / 3;
		margin-bottom: var(--ds-s2);
		overflow: hidden;
		background: var(--sk-track);
		border-radius: 12px;
		transition: scale 0.12s;
	}
	.card:active .poster {
		scale: 0.97;
	}
	.rate {
		position: absolute;
		top: var(--ds-s2);
		right: var(--ds-s2);
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 2px 6px;
		background: rgb(0 0 0 / 0.55);
		color: #fff;
		font: 500 11px/14px var(--ds-font);
		border-radius: var(--ds-r-pill);
	}
	.rate :global(svg) {
		color: var(--ds-sun);
	}
	.badge {
		position: absolute;
		left: var(--ds-s2);
		bottom: var(--ds-s2);
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		font-size: 16px;
		line-height: 1; /* emoji fonts are taller than their size; keep the glyph inside the circle */
		background: var(--sk-card);
		border-radius: var(--ds-r-pill);
	}
	.badge.pill {
		width: auto;
		max-width: calc(100% - 2 * var(--ds-s2));
		height: 26px;
		padding: 0 8px;
		overflow: hidden;
		font: 500 12px/1 var(--ds-font);
		white-space: nowrap;
		color: var(--sk-ink);
	}
	.name {
		font: 500 14px/18px var(--ds-font);
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.year,
	.caption {
		font: 400 12px/16px var(--ds-font);
		color: var(--sk-dim);
	}
	.caption {
		margin-top: 2px;
	}

	/* loading: a poster-shaped placeholder and two text lines, same size as a real card */
	.ghost {
		display: grid;
		gap: 6px;
	}
	.gp {
		aspect-ratio: 2 / 3;
		margin-bottom: 2px;
		border-radius: 12px;
		background: var(--ds-fill);
	}
	.gl {
		height: 12px;
		border-radius: var(--ds-r-pill);
		background: var(--ds-fill);
	}
	.gl.short {
		width: 40%;
	}
	@media (prefers-reduced-motion: no-preference) {
		.ghost {
			animation: breathe 1.4s ease-in-out infinite;
		}
	}
	li.wave {
		animation: wave 340ms cubic-bezier(0.4, 0, 0.2, 1) calc(var(--i) * 45ms) both;
	}
	@keyframes wave {
		50% {
			translate: 0 -14px;
			opacity: 0.35;
		}
	}
	@keyframes breathe {
		50% {
			opacity: 0.5;
		}
	}

	/* grid mode: wraps instead of scrolling (search and results pages). Phone: 3 across */
	.row.grid {
		grid-auto-flow: row;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		grid-auto-columns: auto;
		column-gap: var(--ds-s3);
		row-gap: var(--ds-s5);
		margin-inline: 0;
		padding-inline: 0;
		overflow: visible;
	}
	@media (min-width: 600px) {
		.row.grid {
			grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		}
	}

	@media (min-width: 900px) {
		h2 {
			font-size: 20px;
			line-height: 26px;
		}
		.row.grid {
			grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
			column-gap: var(--ds-s4);
		}
		.row {
			grid-auto-columns: 150px;
			gap: var(--ds-s4);
			margin-inline: 0;
			padding-inline: 0;
			scroll-padding-inline: 0;
		}
		.card:hover .poster {
			scale: 1.02;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.poster {
			transition: none;
		}
	}
	/* the poster's box over the card, so ＋ sits at the poster's bottom-left where the review badge goes */
	.add-ovl {
		position: absolute;
		z-index: 1;
		top: 0;
		left: 0;
		width: 100%;
		aspect-ratio: 2 / 3;
		pointer-events: none;
	}
	.add {
		position: absolute;
		left: var(--ds-s2);
		bottom: var(--ds-s2);
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		background: rgb(0 0 0 / 0.45);
		-webkit-backdrop-filter: blur(10px);
		backdrop-filter: blur(10px);
		color: #fff;
		font-size: 18px;
		line-height: 1;
		pointer-events: auto;
	}
</style>
