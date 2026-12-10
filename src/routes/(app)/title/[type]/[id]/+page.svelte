<script lang="ts">
	import { Modal } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import ProgressiveImg from '#lib/app/ProgressiveImg.svelte';
	import PaperIcon, { STATUS_ICON } from '#lib/app/PaperIcon.svelte';
	import RatingFace from '#lib/app/RatingFace.svelte';
	import FitButton from '#lib/app/FitButton.svelte';
	import { list, entryOf, statusInfo } from '#lib/list.svelte.js';

	let { data } = $props();
	const t = $derived(data.title);
	let trailer = $state(false);
	let sheet = $state(false);
	let sheetLoaded = $state(false); // set on the first open
	let review = $state(false); // open the sheet on the review (an episode tick finished the show)
	let watched = $state(false); // open the sheet on marking it watched
	// Emojify's bar: one tap to Planning to watch (Firestore code loads on demand)
	let planning = $state(false);
	async function plan() {
		if (planning || entry?.status === 'planning') return;
		planning = true;
		try {
			const [{ setStatus }, { toast }] = await Promise.all([import('#lib/watchlist.svelte.js'), import('#lib/ds/index.js')]);
			await setStatus(t, 'planning');
			toast(`${t.name}: ${statusInfo('planning').label}`);
		} catch (e) {
			console.error(e);
			const { toast } = await import('#lib/ds/index.js');
			toast("Couldn't update My List. Try again.", { tone: 'danger' });
		} finally {
			planning = false;
		}
	}
	$effect(() => {
		if (sheet) sheetLoaded = true;
	});

	const entry = $derived(entryOf(t));
	const status = $derived(entry && statusInfo(entry.status));
	// TMDB says this show is running again: drop its ended mark so the new-season check includes it.
	// Loaded on demand, so this catalog page doesn't download Firestore.
	$effect(() => {
		if (entry?.ended && t.ended === false)
			void import('#lib/watchlist.svelte.js').then((w) => w.clearEnded(t)).catch((e) => console.error(e));
	});

	const date = $derived(
		t.date ? new Date(t.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : ''
	);
</script>

<svelte:head><title>{t.name} · Emojify</title></svelte:head>

<button class="back ds-back" onclick={() => history.back()} aria-label="Back">←</button>

<article>
	<div class="backdrop">
		{#if t.backdrop}<div class="fill" aria-hidden="true"><ProgressiveImg src={t.backdrop} /></div>{/if}
		<!-- Emojify: the trailer is a frosted round play button on the cover's corner (the bar's button is hidden) -->
		{#if t.trailer}
			<button class="cover-play" onclick={() => (trailer = true)} aria-label="Watch trailer" title="Watch trailer"
				><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg></button
			>
		{/if}
	</div>

	<header class="head">
		<div class="poster">
			{#if t.poster}<ProgressiveImg src={t.poster} alt="{t.name} poster" />{:else}<PaperIcon name="movies" size={56} />{/if}
		</div>
		<div class="intro">
			<span class="badge">{t.kind}</span>
			<h1>{t.name}</h1>
			{#if t.tagline}<p class="tagline">“{t.tagline}”</p>{/if}
			<ul class="meta">
				{#if t.rating}<li><PaperIcon name="star" size={18} /> {t.rating} <span class="ds-dim">({t.votes.toLocaleString()})</span></li>{/if}
				{#if date}<li><PaperIcon name="calendar" size={18} /> {date}</li>{/if}
				{#if t.runtime}<li><PaperIcon name="clock" size={18} /> {t.runtime}</li>{/if}
			</ul>
		</div>
	</header>

	<div class="details">
	<div class="actions">
		{#if t.trailer}
			<button class="play" onclick={() => (trailer = true)}><PaperIcon name="play" size={20} /> <span class="long">Watch&nbsp;</span>trailer</button>
		{/if}
		<button class="keep" class:on={!!entry} aria-haspopup="dialog" disabled={!list.ready} onclick={() => (sheet = true)}>
			{#if status}
				<PaperIcon name={STATUS_ICON[status.id]} size={20} />
				{@const done = (entry?.seasons ?? []).filter((n) => n > 0).length}
				{status.label}{#if entry?.status === 'ongoing' && entry.totalSeasons && done}&nbsp;· S{done}/{entry.totalSeasons}{/if}
				{#if entry?.newSeason}<span aria-label="new season">🆕</span>{:else if entry?.newEpisodes}<span aria-label="new episodes">🆕</span>{/if}
				{#if entry?.review}<RatingFace rating={entry.review.rating} size={22} />{/if}
				<span aria-hidden="true">▾</span>
			{:else}
				<PaperIcon name="list" size={22} /> <span class="long">Add to&nbsp;</span>My List <span aria-hidden="true">▾</span>
			{/if}
		</button>
		<!-- Emojify: Planning and Watched in one tap, every other choice (dropped, folders, review) behind + -->
		<button class="emo" class:on={entry?.status === 'planning'} disabled={!list.ready || planning} onclick={plan}
			><PaperIcon name={STATUS_ICON.planning} size={20} />Planning</button
		>
		<button class="emo" class:on={entry?.status === 'watched'} disabled={!list.ready} onclick={() => ((watched = true), (sheet = true))}
			><PaperIcon name={STATUS_ICON.watched} size={20} />{statusInfo('watched').label}</button
		>
		<button class="emo more" aria-haspopup="dialog" aria-label="More list options" disabled={!list.ready} onclick={() => (sheet = true)}
			><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button
		>
	</div>
	<!-- the sheet and its Firestore code load on first open, then stay mounted for their close animation -->
	{#if sheetLoaded}
		{#await import('#lib/app/ListSheet.svelte') then { default: ListSheet }}
			<ListSheet {t} seasons={t.seasons} bind:open={sheet} bind:review bind:watched />
		{/await}
	{/if}

	{#if t.genres.length}
		<ul class="genres" aria-label="Genres">
			{#each t.genres as g, i (i)}<li>{g}</li>{/each}
		</ul>
	{/if}

	<section>
		<h2>Story</h2>
		<p class="overview">{t.overview || 'No description yet.'}</p>
	</section>

	{#if t.cast.length}
		<section aria-label="Cast">
			<h2>Cast</h2>
			<ul class="cast">
				{#each t.cast as c, i (`${c.id}-${i}`)}
					<li>
						<a href="/person/{c.id}" data-sveltekit-preload-data="tap">
							<span class="face">
								{#if c.photo}<img src={c.photo} alt="" loading="lazy" />{:else}<span aria-hidden="true">🙂</span>{/if}
							</span>
							<span class="cname">{c.name}</span>
							{#if c.role}<span class="ds-small ds-dim role">{c.role}</span>{/if}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if t.type === 'tv'}
		{#await import('#lib/app/Episodes.svelte') then { default: Episodes }}
			<Episodes {t} seasons={t.seasons} onfinish={() => ((review = true), (sheet = true))} />
		{/await}
	{/if}

	</div>

	{#if t.more.length}
		<PosterRow title="More like this" items={t.more} />
	{/if}

	<p class="tmdb ds-small ds-dim">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
</article>

<FitButton title={t} />

{#if t.trailer}
	<Modal bind:open={trailer} title="{t.name} · Trailer">
		{#if trailer}
			<div class="video">
				<iframe
					src="https://www.youtube-nocookie.com/embed/{t.trailer}?autoplay=1&rel=0"
					title="{t.name} trailer"
					allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
					allowfullscreen
				></iframe>
			</div>
		{/if}
		<div class="close"><button onclick={() => (trailer = false)}>Close</button></div>
	</Modal>
{/if}

<style>
	article {
		position: relative;
	}
	.back {
		position: relative;
		z-index: 2;
	}

	/* Mobile: backdrop on top as a framed card, poster overlapping its bottom edge. */
	.backdrop {
		position: relative;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--sk-sh);
	}
	.face img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	/* Mobile: the poster sits beside only the short bits (badge, meta); the title gets the full width
	   below, so long names wrap across the screen instead of stacking in a narrow column. */
	.head {
		display: grid;
		grid-template-columns: 104px 1fr;
		grid-template-rows: 1fr auto auto auto;
		grid-template-areas:
			'poster badge'
			'poster meta'
			'title title'
			'tag tag';
		column-gap: var(--ds-s4);
		margin-top: -48px;
		padding-inline: var(--ds-s3);
		position: relative;
	}
	.poster {
		grid-area: poster;
		position: relative;
	}
	.intro {
		display: contents;
	}
	.badge {
		grid-area: badge;
		align-self: end;
		justify-self: start;
	}
	.meta {
		grid-area: meta;
	}
	h1 {
		grid-area: title;
	}
	.tagline {
		grid-area: tag;
	}
	.poster {
		display: grid;
		place-items: center;
		aspect-ratio: 2 / 3;
		overflow: hidden;
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--sk-sh);
		font-size: 40px;
	}
	.badge {
		display: inline-block;
		padding: 2px var(--ds-s3);
		background: var(--sk-acc);
		color: var(--sk-on-pri);
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		border: var(--ds-bw-sm, 2.4px) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		box-shadow: var(--ds-sh-hard, 2px 2px 0 var(--sk-ink));
	}
	h1 {
		margin: var(--ds-s4) 0 var(--ds-s1);
		font: var(--ds-t-h1);
		overflow-wrap: anywhere; /* a single very long word can't push past the edge */
		text-wrap: balance;
	}
	.tagline {
		margin: 0;
		color: var(--sk-dim);
		font-style: italic;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s1) var(--ds-s4);
		margin: var(--ds-s3) 0 0;
		padding: 0;
		list-style: none;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-bold);
	}

	.actions {
		display: grid;
		gap: var(--ds-s3);
		margin-top: var(--ds-s5);
	}
	.play,
	.keep {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--ds-s2);
		min-height: 52px;
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font: var(--ds-t-body);
		font-weight: var(--ds-w-heavy);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--sk-sh);
		touch-action: manipulation;
	}
	.play:active,
	.keep:active:not(:disabled) {
		box-shadow: var(--ds-sh-press);
		translate: 4px 5px;
	}
	/* secondary: white until saved, then a pink "done" state */
	.keep {
		background: var(--sk-card);
		color: var(--sk-ink);
	}
	.keep.on {
		box-shadow: var(--ds-sh-hard, 6px 7px 0 var(--sk-acc));
	}
	.keep:disabled {
		opacity: 0.7;
		cursor: progress;
	}

	.genres {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
		margin: var(--ds-s5) 0 0;
		padding: 0;
		list-style: none;
	}
	.genres li {
		padding: 4px 12px;
		background: var(--sk-card);
		font: var(--ds-t-small);
		font-weight: var(--ds-w-bold);
		border: var(--ds-bw-sm, 2.4px) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		box-shadow: var(--ds-sh-hard, 3px 3px 0 var(--sk-soft));
	}

	section {
		margin-top: var(--ds-s6);
	}
	.overview {
		max-width: 68ch;
		line-height: 1.6;
	}

	.cast {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 92px;
		gap: var(--ds-s4);
		margin: 0 calc(-1 * var(--ds-gutter));
		padding: 2px var(--ds-gutter) 12px;
		list-style: none;
		overflow-x: auto;
		scrollbar-width: none;
		text-align: center;
	}
	.cast a {
		color: inherit;
		text-decoration: none;
		touch-action: manipulation;
	}
	.cast a:hover .cname {
		text-decoration: underline;
	}
	.cast a {
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 2px;
	}
	.face {
		display: grid;
		place-items: center;
		width: 76px;
		height: 76px;
		margin-bottom: var(--ds-s2);
		overflow: hidden;
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-pill);
		box-shadow: var(--ds-sh-hard, 3px 4px 0 var(--sk-soft));
		font-size: 32px;
	}
	.cname {
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		line-height: 1.2;
	}
	.role {
		line-height: 1.2;
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.video {
		aspect-ratio: 16 / 9;
		overflow: hidden;
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--ds-r-sm);
		background: var(--sk-ink);
	}
	.video iframe {
		width: 100%;
		height: 100%;
		border: 0;
	}
	.close {
		display: flex;
		justify-content: end;
		margin-top: var(--ds-s4);
	}
	.close button {
		padding: var(--ds-s2) var(--ds-s4);
	}

	.tmdb {
		margin-top: var(--ds-s7);
		text-align: center;
	}

	/* Laptop: poster left, details right, with the backdrop as a wide banner above. */
	@media (min-width: 900px) {
		.backdrop {
			aspect-ratio: 21 / 8;
		}
		/* Laptop: plenty of room, so the poster sits beside the whole intro block. */
		.head {
			grid-template-columns: 220px 1fr;
			grid-template-rows: none;
			grid-template-areas: 'poster intro';
			align-items: end;
			gap: var(--ds-s6);
			margin-top: -120px;
			padding-inline: var(--ds-s5);
		}
		.intro {
			display: block;
			grid-area: intro;
			min-width: 0;
			padding-top: 136px;
		}
		.badge {
			display: inline-block;
		}
		h1 {
			margin-top: var(--ds-s2);
			font: var(--ds-t-display);
		}
		.actions {
			display: flex;
		}
		.play,
		.keep {
			padding-inline: var(--ds-s6);
		}
		.cast {
			grid-auto-columns: 108px;
			margin-inline: 0;
			padding-inline: 2px 10px;
		}
	}

	.backdrop .fill {
		position: absolute;
		inset: 0;
	}
	.cover-play {
		display: none;
	}
	:global([data-theme='emojify']) .actions .play,
	:global([data-theme='emojify']) .actions .keep,
	.emo {
		display: none;
	}
	:global([data-theme='emojify']) .emo {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-width: 0;
		min-height: 48px;
		padding: 0 var(--ds-s3);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-weight: 500;
		font-size: 14px;
		white-space: nowrap;
		overflow: hidden;
	}
	:global([data-theme='emojify']) .emo.on {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .emo.more {
		order: -1;
		flex: none;
		width: 48px;
		padding: 0;
	}
	@media (max-width: 899px) {
		:global([data-theme='emojify']) .emo.more {
			width: auto;
		}
	}
	:global([data-theme='emojify']) .cover-play {
		position: absolute;
		right: var(--ds-s3);
		bottom: var(--ds-s3);
		z-index: 1;
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		padding: 0 0 0 2px;
		border: 0;
		border-radius: 50%;
		box-shadow: none;
		background: rgb(255 255 255 / 0.18);
		-webkit-backdrop-filter: blur(14px) saturate(1.4);
		backdrop-filter: blur(14px) saturate(1.4);
		color: #fff;
	}
	/* Emojify: full-bleed backdrop on phones, flat surfaces, quiet chips, Geist type scale */
	:global([data-theme='emojify']) .backdrop {
		margin: calc(-1 * var(--ds-s6)) calc(-1 * var(--ds-gutter)) 0;
		border: 0;
		border-radius: 0;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .head {
		padding-inline: 0;
	}
	:global([data-theme='emojify']) .poster {
		border: 0;
		border-radius: 12px;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .badge {
		padding: 0 10px;
		line-height: 22px;
		border: 0;
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-weight: 500;
		font-size: 12px;
	}
	:global([data-theme='emojify']) h1 {
		font-weight: 600;
		font-size: 22px;
		line-height: 28px;
	}
	:global([data-theme='emojify']) .tagline {
		font-size: 14px;
		line-height: 20px;
	}
	:global([data-theme='emojify']) .meta {
		font-weight: 400;
		font-size: 13px;
		line-height: 18px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .meta li {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	:global([data-theme='emojify']) .actions {
		grid-template-columns: 56px 1fr 1fr;
		gap: var(--ds-s2);
	}
	:global([data-theme='emojify']) .actions > :only-child {
		grid-column: 1 / -1;
	}
	:global([data-theme='emojify']) .play,
	:global([data-theme='emojify']) .keep {
		min-height: 48px;
		padding-inline: var(--ds-s3);
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		font-weight: 500;
		font-size: 14px;
	}
	:global([data-theme='emojify']) .play {
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .keep,
	:global([data-theme='emojify']) .keep.on {
		background: var(--ds-fill);
		box-shadow: none;
	}
	:global([data-theme='emojify']) .play:active,
	:global([data-theme='emojify']) .keep:active:not(:disabled) {
		translate: none;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .genres li {
		padding: 0 12px;
		line-height: 30px;
		border: 0;
		box-shadow: none;
		background: var(--ds-fill);
		font-weight: 500;
		font-size: 13px;
	}
	:global([data-theme='emojify']) section h2 {
		font-weight: 400;
		font-size: 18px;
		line-height: 24px;
		margin-bottom: var(--ds-s2);
	}
	:global([data-theme='emojify']) .overview {
		font-size: 15px;
		line-height: 22px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .face {
		width: 72px;
		height: 72px;
		border: 0;
		box-shadow: none;
	}
	:global([data-theme='emojify']) .cname {
		font-weight: 500;
		font-size: 13px;
		line-height: 18px;
	}
	:global([data-theme='emojify']) .role {
		font-size: 12px;
		line-height: 16px;
	}
	:global([data-theme='emojify']) .video {
		border: 0;
		border-radius: 12px;
	}
	:global([data-theme='emojify']) .close button {
		border: 0;
		box-shadow: none;
		border-radius: 12px;
		background: var(--ds-fill);
		font-weight: 500;
	}
	:global([data-theme='emojify']) .tmdb {
		display: none;
	}
	@media (min-width: 900px) {
		:global([data-theme='emojify']) .backdrop {
			margin: 0;
			border-radius: 16px;
		}
		:global([data-theme='emojify']) .head {
			padding-inline: var(--ds-s5);
		}
		:global([data-theme='emojify']) h1 {
			font-size: 32px;
			line-height: 38px;
		}
		:global([data-theme='emojify']) .actions {
			display: flex;
		}
		:global([data-theme='emojify']) .play,
		:global([data-theme='emojify']) .keep {
			padding-inline: var(--ds-s6);
		}
	}

	/* Emojify phones: short labels so two buttons fit one row */
	@media (max-width: 599px) {
		:global([data-theme='emojify']) .long {
			display: none;
		}
		:global([data-theme='emojify']) .play,
		:global([data-theme='emojify']) .keep {
			white-space: nowrap;
			overflow: hidden;
		}
	}

	/* Emojify phones: the buttons stay pinned to the bottom while the details scroll by,
	   then settle at the end of the details, just above "More like this" */
	@media (max-width: 899px) {
		:global([data-theme='emojify']) .details {
			display: flex;
			flex-direction: column;
		}
		:global([data-theme='emojify']) .actions {
			order: 99;
			position: sticky;
			bottom: 0;
			z-index: 3;
			margin: var(--ds-s5) calc(-1 * var(--ds-gutter)) 0;
			gap: 0;
			padding: 0 0 env(safe-area-inset-bottom);
			background: var(--sk-card);
		}
		/* edge to edge, no gaps: like the search filter sheet's buttons */
		:global([data-theme='emojify']) .actions .play,
		:global([data-theme='emojify']) .actions .keep,
		:global([data-theme='emojify']) .actions .emo {
			min-height: 56px;
			border-radius: 0;
		}
		:global([data-theme='emojify']) .actions .emo:not(.on) {
			background: var(--sk-card);
		}
		/* thin dividers between the bar's buttons */
		:global([data-theme='emojify']) .actions .emo + .emo {
			box-shadow: inset 1px 0 0 var(--sk-soft);
		}
		/* + sits first (moved by order), so its line is on its right */
		:global([data-theme='emojify']) .actions .emo.more {
			box-shadow: inset -1px 0 0 var(--sk-soft);
		}
		:global([data-theme='emojify']) .actions .keep {
			background: var(--sk-card);
		}
	}
</style>
