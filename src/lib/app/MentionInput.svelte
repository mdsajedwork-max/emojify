<!-- A text input where typing @ opens a title dropdown (own list first, then search); a picked title becomes a blue
     mention in the text. It stays a real <input> (phone keyboards, voice, maxlength): a layer behind it repeats the
     text with the mentions in blue, and the input's own text is transparent. -->
<script lang="ts" module>
	import type { Mention } from '#lib/taste.js';
	/** a mention and where its name sits in the text */
	export type Ranged = { start: number; end: number; m: Mention };
	export const MENTION_MAX = 3;
</script>

<script lang="ts">
	import { list } from '#lib/list.svelte.js';
	import type { Title } from '#lib/server/tmdb.js';

	let {
		value = $bindable(''),
		mentions = $bindable<Ranged[]>([]),
		maxlength,
		placeholder = '',
		disabled = false,
		oninput
	}: { value?: string; mentions?: Ranged[]; maxlength?: number; placeholder?: string; disabled?: boolean; oninput?: () => void } = $props();

	let el = $state<HTMLInputElement>();
	let layer = $state<HTMLDivElement>();
	let prev = value;
	// the @query being typed: where its @ is, and the text after it up to the caret
	let at = $state(-1);
	let query = $state('');
	let found = $state<Title[]>([]);
	let active = $state(0);
	let full = $state(false);

	// someone else changed the text (voice, a mood chip, "New mood"): its mentions no longer line up
	$effect(() => {
		if (value !== prev) {
			prev = value;
			mentions = [];
			at = -1;
		}
	});

	// the layer copies the input's look, so the blue names sit exactly over the typed letters
	$effect(() => {
		if (!el || !layer) return;
		const c = getComputedStyle(el);
		for (const p of ['font', 'letterSpacing', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'borderLeftWidth', 'borderTopWidth', 'lineHeight', 'textIndent'] as const)
			layer.style[p] = c[p];
	});

	const parts = $derived.by(() => {
		const out: { text: string; m: boolean }[] = [];
		let i = 0;
		for (const r of [...mentions].sort((a, b) => a.start - b.start)) {
			if (r.start > i) out.push({ text: value.slice(i, r.start), m: false });
			out.push({ text: value.slice(r.start, r.end), m: true });
			i = r.end;
		}
		if (i < value.length) out.push({ text: value.slice(i), m: false });
		return out;
	});

	/** Shift mentions after an edit; one the edit cuts into is dropped (its letters become plain text). */
	function shift(old: string, now: string) {
		let p = 0;
		while (p < old.length && p < now.length && old[p] === now[p]) p++;
		let s = 0;
		while (s < old.length - p && s < now.length - p && old[old.length - 1 - s] === now[now.length - 1 - s]) s++;
		const oldEnd = old.length - s;
		const d = now.length - old.length;
		mentions = mentions.flatMap((r) => (r.end <= p ? [r] : r.start >= oldEnd ? [{ ...r, start: r.start + d, end: r.end + d }] : []));
	}

	function findQuery() {
		const c = el?.selectionStart ?? value.length;
		const i = value.lastIndexOf('@', c - 1);
		const inMention = mentions.some((r) => i >= r.start && i < r.end);
		const q = i < 0 ? '' : value.slice(i + 1, c);
		if (i < 0 || inMention || (i > 0 && !/\s/.test(value[i - 1])) || q.length > 40 || q.startsWith(' ')) return close();
		full = mentions.length >= MENTION_MAX;
		at = full ? -1 : i;
		query = q;
		active = 0;
	}
	function close() {
		at = -1;
		query = '';
		found = [];
		full = false;
	}

	// matches: titles in my list first, then search (after a short pause)
	let timer: ReturnType<typeof setTimeout>;
	$effect(() => {
		const q = query.trim().toLowerCase();
		if (at < 0) return;
		const mine = list.items.filter((t) => t.name.toLowerCase().includes(q)).slice(0, 8);
		found = mine;
		clearTimeout(timer);
		if (q.length < 2) return;
		timer = setTimeout(async () => {
			const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`).catch(() => null);
			const more: Title[] = r?.ok ? await r.json() : [];
			if (query.trim().toLowerCase() !== q) return;
			const seen = new Set(mine.map((t) => `${t.type}-${t.id}`));
			found = [...mine, ...more.filter((t) => !seen.has(`${t.type}-${t.id}`))].slice(0, 8);
			// a space typed after a name nothing matches: it was just an @ in the text
			if (!found.length && query.endsWith(' ')) close();
		}, 250);
		return () => clearTimeout(timer);
	});

	function pick(t: Title) {
		const c = at + 1 + query.length;
		const name = t.name;
		const text = value.slice(0, at) + name + ' ' + value.slice(c);
		if (maxlength && text.length > maxlength) return close();
		const d = text.length - value.length;
		mentions = [
			...mentions.map((r) => (r.start >= c ? { ...r, start: r.start + d, end: r.end + d } : r)),
			{ start: at, end: at + name.length, m: { type: t.type, id: t.id, name: t.name, year: t.year, kind: t.kind } }
		];
		value = prev = text;
		const caret = at + name.length + 1;
		close();
		requestAnimationFrame(() => (el?.focus(), el?.setSelectionRange(caret, caret)));
	}

	function onInput() {
		shift(prev, value);
		prev = value;
		findQuery();
		oninput?.();
	}

	function onKey(e: KeyboardEvent) {
		if (at >= 0 && found.length) {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				active = (active + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length;
				return;
			}
			if (e.key === 'Enter') {
				e.preventDefault();
				return pick(found[active]);
			}
		}
		if (e.key === 'Escape') return close();
		// Backspace right after a mention removes all of it
		if (e.key === 'Backspace' && el && el.selectionStart === el.selectionEnd) {
			const c = el.selectionStart ?? 0;
			const r = mentions.find((x) => x.end === c);
			if (!r) return;
			e.preventDefault();
			const text = value.slice(0, r.start) + value.slice(r.end);
			mentions = mentions.filter((x) => x !== r).map((x) => (x.start >= r.end ? { ...x, start: x.start - (r.end - r.start), end: x.end - (r.end - r.start) } : x));
			value = prev = text;
			requestAnimationFrame(() => el?.setSelectionRange(r.start, r.start));
			oninput?.();
		}
	}
	const sync = () => layer && el && (layer.scrollLeft = el.scrollLeft);
</script>

<div class="wrap mention">
	<div class="layer" bind:this={layer} aria-hidden="true">
		{#each parts as p, i (i)}{#if p.m}<span class="m">{p.text}</span>{:else}{p.text}{/if}{/each}
	</div>
	<input
		bind:this={el}
		bind:value
		oninput={onInput}
		onkeydown={onKey}
		onclick={findQuery}
		onscroll={sync}
		onkeyup={sync}
		onblur={() => setTimeout(close, 150)}
		{maxlength}
		{placeholder}
		{disabled}
		autocomplete="off"
		role="combobox"
		aria-expanded={at >= 0 && found.length > 0}
		aria-controls="mention-list"
		aria-autocomplete="list"
	/>
	{#if full}
		<p class="drop note" role="status">You can mention up to {MENTION_MAX} titles.</p>
	{:else if at >= 0 && found.length}
		<ul class="drop" id="mention-list" role="listbox">
			{#each found as t, i (`${t.type}-${t.id}`)}
				<li role="option" aria-selected={i === active}>
					<button type="button" onpointerdown={(e) => (e.preventDefault(), pick(t))}>
						{#if t.poster}<img src={t.poster} alt="" width="32" height="48" loading="lazy" />{:else}<span class="ph"></span>{/if}
						<span class="t">{t.name}<small>{t.year}{t.year ? ' · ' : ''}{t.kind}</small></span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.wrap {
		position: relative;
		width: 100%;
	}
	.layer {
		position: absolute;
		inset: 0;
		overflow: hidden;
		display: flex;
		align-items: center;
		white-space: pre;
		pointer-events: none;
		color: var(--sk-ink);
		border-color: transparent;
		border-style: solid;
	}
	.m {
		color: #1d6fe8;
		background: color-mix(in srgb, #1d6fe8 14%, transparent);
		border-radius: 4px;
	}
	input {
		position: relative;
		width: 100%;
		/* the page styles the box; the text itself shows from the layer behind */
		color: transparent !important;
		background: transparent !important;
	}
	input::placeholder {
		color: var(--sk-dim);
	}
	.drop {
		position: absolute;
		z-index: 20;
		top: calc(100% + 6px);
		left: 0;
		right: 0;
		max-height: 320px;
		margin: 0;
		padding: 4px;
		overflow-y: auto;
		list-style: none;
		background: var(--sk-card);
		border-radius: 14px;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.16);
	}
	.note {
		padding: 10px 12px;
		font: var(--ds-t-small);
		color: var(--sk-dim);
	}
	.drop button {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		padding: 6px 8px;
		border: 0;
		border-radius: 10px;
		background: none;
		box-shadow: none;
		color: var(--sk-ink);
		text-align: left;
		font: var(--ds-t-small);
	}
	[aria-selected='true'] button {
		background: var(--ds-fill);
	}
	.drop img,
	.ph {
		flex: none;
		width: 32px;
		height: 48px;
		border-radius: 6px;
		object-fit: cover;
		background: var(--ds-fill);
	}
	.t {
		display: flex;
		flex-direction: column;
		min-width: 0;
		font-weight: 500;
	}
	.t small {
		color: var(--sk-dim);
		font-weight: 400;
	}
</style>
