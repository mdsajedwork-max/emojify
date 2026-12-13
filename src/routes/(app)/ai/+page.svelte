<!-- AI picks: titles for a mood, from the person's own list and reviews, via their own Gemini key (see taste.ts, gemini.ts). -->
<script lang="ts">
	import { toast } from '#lib/ds/index.js';
	import { createVoice } from '#lib/voice.svelte.js';
	import VoiceToast from '#lib/app/VoiceToast.svelte';
	import KeyGuide from '#lib/app/KeyGuide.svelte';
	import { Avatar, EmptyState } from '#lib/ds/index.js';
	import PosterRow from '#lib/app/PosterRow.svelte';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { aiPicksToday, saveMood, savedResult, saveResult, type Result } from '#lib/aipicks.js';
	import { mine, sheet } from '#lib/me.svelte.js';
	import { session } from '#lib/firebase.svelte.js';
	import { list } from '#lib/watchlist.svelte.js';
	import { AiError } from '#lib/gemini.js';
	import { page } from '$app/state';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import AiOrb from '#lib/app/AiOrb.svelte';
	import AiOrbGif from '#lib/app/AiOrbGif.svelte';
	import MentionInput, { type Ranged } from '#lib/app/MentionInput.svelte';
	import { AI_KINDS, type AiFilters, type AiKind } from '#lib/taste.js';
	import type { Title } from '#lib/server/tmdb.js';

	const MOODS = ['😌 Cozy & light', '🤯 Mind-bending', '😂 Make me laugh', '😭 A good cry', '⚔️ Epic adventure', '😱 Scary', '💘 Romance', '⏱️ Short & sweet'];
	const MOOD_MAX = 200;

	// From search's ✨ AI search: /ai?type=anime&genre=Comedy&from=2000&to=2010&mood=… (no type = all kinds)
	const url = page.url.searchParams;
	const year = (v: string | null) => (v && /^\d{4}$/.test(v) ? Number(v) : 0);
	const fromUrl = url.getAll('type').filter((t): t is AiKind => AI_KINDS.some((k) => k.id === t));
	let filters = $state<AiFilters>({ genres: url.getAll('genre').slice(0, 30), from: year(url.get('from')), to: year(url.get('to')) });
	const filtered = $derived(filters.genres.length > 0 || !!filters.from || !!filters.to);
	const years = $derived(filters.from && filters.to ? `${filters.from}–${filters.to}` : filters.from ? `${filters.from}+` : filters.to ? `to ${filters.to}` : '');

	let mood = $state(url.get('mood') ?? '');
	// titles @mentioned in the mood (MentionInput): picks lean similar to them
	let mentions = $state<Ranged[]>([]);
	let kinds = $state<AiKind[]>(fromUrl.length ? fromUrl : ['movie', 'tv', 'anime']);
	let busy = $state(false);
	let error = $state<AiError | null>(null);
	// the last result from this tab (see aipicks.ts): shown at once, so moving between pages doesn't empty it
	let result = $state<Result | null>(session.user ? savedResult(session.user.uid) : null);
	let form = $state<HTMLElement>();

	const whys = $derived(new Map(result?.picks.map((p) => [`${p.title.type}-${p.title.id}`, p.why]) ?? []));
	const caption = (t: Title) => whys.get(`${t.type}-${t.id}`);

	function toggleKind(k: AiKind) {
		kinds = kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k];
	}

	async function go(text = mood) {
		if (busy) return;
		// a mood chip sends its own text, without the typed mentions
		const said = text === mood ? mentions.map((r) => r.m) : [];
		if (!kinds.length) {
			return;
		}
		mood = text.slice(0, MOOD_MAX);
		busy = true;
		error = null;
		// Emojify: the old answer goes, so a failure lands back on the input (with the error), not on old picks
		result = null;
		try {
			saveMood(mood);
			const next: Result = { mood, ...(await aiPicksToday(session.user?.uid ?? null, mood, kinds, filters, said)) };
			result = next;
			// saved here, not in the page, so it is kept even if the user left while it was thinking
			if (session.user) saveResult(session.user.uid, next);
		} catch (e) {
			console.error(e);
			error = e instanceof AiError ? e : new AiError('failed');
		} finally {
			busy = false;
		}
	}

	// arriving from search: run once the list has loaded (the picks use the whole list)
	let ran = false;
	$effect(() => {
		if (ran || !hasAi() || !list.ready || ![...url.keys()].length) return;
		ran = true;
		go();
	});

	function openKey() {
		sheet.focus = 'ai';
		sheet.open = true;
	}
	let guide = $state(false);
	// Emojify, nothing picked yet: an AI orb that reacts to typing, over a search-style line
	let orb = $state<AiOrb>();
	const empty = $derived(!result && !busy);
	// Emojify, asked: a chat. My words on the right, the orb while it thinks, then its read of my taste on the left
	const chat = $derived(busy || !!result);
	function again() {
		result = null;
		mood = '';
		mentions = [];
	}
	const voice = createVoice((t) => (mood = t), MOOD_MAX);
	$effect(() => () => voice.stop());
