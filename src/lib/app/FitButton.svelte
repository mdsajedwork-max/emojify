<!-- Title page: a floating round AI button. It opens a sheet with three questions for the AI, all spoiler-free:
     will I like it (my list + what people say), is it good for my mood now, and how it compares with another title. -->
<script lang="ts">
	import { Modal } from '#lib/ds/index.js';
	import PaperIcon from '#lib/app/PaperIcon.svelte';
	import AiKeyHint from '#lib/app/AiKeyHint.svelte';
	import AiOrb from '#lib/app/AiOrbGif.svelte';
	import VoiceToast from '#lib/app/VoiceToast.svelte';
	import { hasAi } from '#lib/aikey.svelte.js';
	import { askFit, cachedFit, askMood, askCompare, cachedCompare, type Fit, type MoodFit, type Compare } from '#lib/fit.js';
	import { list } from '#lib/list.svelte.js';
	import { notWatched } from '#lib/taste.js';
	import { createVoice } from '#lib/voice.svelte.js';
	import type { Details, Title } from '#lib/server/tmdb.js';

	let { title }: { title: Details } = $props();
	let open = $state(false);
	// the sheet: first a choice of question, then that question's view
	let view = $state<'menu' | 'fit' | 'mood' | 'compare'>('menu');
	const HEAD = { menu: 'Ask AI', fit: 'Will you like it?', mood: 'Good for your mood?', compare: 'Compare' } as const;
	let busy = $state(false);
	let error = $state('');

	let fit = $state<Fit | null>(null);

	// ---- mood
	const FEELINGS = ['😌 Calm', '😴 Tired', '🥳 Hyped', '😢 Low', '🤯 Want to think', '💞 Cozy', '😂 Need a laugh', '😱 Want a thrill'];
	const MOOD_MAX = 200;
	let moodText = $state('');
	let feelings = $state<string[]>([]);
	let mood = $state<MoodFit | null>(null);
	const voice = createVoice((t) => (moodText = t), MOOD_MAX);
	const toggleFeel = (f: string) => (feelings = feelings.includes(f) ? feelings.filter((x) => x !== f) : [...feelings, f]);

	// ---- compare: pick a second title (search, or My List while the box is empty)
	let q = $state('');
	let found = $state<Title[]>([]);
	let other = $state<Title | null>(null);
	let cmp = $state<Compare | null>(null);

	// a new title: its own answers (if asked already this visit), back to the menu
	$effect(() => {
		fit = cachedFit(title) ?? null;
		mood = null;
		other = null;
		cmp = null;
		error = '';
		view = 'menu';
	});
	// closing the sheet stops the mic
	$effect(() => {
		if (!open) voice.stop();
	});

	/** Runs one AI request: the orb while it waits, the error (with Try again) if it fails. */
	async function guard<T>(job: () => Promise<T>, done: (v: T) => void) {
		if (busy) return;
		busy = true;
		error = '';
		const t = title;
		try {
			const v = await job();
			if (t === title) done(v);
		} catch (e) {
			console.error(e);
			error = e instanceof Error && e.message ? e.message : "Couldn't ask the AI. Try again.";
		} finally {
			busy = false;
		}
	}
	function openFit() {
		view = 'fit';
		error = '';
		if (!fit) guard(() => askFit(title), (f) => (fit = f));
	}
	function askMoodNow() {
		voice.stop();
		guard(() => askMood(title, moodText, feelings), (m) => (mood = m));
	}

	const notThis = (t: Pick<Title, 'type' | 'id'>) => !(t.type === title.type && t.id === title.id);
	const choices = $derived((q.trim() ? found : list.items).filter(notThis).slice(0, 12));
	$effect(() => {
		const term = q.trim();
		if (!term) return void (found = []);
		const ctl = new AbortController();
		const timer = setTimeout(() => {
			fetch(`/api/search?${new URLSearchParams({ q: term })}`, { signal: ctl.signal })
				.then((r) => (r.ok ? r.json() : []))
				.then((r: Title[]) => (found = r))
				.catch(() => {});
		}, 300);
		return () => (clearTimeout(timer), ctl.abort());
	});
	function pick(t: Title) {
		other = t;
		cmp = cachedCompare(title, t) ?? null;
		if (!cmp) guard(() => askCompare(title, t), (c) => (cmp = c));
	}

	function back() {
		voice.stop();
		error = '';
		if (view === 'compare' && other) return void ((other = null), (cmp = null));
		view = 'menu';
	}
	function retry() {
		if (view === 'fit') openFit();
		else if (view === 'mood') askMoodNow();
		else if (other) pick(other);
	}

	// what to watch first, minus what's already marked watched (live: marking one watched removes it)
	const before = $derived(fit ? notWatched(fit.before ?? [], list.items) : []);

	const VERDICT = { yes: ['🤩', 'You’ll likely love it'], maybe: ['🤔', 'Could go either way'], no: ['😬', 'Probably not for you'] } as const;
	const MOOD_VERDICT = { yes: ['😍', 'Great pick right now'], maybe: ['🤔', 'Could work right now'], no: ['🙅', 'Not for this mood'] } as const;
