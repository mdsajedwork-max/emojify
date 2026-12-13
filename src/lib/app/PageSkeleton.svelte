<!-- Page-shaped placeholders shown the moment a navigation starts, until the page's code and data are ready.
     Same frames as the real page (ink outline, offset shadow), empty inside. Static: nothing moves at rest. -->
<script module lang="ts">
	export type Kind = 'browse' | 'title' | 'person' | 'grid';

	/** Detail pages: they have their own Back button and no bottom nav. */
	export const isDetail = (routeId: string | null | undefined) => !!routeId && /\/(title|person|guide)\/|\/my-list\/\[f\]/.test(routeId);

	/** Routes whose content is the signed-in user's own (My List, profiles, AI): they wait for the session.
	 *  Catalog routes (home, movies, tv, anime, title, person) don't: their TMDB content shows at once. */
	export const needsSession = (routeId: string | null | undefined) => !!routeId && /\/(my-list|social|u\/\[uid\]|ai|guide)(\/|$)/.test(routeId);

	/** Which skeleton a route gets. */
	export function kindFor(routeId: string | null | undefined): Kind {
		if (routeId?.includes('/title/')) return 'title';
		if (routeId?.includes('/person/')) return 'person';
		if (routeId?.includes('/my-list') || routeId?.includes('/guide/') || routeId?.endsWith('/search')) return 'grid';
		return 'browse';
	}
</script>

<script lang="ts">
	let { kind }: { kind: Kind } = $props();
</script>

{#snippet line(w: string, h = '14px')}
	<span class="line" style:width={w} style:height={h}></span>
{/snippet}

{#snippet row(n = 7)}
	<div class="rowhead">{@render line('140px', '20px')}</div>
	<div class="row">
		{#each { length: n }, i (i)}
			<div class="card">
				<span class="poster frame"></span>
				{@render line('80%')}
				{@render line('40%', '11px')}
			</div>
		{/each}
	</div>
{/snippet}

<div class="sk" aria-busy="true">
	<p class="ds-sr" role="status">Loading…</p>

	{#if kind === 'browse'}
		{@render line('220px', '22px')}
		<div class="hero">
			<span class="slide frame"></span>
			<span class="slide frame"></span>
		</div>
		<span class="search frame"></span>
		{@render row()}
		{@render row()}
	{:else if kind === 'title'}
		<span class="back frame"></span>
		<span class="backdrop frame"></span>
		<div class="head">
			<span class="tposter frame"></span>
			<div class="intro">
				{@render line('64px', '22px')}
				{@render line('85%', '28px')}
				{@render line('60%')}
				{@render line('70%')}
			</div>
		</div>
		<div class="actions">
			<span class="btn frame"></span>
			<span class="btn frame"></span>
		</div>
		<div class="chips">
			{#each { length: 4 }, i (i)}<span class="chip"></span>{/each}
		</div>
		<div class="text">
			{@render line('100%')}
			{@render line('100%')}
			{@render line('92%')}
			{@render line('60%')}
		</div>
		<div class="cast">
			{#each { length: 6 }, i (i)}<span class="face frame"></span>{/each}
		</div>
	{:else if kind === 'person'}
		<span class="back frame"></span>
		<div class="head flat">
			<span class="tposter frame"></span>
			<div class="intro flat">
				{@render line('72px', '22px')}
				{@render line('85%', '28px')}
				{@render line('60%')}
				{@render line('50%')}
			</div>
		</div>
		<div class="text">
			{@render line('60px', '20px')}
			{@render line('100%')}
			{@render line('100%')}
			{@render line('92%')}
			{@render line('60%')}
		</div>
		{@render row()}
	{:else}
		{@render line('200px', '28px')}
		{@render line('280px')}
		<div class="grid">
			{#each { length: 12 }, i (i)}
				<div class="card">
					<span class="poster frame"></span>
					{@render line('80%')}
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.sk {
		display: grid;
		gap: var(--ds-s3);
		overflow: hidden;
		padding: 2px 8px 10px 2px; /* room for the offset shadows */
	}
	/* scrolling strips: clip, so their width comes from the page, not their contents */
	.hero,
	.row,
	.cast {
		min-width: 0;
		overflow: hidden;
		padding: 0 8px 10px 0;
	}
	/* an empty card: the real component's outline, filled with the track tone */
	.frame {
		display: block;
		background: var(--sk-track);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		box-shadow: var(--ds-sh-hard, 4px 5px 0 var(--sk-soft));
		opacity: 0.55;
	}
	.line {
		display: block;
		max-width: 100%;
		background: var(--sk-track);
		border-radius: var(--ds-r-pill);
	}

	/* browse */
	.hero {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 88%;
		gap: var(--ds-s4);
		margin-top: var(--ds-s2);
	}
	.slide {
		aspect-ratio: 16 / 10;
	}
	.search {
		height: 54px;
		margin-block: var(--ds-s4);
	}
	.rowhead {
		margin-top: var(--ds-s4);
	}
	.row {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 124px;
		gap: var(--ds-s4);
	}
	.card {
		display: grid;
		gap: 6px;
		align-content: start;
	}
	.poster {
		aspect-ratio: 2 / 3;
		margin-bottom: 2px;
	}

	/* title */
	.back {
		width: 44px;
		height: 44px;
		border-radius: var(--ds-r-pill);
	}
	.backdrop {
		aspect-ratio: 16 / 9;
		max-height: 420px;
	}
	.head {
		display: grid;
		grid-template-columns: 112px 1fr;
		gap: var(--ds-s4);
		align-items: end;
		margin-top: -56px;
		padding-inline: var(--ds-s3);
	}
	.tposter {
		aspect-ratio: 2 / 3;
		opacity: 1;
		background: var(--sk-card);
	}
	.intro {
		display: grid;
		gap: var(--ds-s2);
		padding-top: 64px;
	}
	.actions {
		display: flex;
		gap: var(--ds-s3);
		margin-top: var(--ds-s3);
	}
	.btn {
		width: 170px;
		height: 52px;
	}
	.chips {
		display: flex;
		gap: var(--ds-s2);
	}
	.chip {
		width: 72px;
		height: 28px;
		border: var(--ds-bw-sm, 2px) solid var(--sk-track);
		border-radius: var(--ds-r-pill);
	}
	.text {
		display: grid;
		gap: var(--ds-s2);
		max-width: 68ch;
		margin-top: var(--ds-s3);
	}
	.cast {
		display: flex;
		gap: var(--ds-s4);
		margin-top: var(--ds-s4);
	}
	.face {
		flex: none;
		width: 76px;
		height: 76px;
		border-radius: var(--ds-r-pill);
	}

	/* person: like title, but no backdrop to overlap */
	.head.flat {
		margin-top: 0;
		padding-inline: 0;
	}
	.intro.flat {
		padding-top: 0;
	}

	/* grid */
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
		gap: var(--ds-s5) var(--ds-s4);
		margin-top: var(--ds-s5);
	}

	@media (min-width: 900px) {
		.hero {
			grid-auto-columns: 72%;
		}
		.row {
			grid-auto-columns: 150px;
		}
		.grid {
			grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		}
		.backdrop {
			aspect-ratio: 21 / 8;
		}
		.head {
			grid-template-columns: 220px 1fr;
			gap: var(--ds-s6);
			margin-top: -120px;
			padding-inline: var(--ds-s5);
		}
		.intro {
			padding-top: 136px;
		}
		.face {
			width: 92px;
			height: 92px;
		}
	}
</style>
