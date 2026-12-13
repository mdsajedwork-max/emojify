// List import in the browser: read the file, match its rows on TMDB in batches, keep the preview's choices (saved on
// this device until merged or discarded), AI help on request, and the merge. The rules live in import.ts (pure, checked).
import { auth } from '#lib/firebase.svelte.js';
import { lookup } from '#lib/aipicks.js';
import { runChain } from '#lib/fit.js';
import { list } from '#lib/list.svelte.js';
import { importTitles } from '#lib/watchlist.svelte.js';
import { sameTitle } from '#lib/taste.js';
import {
	parseFile, candidatesFor, classify, settle, mergePlan, leftToResolve, aiPrompt, aiAnswers,
	AI_SCHEMA, AI_BATCH, ImportError, type Entry, type Row, type Source, type Mine
} from '#lib/import.js';
import type { Title } from '#lib/server/tmdb.js';

const KEY = 'emojify:import';
const BATCH = 60; // the lookup routes' limit
type Draft = { source: Source; file: string; entries: Entry[] };

/** My List as the import sees it: which titles are in it, and which have a review here. */
const mine = () => new Map<string, Mine>(list.items.map((s) => [`${s.type}-${s.id}`, { type: s.type, id: s.id, reviewed: !!s.review }]));

async function token() {
	const t = await auth.currentUser?.getIdToken();
	if (!t) throw new Error('Sign in first');
	return t;
}
async function imdbLookup(ids: string[]): Promise<(Title | null)[]> {
	const r = await fetch('/api/search/imdb', {
		method: 'POST',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${await token()}` },
		body: JSON.stringify({ ids })
	});
	if (!r.ok) throw new Error(`imdb ${r.status}`);
	return r.json();
}
const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

function readDraft(): Draft | null {
	try {
		const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		return d && Array.isArray(d.entries) ? d : null;
	} catch {
		return null;
	}
}

export class ImportRun {
	step = $state<'pick' | 'matching' | 'preview' | 'merging' | 'done'>('pick');
	source = $state<Source | null>(null);
	file = $state('');
	entries = $state<Entry[]>([]);
	progress = $state({ done: 0, total: 0 });
	error = $state('');
	aiBusy = $state(false);
	aiError = $state('');
	result = $state<{ added: number; kept: number; skipped: number } | null>(null);
	/** an unfinished import saved on this device, offered on open */
	draft = $state<Draft | null>(typeof window === 'undefined' ? null : readDraft());

	left = $derived(leftToResolve(this.entries));
	/** rows the AI can help with: no match yet, or several */
	aiTargets = $derived(this.entries.filter((e) => !e.resolved && (e.state === 'ambiguous' || e.state === 'notFound')));
	green = $derived(this.entries.filter((e) => !e.resolved && e.ai?.green && e.ai.title));
	groups = $derived({
		needs: this.entries.filter((e) => !e.resolved),
		ready: this.entries.filter((e) => e.resolved && e.choice !== 'skip' && e.state !== 'locked' && !(e.state === 'existing' && e.choice === 'keep')),
		here: this.entries.filter((e) => e.resolved && (e.state === 'locked' || (e.state === 'existing' && e.choice === 'keep'))),
		skipped: this.entries.filter((e) => e.choice === 'skip')
	});

	async load(f: File) {
		this.error = '';
		let parsed: { source: Source; rows: Row[] };
		try {
			parsed = parseFile(await f.text(), f.name);
		} catch (e) {
			this.error = e instanceof ImportError ? e.message : "Couldn't read this file.";
			return;
		}
		this.source = parsed.source;
		this.file = f.name;
		this.step = 'matching';
		try {
			const cands = await this.match(parsed.rows);
			this.entries = classify(parsed.rows, cands, mine());
			this.step = 'preview';
			this.save();
		} catch (e) {
			console.error(e);
			this.error = "Couldn't look these titles up. Check your connection and try again.";
			this.step = 'pick';
		}
	}

	/** Each row's TMDB candidates: IMDb ids exactly (a miss falls back to its name), the rest by name, one batch at a time. */
	private async match(rows: Row[]): Promise<Title[][]> {
		const out: Title[][] = rows.map((r) => (r.title ? [r.title] : []));
		const todo = rows.map((r, i) => ({ r, i })).filter(({ r }) => !r.skip && !r.title);
		const byId = todo.filter(({ r }) => r.imdb);
		const byName = todo.filter(({ r }) => !r.imdb);
		this.progress = { done: 0, total: todo.length };
		for (const c of chunks(byId, BATCH)) {
			const found = await imdbLookup(c.map(({ r }) => r.imdb!));
			c.forEach(({ r, i }, j) => (found[j] ? (out[i] = [found[j]!]) : byName.push({ r, i })));
			this.progress.done += c.filter((_, j) => found[j]).length;
		}
		for (const c of chunks(byName, BATCH)) {
			const lists = await lookup(c.map(({ r }) => ({ name: r.name, year: r.year, type: r.kind, why: '' })));
			c.forEach(({ r, i }, j) => (out[i] = candidatesFor(r, lists[j] ?? [])));
			this.progress.done += c.length;
		}
		return out;
	}

	// ---------- resolving ----------

	private put(e: Entry) {
		this.entries = this.entries.map((x) => (x.id === e.id ? e : x));
		this.save();
	}
	pick(e: Entry, t: Title) {
		this.put(settle({ ...e, title: t, state: e.state === 'seasons' ? 'seasons' : 'ready', choice: undefined, resolved: true, ai: undefined }, mine()));
	}
	skip(e: Entry) {
		this.put({ ...e, choice: 'skip', resolved: true });
	}
	unskip(e: Entry) {
		const back = { ...e, choice: undefined, resolved: false };
		this.put(e.title ? settle({ ...back, resolved: e.state !== 'seasons' }, mine()) : back);
	}
	choose(e: Entry, choice: 'keep' | 'take') {
		this.put({ ...e, choice, resolved: true });
	}
	confirm(e: Entry) {
		this.put({ ...e, resolved: true });
	}
	acceptAi(e: Entry) {
		if (e.ai?.title) this.pick(e, e.ai.title);
	}
	acceptAllGreen() {
		for (const e of this.green) this.acceptAi(e);
	}
	/** TMDB search for the row editor (same as the search overlay). */
	async search(q: string): Promise<Title[]> {
		const r = await fetch(`/api/search?${new URLSearchParams({ q })}`);
		if (!r.ok) throw new Error(`search ${r.status}`);
		return r.json();
	}

	// ---------- AI help (only when asked) ----------

	/** Suggestions for the unresolved rows, 30 per request. A pick must be one of the row's TMDB results; a better
	 *  name is searched on TMDB and checked here. Green: the AI is sure and the title is real. Nothing is resolved. */
	async askAi() {
		if (this.aiBusy) return;
		this.aiBusy = true;
		this.aiError = '';
		try {
			for (const batch of chunks(this.aiTargets, AI_BATCH)) {
				const answers = aiAnswers(await runChain(aiPrompt(batch), AI_SCHEMA, false), batch);
				const searches = answers.filter((a) => a.pick < 1 && a.search);
				const lists = searches.length
					? await lookup(searches.map((a) => ({ name: a.search!, year: a.year, type: batch[a.row - 1].rows[0].kind, why: '' }))).catch(() => [] as Title[][])
					: [];
				for (const a of answers) {
					const e = batch[a.row - 1];
					const s = searches.indexOf(a);
					const found = s >= 0 ? (lists[s] ?? []).find((t) => sameTitle({ name: a.search!, year: a.year, type: e.rows[0].kind, why: '' }, t)) : undefined;
					const title = a.pick >= 1 ? e.candidates[a.pick - 1] : (found ?? null);
					this.entries = this.entries.map((x) => (x.id === e.id ? { ...x, ai: { title, green: a.sure && !!title, why: a.why } } : x));
				}
				this.save();
			}
		} catch (e) {
			console.error(e);
			this.aiError = e instanceof Error && e.message ? e.message : "The AI couldn't help right now. Try again.";
		} finally {
			this.aiBusy = false;
		}
	}

	// ---------- merge ----------

	async merge() {
		if (this.left) return;
		this.step = 'merging';
		this.error = '';
		try {
			const plan = mergePlan(this.entries, mine());
			await importTitles(plan.writes);
			this.result = { added: plan.added + plan.writes.filter((w) => w.replace).length, kept: plan.kept, skipped: plan.skipped };
			this.step = 'done';
			this.clear();
		} catch (e) {
			console.error(e);
			this.error = "Couldn't save the import. Nothing you resolved is lost: try again.";
			this.step = 'preview';
		}
	}

	// ---------- the draft on this device ----------

	private save() {
		try {
			localStorage.setItem(KEY, JSON.stringify({ source: this.source, file: this.file, entries: this.entries }));
		} catch {
			// storage full or blocked: the import still works for this visit
		}
	}
	/** Continue the saved import; titles added or reviewed since are checked again. */
	resume() {
		const d = this.draft;
		if (!d) return;
		const m = mine();
		this.source = d.source;
		this.file = d.file;
		this.entries = d.entries.map((e) => (e.title && e.choice !== 'skip' && e.state !== 'seasons' ? settle(e, m) : e));
		this.draft = null;
		this.step = 'preview';
	}
	clear() {
		try {
			localStorage.removeItem(KEY);
		} catch {
			// blocked: nothing saved anyway
		}
		this.draft = null;
	}
	discard() {
		this.clear();
		Object.assign(this, { step: 'pick', source: null, file: '', entries: [], error: '', aiError: '', result: null });
	}
}
