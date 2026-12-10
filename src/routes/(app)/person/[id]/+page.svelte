<!-- A cast or crew member: who they are, what they're known for, and everything they're credited on. -->
<script lang="ts">
	import { EmptyState } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import PaperIcon from '#lib/app/PaperIcon.svelte';

	let { data } = $props();
	const p = $derived(data.person);

	const fmt = (d: string) => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
	const yearsBetween = (from: string, to: Date) => {
		const a = new Date(from);
		return to.getFullYear() - a.getFullYear() - (to < new Date(to.getFullYear(), a.getMonth(), a.getDate()) ? 1 : 0);
	};
	const age = $derived(p.born ? yearsBetween(p.born, p.died ? new Date(p.died) : new Date()) : null);

	let more = $state(false); // long biographies start folded
	const long = $derived(p.bio.length > 420);
</script>

<svelte:head><title>{p.name} · Emojify</title></svelte:head>

<button class="ds-back" onclick={() => history.back()} aria-label="Back">←</button>

<article>
	<header class="head">
		<div class="photo">
			{#if p.photo}<img src={p.photo} alt="{p.name}" />{:else}<span aria-hidden="true">🙂</span>{/if}
		</div>
		<div class="intro">
			{#if p.dept}<span class="badge">{p.dept}</span>{/if}
			<h1>{p.name}</h1>
			<ul class="meta">
				{#if p.born}
					<li><span aria-hidden="true">🎂</span> {fmt(p.born)}{#if !p.died && age !== null} <span class="ds-dim">({age})</span>{/if}</li>
				{/if}
				{#if p.died}<li><span aria-hidden="true">🕊️</span> {fmt(p.died)}{#if age !== null} <span class="ds-dim">(aged {age})</span>{/if}</li>{/if}
				{#if p.place}<li><span aria-hidden="true">📍</span> {p.place}</li>{/if}
				<li><PaperIcon name="movies" size={16} /> {p.titles.length} title{p.titles.length === 1 ? '' : 's'}</li>
			</ul>
		</div>
	</header>

	<section>
		<h2>About</h2>
		<p class="bio" class:folded={long && !more}>{p.bio || 'No biography yet.'}</p>
		{#if long}<button class="toggle" onclick={() => (more = !more)} aria-expanded={more}>{more ? 'Show less' : 'Read more'}</button>{/if}
	</section>

	{#if p.titles.length}
		<PosterRow title="Known for" items={p.knownFor} />
		<PosterRow title="All titles" subtitle="{p.titles.length} movies and shows, newest first" items={p.titles} grid />
	{:else}
		<section><EmptyState text="No titles to show yet.">{#snippet icon()}<PaperIcon name="movies" size={56} />{/snippet}</EmptyState></section>
	{/if}

	<p class="tmdb ds-small ds-dim">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
</article>

<style>
	.head {
		display: grid;
		grid-template-columns: 120px 1fr;
		gap: var(--ds-s4);
		align-items: end;
	}
	.photo {
		display: grid;
		place-items: center;
		aspect-ratio: 2 / 3;
		overflow: hidden;
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--sk-sh);
		font-size: 48px;
	}
	.photo img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.intro {
		min-width: 0;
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
		margin: var(--ds-s2) 0 0;
		font: var(--ds-t-h1);
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	.meta {
		display: grid;
		gap: var(--ds-s1);
		margin: var(--ds-s3) 0 0;
		padding: 0;
		list-style: none;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-bold);
	}

	section {
		margin-top: var(--ds-s6);
	}
	.bio {
		max-width: 68ch;
		line-height: 1.6;
		white-space: pre-line; /* TMDB separates paragraphs with newlines */
	}
	.bio.folded {
		display: -webkit-box;
		line-clamp: 6;
		-webkit-line-clamp: 6;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.toggle {
		padding: var(--ds-s1) var(--ds-s4);
	}

	.tmdb {
		margin-top: var(--ds-s7);
		text-align: center;
	}

	@media (min-width: 900px) {
		.head {
			grid-template-columns: 220px 1fr;
			gap: var(--ds-s6);
		}
		h1 {
			font: var(--ds-t-display);
		}
		.meta {
			display: flex;
			flex-wrap: wrap;
			gap: var(--ds-s1) var(--ds-s4);
		}
	}

	/* Emojify: flat photo, quiet badge, Geist scale, muted bio, flat toggle */
	:global([data-theme='emojify']) .head {
		grid-template-columns: 112px 1fr;
		margin-top: var(--ds-s2);
	}
	:global([data-theme='emojify']) .photo {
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
	:global([data-theme='emojify']) .meta {
		font-weight: 400;
		font-size: 13px;
		line-height: 18px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .meta li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	:global([data-theme='emojify']) section h2 {
		font-weight: 400;
		font-size: 18px;
		line-height: 24px;
		margin-bottom: var(--ds-s2);
	}
	:global([data-theme='emojify']) .bio {
		font-size: 15px;
		line-height: 22px;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) .toggle {
		margin-top: var(--ds-s2);
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		color: var(--sk-ink);
		font-weight: 500;
		font-size: 14px;
	}
	:global([data-theme='emojify']) .tmdb {
		display: none;
	}
	@media (min-width: 900px) {
		:global([data-theme='emojify']) .head {
			grid-template-columns: 200px 1fr;
		}
		:global([data-theme='emojify']) h1 {
			font-size: 32px;
			line-height: 38px;
		}
	}
</style>