</script>

<button class="fab" onclick={() => (open = true)} aria-label="Ask AI about this title" title="Ask AI">
	<AiOrb size={64} />
</button>

<VoiceToast pct={voice.modelPct} />

<Modal bind:open title={HEAD[view]} sheet>
	{#if !hasAi()}
		<AiKeyHint text="Add your Gemini key and AI will tell you if this fits your taste or your mood." />
	{:else}
		{#if view !== 'menu'}<button class="back" onclick={back}><span aria-hidden="true">‹</span> Back</button>{/if}

		{#if view === 'menu'}
			<div class="menu">
				<button class="opt" onclick={openFit}
					><span class="oi" aria-hidden="true">🎯</span><span class="ot"><b>Will I like it?</b><small>From your list and what people say</small></span><span class="chev" aria-hidden="true">›</span></button
				>
				<button class="opt" onclick={() => ((view = 'mood'), (error = ''))}
					><span class="oi" aria-hidden="true">🌈</span><span class="ot"><b>Good for my mood now?</b><small>Tell AI how you feel</small></span><span class="chev" aria-hidden="true">›</span></button
				>
				<button class="opt" onclick={() => ((view = 'compare'), (error = ''))}
					><span class="oi" aria-hidden="true">⚖️</span><span class="ot"><b>Compare with…</b><small>Pick another title, see which suits you</small></span><span class="chev" aria-hidden="true">›</span></button
				>
			</div>
		{:else if busy}
			<div class="wait">
				<AiOrb thinking size={110} />
				<p class="ds-small ds-dim">{view === 'mood' ? 'Matching it to your mood…' : view === 'compare' ? 'Weighing both for you…' : 'Reading your list and what people say…'}</p>
			</div>
		{:else if error}
			<p class="ds-small err" role="alert">{error}</p>
			<button class="again" onclick={retry}>Try again</button>
		{:else if view === 'fit' && fit}
			{@const [face, line] = VERDICT[fit.verdict]}
			<div class="verdict v-{fit.verdict}">
				<span class="face" aria-hidden="true">{face}</span>
				<div>
					<p class="line">{line}</p>
					<p class="ds-small">{fit.score}/10 match for you</p>
				</div>
			</div>
			{#if fit.summary}<p class="sum">{fit.summary}</p>{/if}
			{#if before.length}
				<p class="head">⏮️ Watch these first</p>
				<ol class="before">
					{#each before as b, i (b.name + i)}
						<li>
							{#if b.title}<a href="/title/{b.title.type}/{b.title.id}">{b.title.name}</a>{:else}{b.name}{/if}
							<span class="ds-dim">{b.title?.year || b.year || ''}</span>
							{#if b.why}<span class="ds-small ds-dim why">{b.why}</span>{/if}
						</li>
					{/each}
				</ol>
			{/if}
			{#if fit.likes.length}
				<p class="head">👍 Why it fits you</p>
				<ul>{#each fit.likes as l (l)}<li>{l}</li>{/each}</ul>
			{/if}
			{#if fit.cautions.length}
				<p class="head">⚠️ Might not work</p>
				<ul>{#each fit.cautions as c (c)}<li>{c}</li>{/each}</ul>
			{/if}
			{#if fit.community}
				<p class="head">💬 What people say</p>
				<p class="ds-small ds-dim">{fit.community}</p>
			{/if}
			<p class="fine ds-small ds-dim">No spoilers. AI can be wrong.</p>
		{:else if view === 'mood'}
			{#if mood}
				{@const [face, line] = MOOD_VERDICT[mood.verdict]}
				<div class="verdict v-{mood.verdict}">
					<span class="face" aria-hidden="true">{face}</span>
					<div>
						<p class="line">{line}</p>
						<p class="ds-small">{mood.score}/10 for this mood</p>
					</div>
				</div>
				{#if mood.why}<p class="sum">{mood.why}</p>{/if}
				{#if mood.better && mood.verdict !== 'yes'}<p class="head">🕰️ Better for</p><p class="ds-small ds-dim">{mood.better}</p>{/if}
				<button class="plain" onclick={() => (mood = null)}>✏️ Try another mood</button>
				<p class="fine ds-small ds-dim">No spoilers. AI can be wrong.</p>
			{:else}
				<form
					class="moodf"
					onsubmit={(e) => {
						e.preventDefault();
						if (moodText.trim() || feelings.length) askMoodNow();
					}}
				>
					<div class="line-in">
						{#if voice.listening}
							<span class="bars" aria-label="Recording">{#each voice.bars as h, i (i)}<i style:height="{h * 100}%"></i>{/each}</span>
						{:else}
							<input bind:value={moodText} maxlength={MOOD_MAX} placeholder={voice.hearing || 'How do you feel right now?'} disabled={!!voice.hearing} aria-label="Your mood" autocomplete="off" />
						{/if}
						<button type="button" class="mic" aria-label={voice.listening ? 'Stop recording' : 'Speak your mood'} onclick={voice.toggle}
							>{#if voice.listening}⏹️{:else}<img src="/fluent-emoji/mic.png" width="22" height="22" alt="" />{/if}</button
						>
					</div>
					<div class="chips" role="group" aria-label="Feelings">
						{#each FEELINGS as f (f)}<button type="button" class="chip" aria-pressed={feelings.includes(f)} onclick={() => toggleFeel(f)}>{f}</button>{/each}
					</div>
					<button class="again" disabled={(!moodText.trim() && !feelings.length) || voice.listening}>Ask AI</button>
				</form>
			{/if}
		{:else if view === 'compare'}
			{#if other && cmp}
				{@const sides = [
					{ t: title as Pick<Title, 'name' | 'poster'>, sc: cmp.scoreA, id: 'a' },
					{ t: other as Pick<Title, 'name' | 'poster'>, sc: cmp.scoreB, id: 'b' }
				]}
				<div class="vs">
					{#each sides as s (s.id)}
						<div class="side" class:win={cmp.winner === s.id}>
							{#if s.t.poster}<img src={s.t.poster} alt="" />{:else}<span class="noimg"></span>{/if}
							<p class="sn">{s.t.name}</p>
							<p class="ds-small">{s.sc}/10 for you{#if cmp.winner === s.id} · 🏆{/if}</p>
						</div>
					{/each}
				</div>
				<p class="sum">{cmp.winner === 'tie' ? '🤝 A close call. ' : ''}{cmp.summary}</p>
				{#if cmp.aWins.length}<p class="head">Why {title.name}</p><ul>{#each cmp.aWins as l (l)}<li>{l}</li>{/each}</ul>{/if}
				{#if cmp.bWins.length}<p class="head">Why {other.name}</p><ul>{#each cmp.bWins as l (l)}<li>{l}</li>{/each}</ul>{/if}
				<button class="plain" onclick={() => ((other = null), (cmp = null))}>⚖️ Compare with another</button>
				<p class="fine ds-small ds-dim">No spoilers. AI can be wrong.</p>
			{:else}
				<input class="find" bind:value={q} placeholder="Search a title to compare" aria-label="Search a title to compare" autocomplete="off" />
				<p class="ds-small ds-dim pick-h">{q.trim() ? 'Results' : 'From your list'}</p>
				<div class="picks">
					{#each choices as t (t.type + t.id)}
						<button class="pk" onclick={() => pick(t)}>
							{#if t.poster}<img src={t.poster} alt="" />{:else}<span class="noimg"></span>{/if}
							<span class="ot"><b>{t.name}</b><small>{t.year || ''}</small></span>
						</button>
					{:else}
						<p class="ds-small ds-dim">{q.trim() ? 'Nothing found yet.' : 'Search for a title to compare.'}</p>
					{/each}
				</div>
			{/if}
		{/if}
	{/if}
</Modal>

<style>
	.fab {
		position: fixed;
		right: var(--ds-gutter);
		bottom: calc(var(--ds-s5) + env(safe-area-inset-bottom));
		z-index: 5;
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		padding: 0;
		border-radius: 50%;
		background: var(--sk-card);
		color: var(--sk-ink);
	}
	/* Emojify phones: above the sticky Watch / Keep bar */
	@media (max-width: 899px) {
		:global([data-theme='emojify']) .fab {
			bottom: calc(56px + 16px + env(safe-area-inset-bottom));
		}
	}
	/* Emojify: the button is the AI orb itself, no disc behind it */
	:global([data-theme='emojify']) .fab {
		border: 0;
		box-shadow: none;
		background: none;
		overflow: visible;
		right: 16px;
	}
	/* the orb's canvas (64 * 1.5 = 96px, room for its glow) centred on the 56px button, not hanging off its right */
	:global([data-theme='emojify']) .fab :global(.orb) {
		margin: -20px;
	}
	@media (min-width: 900px) {
		:global([data-theme='emojify']) .fab {
			bottom: calc(16px + env(safe-area-inset-bottom));
		}
	}
	/* Emojify: on landing, a spinning neon ring in the orb's colours traces the border, then fades away */
	@property --spin {
		syntax: '<angle>';
		inherits: false;
		initial-value: 0deg;
	}
	:global([data-theme='emojify']) .fab::before {
		display: none;
		content: '';
		position: absolute;
		inset: 0;
		padding: 2px;
		border-radius: 50%;
		background: conic-gradient(from var(--spin), #5ee7ff, #8a6bff, #ff5fa8, #ffd36b, #5ee7ff);
		-webkit-mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
		mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
		pointer-events: none;
		animation:
			ring-spin 1.6s linear infinite,
			ring-out 0.8s ease 4s forwards;
	}
	@keyframes ring-spin {
		to {
			--spin: 360deg;
		}
	}
	@keyframes ring-out {
		to {
			opacity: 0;
			visibility: hidden;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global([data-theme='emojify']) .fab::before {
			animation: ring-out 0.8s ease 4s forwards;
		}
	}
	.fab:active {
		scale: 0.92;
	}
	.wait {
		display: grid;
		justify-items: center;
		gap: var(--ds-s2);
		padding: var(--ds-s5) 0;
		text-align: center;
	}
	.verdict {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		padding: var(--ds-s4);
		border-radius: 16px;
		background: var(--ds-fill);
	}
	.v-yes {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	.face {
		font-size: 40px;
		line-height: 1;
	}
	.line {
		margin: 0;
		font-weight: 600;
		font-size: 18px;
	}
	.verdict .ds-small {
		margin: 2px 0 0;
		opacity: 0.8;
	}
	.sum {
		margin: var(--ds-s4) 0 0;
	}
	.head {
		margin: var(--ds-s4) 0 var(--ds-s1);
		font-weight: 600;
	}
	ul {
		margin: 0;
		padding-left: 1.2em;
	}
	.before .why {
		display: block;
	}
	.before a {
		color: inherit;
		font-weight: 600;
	}
	li + li {
		margin-top: 4px;
	}
	.fine {
		margin: var(--ds-s5) 0 0;
		text-align: center;
	}
	.err {
		color: var(--ds-danger);
	}
	.again {
		width: 100%;
		min-height: 48px;
		margin-top: var(--ds-s3);
	}
	:global([data-theme='emojify']) .again {
		border: 0;
		border-radius: 12px;
		box-shadow: none;
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	/* ---- the sheet's views */
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin: 0 0 var(--ds-s3);
		padding: 0;
		border: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-ink);
		font-size: 15px;
		font-weight: 500;
	}
	.back span {
		font-size: 22px;
		line-height: 1;
	}
	.menu {
		display: grid;
		overflow: hidden;
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.opt,
	.pk {
		display: flex;
		align-items: center;
		gap: var(--ds-s3);
		width: 100%;
		min-height: 64px;
		margin: 0;
		padding: var(--ds-s2) var(--ds-s4);
		border: 0;
		border-radius: 0;
		box-shadow: none;
		background: none;
		color: var(--sk-ink);
		font: inherit;
		text-align: left;
	}
	.opt + .opt,
	.pk + .pk {
		box-shadow: inset 0 1px 0 var(--sk-soft);
	}
	.opt:active,
	.pk:active {
		translate: none;
		background: rgb(127 127 127 / 0.12);
	}
	.oi {
		font-size: 26px;
		line-height: 1;
	}
	.ot {
		display: grid;
		flex: 1;
		min-width: 0;
		font-size: 15px;
	}
	.ot small {
		color: var(--sk-dim);
		font-size: 13px;
	}
	.chev {
		color: var(--sk-dim);
		font-size: 20px;
	}
	.plain {
		display: block;
		margin: var(--ds-s4) auto 0;
		padding: 0 var(--ds-s4);
		min-height: 40px;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-size: 14px;
		font-weight: 500;
	}
	/* mood */
	.moodf {
		display: grid;
		gap: var(--ds-s4);
	}
	.line-in {
		display: flex;
		align-items: center;
		gap: var(--ds-s2);
		height: 52px;
		padding: 0 6px 0 var(--ds-s4);
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.line-in input {
		flex: 1;
		min-width: 0;
		height: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: var(--sk-ink);
		font-size: 16px;
		outline: none;
		box-shadow: none;
	}
	.mic {
		display: grid;
		place-items: center;
		flex: none;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		box-shadow: none;
		background: var(--sk-pri);
		font-size: 18px;
	}
	.bars {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 3px;
		height: 30px;
		color: var(--sk-ink);
	}
	.bars i {
		flex: 1;
		min-height: 3px;
		border-radius: 2px;
		background: currentColor;
		transition: height 70ms linear;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ds-s2);
	}
	.chip {
		min-height: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: var(--ds-r-pill);
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-size: 14px;
	}
	.chip[aria-pressed='true'] {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	.again:disabled {
		opacity: 0.5;
	}
	/* compare */
	.find {
		width: 100%;
		height: 48px;
		padding: 0 var(--ds-s4);
		border: 0;
		border-radius: 14px;
		box-shadow: none;
		background: var(--ds-fill);
		color: var(--sk-ink);
		font-size: 16px;
		outline: none;
	}
	.pick-h {
		margin: var(--ds-s4) 0 var(--ds-s2);
	}
	.picks {
		display: grid;
		overflow: hidden;
		border-radius: 14px;
		background: var(--ds-fill);
	}
	.picks > p {
		margin: 0;
		padding: var(--ds-s4);
	}
	.pk {
		min-height: 60px;
	}
	.pk img,
	.pk .noimg {
		flex: none;
		width: 32px;
		height: 48px;
		border-radius: 6px;
		object-fit: cover;
		background: var(--sk-track);
	}
	.vs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--ds-s3);
	}
	.side {
		display: grid;
		gap: 4px;
		padding: var(--ds-s3);
		border-radius: 16px;
		background: var(--ds-fill);
		text-align: center;
	}
	.side.win {
		background: var(--sk-pri);
		color: #1a1a1a;
	}
	.side img,
	.side .noimg {
		width: 100%;
		aspect-ratio: 2 / 3;
		border-radius: 10px;
		object-fit: cover;
		background: var(--sk-track);
	}
	.sn {
		margin: 4px 0 0;
		font-weight: 600;
		font-size: 14px;
		line-height: 18px;
	}
	.side .ds-small {
		margin: 0;
		opacity: 0.8;
	}
</style>