</script>
<KeyGuide bind:open={guide} />

<svelte:head><title>AI picks · Emojify</title></svelte:head>

<VoiceToast pct={voice.modelPct} />

<h1>✨ AI picks</h1>

{#if !hasAi()}
	<EmptyState title="🔑" text="AI picks use your own Gemini API key. Get one free at aistudio.google.com, then paste it in your account. It stays on this device.">
		{#snippet action()}
			<div class="key-acts">
				<button class="go" onclick={openKey}>Add my Gemini key</button>
				<button class="how" onclick={() => (guide = true)}>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
					Show me how
				</button>
			</div>
		{/snippet}
	</EmptyState>
{:else}
	{#if chat}
		<div class="chat">
			{#if busy}
				<!-- thinking: the orb, my words centred under it -->
				<div class="orb-wrap big" role="status" aria-label="Thinking"><AiOrb thinking size={230} /></div>
				<p class="asked">“{mood || 'Anything good'}”</p>
			{:else if result}
				<div class="msg me">
					<p class="bubble">{result.mood || 'Anything good'}</p>
					<Avatar src={mine.profile?.photo ?? session.user?.photoURL} name={session.user?.displayName ?? ''} size={32} />
				</div>
				<div class="msg ai">
					<span class="face"><AiOrbGif size={26} /></span>
					<div class="bubble">
						<p>{result.taste || (result.picks.length ? 'Here’s what I picked for that mood.' : 'Nothing new matched that mood.')}</p>
						{#if result.taste}<p class="ds-small ds-dim">From the {list.items.length} titles in your list.</p>{/if}
						{#if result.taste && !result.picks.length}<p>Nothing new matched that mood. Try another mood, or more kinds.</p>{/if}
					</div>
				</div>
				<button class="again" onclick={again}>✏️ New mood</button>
			{/if}
		</div>
	{:else}
	{#if empty}<div class="orb-wrap"><AiOrb bind:this={orb} thinking={busy} level={voice.listening ? voice.bars[voice.bars.length - 1] : 0} /></div>{/if}
	<form
		class:line={empty}
		bind:this={form}
		onsubmit={(e) => {
			e.preventDefault();
			go();
		}}
	>
		<label class="ds-field">
			<span class="label" class:ds-sr={empty}>What are you in the mood for?</span>
			{#if voice.listening}
				<!-- recording: live sound bars instead of the text -->
				<span class="bars" aria-label="Recording">{#each voice.bars as h, i (i)}<i style:height="{h * 100}%"></i>{/each}</span>
			{:else}
			<MentionInput bind:value={mood} bind:mentions oninput={() => orb?.pulse()} maxlength={MOOD_MAX} placeholder={voice.hearing || (empty ? 'Describe a mood, or @ a title' : 'like @Frieren, but shorter')} disabled={!!voice.hearing} />
			{/if}
		</label>
		{#if empty && (voice.listening || !mood.trim()) && !busy}
			<!-- nothing typed: speak the mood instead -->
			<button type="button" class="go" class:listening={voice.listening} aria-label={voice.listening ? 'Stop recording' : 'Speak a mood'} onclick={voice.toggle}
				>{#if voice.listening}<span class="stop" aria-hidden="true">⏹️</span>{:else}<img src="/fluent-emoji/mic.png" width="24" height="24" alt="" />{/if}</button
			>
		{:else}
		<button class="go" disabled={busy || !kinds.length} aria-label={empty ? (busy ? 'Thinking' : 'Go') : undefined}
			>{#if empty}<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>{:else}{busy ? 'Thinking…' : 'Go'}{/if}</button
		>
		{/if}
	</form>

	<!-- the search filter sheet's type tiles, then its chips -->
	<div class="kinds" role="group" aria-label="Kinds">
		{#each AI_KINDS as k (k.id)}
			<button class="kind" aria-pressed={kinds.includes(k.id)} disabled={busy} onclick={() => toggleKind(k.id)}
				><PaperIcon name={k.id === 'movie' ? 'movies' : k.id} size={20} />{k.label.replace(/^\S+\s/, '')}</button
			>
		{/each}
	</div>
	<p class="sub">Moods</p>
	<div class="chips" role="group" aria-label="Moods">
		{#each MOODS as m (m)}
			<button class="chip" disabled={busy || !kinds.length} onclick={() => go(m)}>{m}</button>
		{/each}
	</div>
	{#if filtered}
		<div class="chips" role="group" aria-label="Filters from search">
			{#each filters.genres as g (g)}
				<button class="chip kind" aria-pressed="true" disabled={busy} onclick={() => (filters.genres = filters.genres.filter((x) => x !== g))} aria-label="Remove {g}">{g} ✕</button>
			{/each}
			{#if years}
				<button class="chip kind" aria-pressed="true" disabled={busy} onclick={() => Object.assign(filters, { from: 0, to: 0 })} aria-label="Remove years {years}">📅 {years} ✕</button>
			{/if}
		</div>
	{/if}
	{#if !kinds.length}<p class="ds-small error" role="alert">Pick at least one: Movies, TV or Anime.</p>{/if}
	{/if}

	{#if busy && !chat}
		<PosterRow title="Picking for your mood…" items={[]} grid />
	{:else if error}
		<div class="problem" role="alert">
			<p>{error.message}</p>
			{#if error.kind === 'rejected'}<button onclick={openKey}>Check my key</button>{/if}
		</div>
	{:else if result}
		{#if result.taste && !chat}
			<div class="taste">
				<p class="label">🧠 How the AI reads your taste</p>
				<p>{result.taste}</p>
				<p class="ds-small ds-dim">From the {list.items.length} titles in your list.</p>
			</div>
		{/if}
		{#if result.picks.length}
			<PosterRow title="Picked for your mood" subtitle="“{result.mood || 'anything good'}”" items={result.picks.map((p) => p.title)} grid {caption} />
		{:else if !chat}
			<EmptyState title="🤔" text="Nothing new matched that mood. Try another mood, or more kinds." />
		{/if}
	{/if}
{/if}

<style>
	h1 {
		margin: var(--ds-s4) 0 var(--ds-s4);
	}
	form {
		display: flex;
		align-items: end;
		gap: var(--ds-s2);
	}
	form .ds-field {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: var(--ds-s1);
	}
	form :global(input) {
		padding-inline: var(--ds-s3);
		font-size: 16px;
	}
	.label {
		font-weight: var(--ds-w-heavy);
	}
	.go {
		flex: none;
		min-height: 44px;
		padding: 0 var(--ds-s5);
		background: var(--sk-pri);
		color: var(--sk-on-pri);
		font-weight: var(--ds-w-heavy);
	}
	/* two stacked CTAs: add the key, or watch how to get one */
	.key-acts {
		display: grid;
		gap: var(--ds-s2);
		width: min(100%, 280px);
		margin-inline: auto;
	}
	.key-acts .go {
		width: 100%;
	}
	.how {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--ds-s2);
		width: 100%;
		min-height: 44px;
		font-weight: var(--ds-w-heavy);
	}
	:global([data-theme='emojify']) .key-acts .how {
		background: var(--ds-fill);
		color: var(--sk-ink);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
		margin-top: var(--ds-s3);
	}
	.chip {
		padding: 6px 12px;
		font: var(--ds-t-small);
		font-weight: var(--ds-w-heavy);
		border-radius: var(--ds-r-pill);
	}
	.chip.kind[aria-pressed='true'] {
		background: var(--sk-pri);
		color: var(--sk-on-pri);
	}
	.error {
		margin: var(--ds-s2) 0 0;
		color: var(--ds-danger);
		font-weight: var(--ds-w-bold);
	}
	.taste {
		display: grid;
		gap: var(--ds-s1);
		margin-top: var(--ds-s5);
		padding: var(--ds-s3) var(--ds-s4);
		border: var(--sk-bw) solid var(--ds-edge, var(--sk-ink));
		border-radius: var(--sk-r);
		background: var(--sk-card);
	}
	.taste p {
		margin: 0;
	}
	.problem {
		display: grid;
		justify-items: start;
		gap: var(--ds-s3);
		margin-top: var(--ds-s6);
		font-weight: var(--ds-w-bold);
	}
	.problem p {
		margin: 0;
	}
	.problem button {
		padding: var(--ds-s2) var(--ds-s4);
	}

	/* Emojify: label above a joined input + Go, flat filled chips, a flat taste card */
	:global([data-theme='emojify']) h1 {
		font-weight: 600;
		font-size: 22px;
		line-height: 28px;
		margin: var(--ds-s2) 0 var(--ds-s4);
	}
	:global([data-theme='emojify']) form {
		gap: 0;
	}
	:global([data-theme='emojify']) form .ds-field {
		height: auto;
		padding: 0;
		background: none;
		box-shadow: none;
		gap: var(--ds-s2);
	}
	:global([data-theme='emojify']) form .ds-field:focus-within {
		box-shadow: none;
	}
	:global([data-theme='emojify']) .label {
		font-weight: 500;
		font-size: 14px;
		line-height: 20px;
	}
	:global([data-theme='emojify']) form :global(input) {
		height: 48px;
		border: 0;
		border-radius: 12px 0 0 12px;
		background: var(--ds-fill);
		color: var(--sk-ink);
		outline: none;
	}
	/* the fill sits on MentionInput's box, since its input is see-through over the text layer */
	:global([data-theme='emojify']) form :global(.mention) {
		border-radius: 12px 0 0 12px;
		background: var(--ds-fill);
	}
	:global([data-theme='emojify']) form.line :global(.mention) {
		background: none;
	}
	:global([data-theme='emojify']) form :global(input:focus) {
		box-shadow: inset 0 0 0 2px var(--sk-acc);
	}
	:global([data-theme='emojify']) .go {
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		color: #1a1a1a;
		font-weight: 500;
	}
	:global([data-theme='emojify']) form .go {
		border-radius: 0 12px 12px 0;
	}
	/* empty page: the orb, then the search page's line (no box, centred, yellow caret), then Go */
	.orb-wrap {
		display: grid;
		place-items: center;
		padding: var(--ds-s6) 0 var(--ds-s5);
	}
	/* chat: my words right (yellow), the AI's left (grey), the orb grows in while it thinks */
	.chat {
		display: grid;
		gap: var(--ds-s3);
		margin-bottom: var(--ds-s4);
	}
	.asked {
		margin: 0;
		text-align: center;
		font-size: 18px;
		line-height: 26px;
		color: var(--sk-ink);
		overflow-wrap: anywhere;
	}
	.msg {
		display: flex;
		align-items: flex-end;
		gap: var(--ds-s2);
		max-width: 88%;
	}
	.msg.me {
		justify-self: end;
	}
	.msg.ai {
		justify-self: start;
	}
	.msg :global(.ds-avatar),
	.face {
		flex: none;
	}
	/* the AI's face is its orb, small, in a dark round frame */
	.face {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: #111;
		overflow: hidden;
	}
	.bubble {
		min-width: 0;
		margin: 0;
		padding: 10px 14px;
		font-size: 15px;
		line-height: 22px;
		overflow-wrap: anywhere;
	}
	.me .bubble {
		border-radius: 18px 18px 4px 18px;
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	.ai .bubble {
		display: grid;
		gap: var(--ds-s1);
		border-radius: 18px 18px 18px 4px;
		background: var(--ds-fill);
		color: var(--sk-ink);
	}
	.ai .bubble p {
		margin: 0;
	}
	.orb-wrap.big {
		padding: var(--ds-s7, 48px) 0 var(--ds-s2);
		animation: grow 600ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
	}
	@keyframes grow {
		from {
			scale: 0.74;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.orb-wrap.big {
			animation: none;
		}
	}
	.again {
		justify-self: start;
		height: 36px;
		min-height: 0;
		padding: 0 14px;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font: var(--ds-t-small);
		font-weight: 500;
	}
	/* the line with a round arrow button at its end (clear of the bottom nav) */
	:global([data-theme='emojify']) form.line {
		flex-direction: row;
		align-items: center;
		gap: var(--ds-s2);
		padding-bottom: var(--ds-s2);
		border-bottom: 1.5px solid var(--sk-soft);
	}
	:global([data-theme='emojify']) form.line .ds-field {
		flex: 1;
		min-width: 0;
	}
	:global([data-theme='emojify']) form.line .label {
		text-align: center;
		color: var(--sk-dim);
	}
	:global([data-theme='emojify']) form.line :global(input) {
		height: 48px;
		padding: 0;
		border-radius: 0;
		background: none;
		caret-color: var(--sk-acc);
		font: 400 22px/28px var(--ds-font);
		letter-spacing: -0.01em;
	}
	:global([data-theme='emojify']) form.line :global(input:focus) {
		box-shadow: none;
	}
	:global([data-theme='emojify']) form.line .go {
		display: grid;
		place-items: center;
		flex: none;
		width: 48px;
		height: 48px;
		min-height: 0;
		padding: 0;
		border-radius: 50%;
	}
	:global([data-theme='emojify']) .chips {
		gap: var(--ds-s2);
	}
	:global([data-theme='emojify']) .chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 36px;
		min-height: 0;
		padding: 0 14px;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font: var(--ds-t-small);
		font-weight: 500;
	}
	.kinds {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--ds-s2);
		margin-top: var(--ds-s4);
	}
	.kind {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		height: 64px;
		padding: 0;
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font: var(--ds-t-small);
		font-weight: 500;
	}
	.kind[aria-pressed='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	.sub {
		margin: var(--ds-s4) 0 var(--ds-s2);
		font: var(--ds-t-small);
		font-weight: 500;
	}
	:global([data-theme='emojify']) .chip.kind[aria-pressed='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	:global([data-theme='emojify']) .error {
		font-weight: 400;
		font-size: 13px;
	}
	:global([data-theme='emojify']) .taste {
		gap: var(--ds-s2);
		padding: var(--ds-s4);
		border: 0;
		border-radius: 16px;
		background: var(--ds-fill);
		font-size: 15px;
		line-height: 22px;
	}
	:global([data-theme='emojify']) .problem {
		font-weight: 400;
	}
	:global([data-theme='emojify']) .problem button {
		min-height: 40px;
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--ds-fill);
		font-weight: 500;
	}
	.stop {
		font-size: 22px;
		line-height: 1;
	}
	.bars {
		display: flex;
		align-items: center;
		gap: 3px;
		width: 100%;
		height: 32px;
		padding: 0 var(--ds-s2);
	}
	.bars i {
		flex: 1;
		min-height: 3px;
		border-radius: 2px;
		background: currentColor;
		transition: height 70ms linear;
	}
</style>
