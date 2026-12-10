// Google Gemini REST API, called from the browser with the person's own key. The key goes to Google only:
// never to our server, Firestore, logs or URLs (it travels in a header, not the query string).
// Pure (no Svelte, no app imports) so gemini.check.ts can run it under node.
const API = 'https://generativelanguage.googleapis.com/v1beta';
/** Google's alias for its current lightweight model: answers in about a second, plenty for picking titles.
 *  (The full "flash latest" took ~40s per reply when tested, often past the timeout.) */
export const FALLBACK_MODEL = 'models/gemini-flash-lite-latest';
const SECOND_CHOICE = 'models/gemini-flash-latest';

export type AiErrorKind = 'rejected' | 'busy' | 'model' | 'offline' | 'failed';
const AI_MESSAGES: Record<AiErrorKind, string> = {
	rejected: "Google didn't accept your Gemini key.",
	busy: 'Gemini is busy right now. Try again in a minute.',
	model: "The AI model isn't available for this key right now.",
	offline: "Couldn't reach Google. Check your connection.",
	failed: "The AI request didn't work. Try again."
};
export class AiError extends Error {
	readonly kind: AiErrorKind;
	constructor(kind: AiErrorKind, provider = '') {
		// the backup provider's name replaces Google/Gemini in the message
		super(provider ? AI_MESSAGES[kind].replace(/Google|Gemini/g, provider).replace(`${provider} key`, 'key') : AI_MESSAGES[kind]);
		this.kind = kind;
	}
}

/** What a failed response means for the person. */
export function kindOf(status: number, message: string): AiErrorKind {
	if (status === 401 || status === 403) return 'rejected';
	// 400 is also "bad request": only call it a key problem when Google says so
	if (status === 400) return /api key/i.test(message) ? 'rejected' : 'failed';
	if (status === 404) return 'model';
	if (status === 429 || status === 503) return 'busy'; // 503: "model experiencing high demand"
	return 'failed';
}

async function call(key: string, path: string, body?: unknown, timeoutMs = 60_000): Promise<any> {
	let res: Response;
	try {
		res = await fetch(API + path, {
			method: body ? 'POST' : 'GET',
			headers: { 'x-goog-api-key': key, ...(body ? { 'content-type': 'application/json' } : {}) },
			body: body ? JSON.stringify(body) : undefined,
			signal: AbortSignal.timeout(timeoutMs)
		});
	} catch (e) {
		throw new AiError((e as Error)?.name === 'TimeoutError' ? 'busy' : 'offline');
	}
	if (!res.ok) {
		const message = await res
			.json()
			.then((j) => String(j?.error?.message ?? ''))
			.catch(() => '');
		throw new AiError(kindOf(res.status, message));
	}
	return res.json();
}

type Model = { name: string; supportedGenerationMethods?: string[] };
const version = (name: string) => Number(/gemini-(\d+(?:\.\d+)?)-flash$/.exec(name)?.[1] ?? 0);

/** The model to use from a key's model list: Google's "flash lite latest" alias, then "flash latest", else the newest plain flash. */
export function pickModel(models: Model[]): string {
	const usable = models.filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name);
	for (const m of [FALLBACK_MODEL, SECOND_CHOICE]) if (usable.includes(m)) return m;
	// plain "gemini-<n>-flash": skips lite, preview, experimental, image, audio and other special-purpose models
	const flash = usable.filter((n) => version(n) > 0).sort((a, b) => version(b) - version(a));
	return flash[0] ?? FALLBACK_MODEL;
}

/** Checks the key with Google (a cheap model listing) and returns the model to use with it. Throws AiError. */
export async function testKey(key: string): Promise<string> {
	const { models = [] } = await call(key, '/models?pageSize=1000');
	return pickModel(models);
}

/** JSON out of a model reply: the whole text, else the outermost [...] or {...} in it (search-grounded replies can
 *  come with text around the JSON, or start mid-way). Throws when neither parses. */
export function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		for (const [open, close] of [
			['[', ']'],
			['{', '}']
		]) {
			const a = text.indexOf(open);
			const b = text.lastIndexOf(close);
			if (a < 0 || b <= a) continue;
			try {
				return JSON.parse(text.slice(a, b + 1));
			} catch {
				// try the other bracket kind
			}
		}
		throw new AiError('failed');
	}
}

export type AskOptions = {
	/** 0.9 by default (AI picks wants variety); lists that must be complete want it low */
	temperature?: number;
	/** let Gemini search Google before answering (its built-in google_search tool) */
	search?: boolean;
	timeoutMs?: number;
};

// ---- Backup key: any OpenAI-compatible provider (Groq, OpenAI, OpenRouter), used when Gemini fails.
// Same privacy rule as the Gemini key: browser to provider only, in a header.
export type Spare = { key: string; model: string };
const PROVIDERS = [
	// each Groq model has its own free per-minute quota (8K tokens), so a busy one falls through to the next
	{ prefix: 'gsk_', name: 'Groq', base: 'https://api.groq.com/openai/v1', models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'llama-3.3-70b-versatile'] },
	{ prefix: 'sk-or-', name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', models: ['openrouter/auto'] },
	{ prefix: 'sk-', name: 'OpenAI', base: 'https://api.openai.com/v1', models: ['gpt-5-mini', 'gpt-4.1-mini', 'gpt-4o-mini'] }
];
/** The provider a key belongs to, from its prefix (sk-or- is checked before sk-). */
export const providerOf = (key: string) => PROVIDERS.find((p) => key.startsWith(p.prefix));

let spare: Spare | null = null;
/** Set by aikey.svelte.ts: the backup key every ask() falls back to. */
export const setSpare = (v: Spare | null) => void (spare = v?.key ? { ...v } : null);

async function openai(key: string, path: string, body?: unknown, timeoutMs = 60_000): Promise<any> {
	const p = providerOf(key);
	if (!p) throw new AiError('rejected');
	const fail = (kind: AiErrorKind) => new AiError(kind, p.name);
	let res: Response;
	try {
		res = await fetch(p.base + path, {
			method: body ? 'POST' : 'GET',
			headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
			body: body ? JSON.stringify(body) : undefined,
			signal: AbortSignal.timeout(timeoutMs)
		});
	} catch (e) {
		throw fail((e as Error)?.name === 'TimeoutError' ? 'busy' : 'offline');
	}
	if (!res.ok) {
		const message = await res.text().catch(() => '');
		console.warn(`${p.name} ${res.status}:`, message.slice(0, 300));
		// 413: the request is bigger than the per-minute token limit
		throw fail(res.status === 413 ? 'busy' : kindOf(res.status, ''));
	}
	return res.json();
}

/** Checks a backup key with its provider and returns the model to use. Throws AiError. */
export async function testSpare(key: string): Promise<string> {
	const p = providerOf(key);
	if (!p) throw new AiError('rejected');
	const { data = [] } = await openai(key, '/models');
	const ids = new Set((data as { id: string }[]).map((m) => m.id));
	const model = p.models.find((m) => ids.has(m)) ?? (p.name === 'OpenRouter' ? p.models[0] : [...ids][0]);
	if (!model) throw new AiError('model');
	return model;
}

/** The same structured request on the backup key. JSON mode needs an object, so a top-level array is wrapped. */
async function askSpare(s: Spare, prompt: string, schema: object, temperature: number, timeoutMs: number): Promise<unknown> {
	// the saved model first, then the provider's other ones while the error is a busy or missing model
	const p = providerOf(s.key);
	const models = [s.model, ...(p?.models ?? []).filter((m) => m !== s.model && p?.name !== 'OpenRouter')];
	for (const [i, model] of models.entries()) {
		try {
			return await askModel(s.key, model, prompt, schema, temperature, timeoutMs);
		} catch (e) {
			if (!(e instanceof AiError) || !['busy', 'model'].includes(e.kind) || i === models.length - 1) throw e;
		}
	}
}

async function askModel(key: string, model: string, prompt: string, schema: object, temperature: number, timeoutMs: number): Promise<unknown> {
	const isArray = String((schema as { type?: string }).type).toLowerCase() === 'array';
	const shape = isArray ? { type: 'object', properties: { items: schema }, required: ['items'] } : schema;
	const r = await openai(
		key,
		'/chat/completions',
		{
			model,
			temperature,
			// reasoning models: think briefly, so the answer fits the free token limits
			...(/gpt-oss|gpt-5/.test(model) && { reasoning_effort: 'low' }),
			response_format: { type: 'json_object' },
			messages: [
				{ role: 'system', content: `Reply with JSON only, matching this JSON schema:\n${JSON.stringify(shape)}` },
				{ role: 'user', content: prompt }
			]
		},
		timeoutMs
	);
	const out = parseJson(r?.choices?.[0]?.message?.content ?? '') as { items?: unknown };
	return isArray ? (Array.isArray(out) ? out : out?.items) : out;
}

/** One structured request: Gemini answers JSON matching `schema`. If Gemini fails (or there's no Gemini key) and a
 *  backup key is set, the backup answers instead, without Google search. Throws AiError. */
export async function ask<T>(key: string, model: string, prompt: string, schema: object, opts: AskOptions = {}): Promise<T> {
	busy(1);
	try {
		return await askAny<T>(key, model, prompt, schema, opts);
	} finally {
		busy(-1);
	}
}

// How many AI requests are running; the Emojify mascot plays its thinking face while any are (see onAiBusy)
let running = 0;
const watchers = new Set<(running: number) => void>();
function busy(d: number) {
	running += d;
	for (const w of watchers) w(running);
}
/** Called with the number of running AI requests whenever it changes (and once now). Returns the unsubscribe. */
export function onAiBusy(fn: (running: number) => void) {
	watchers.add(fn);
	fn(running);
	return () => void watchers.delete(fn);
}

async function askAny<T>(key: string, model: string, prompt: string, schema: object, opts: AskOptions): Promise<T> {
	const { temperature = 0.9, timeoutMs = 60_000 } = opts;
	if (!key && spare) return (await askSpare(spare, prompt, schema, temperature, timeoutMs)) as T;
	try {
		return await askGemini<T>(key, model, prompt, schema, opts);
	} catch (e) {
		if (!spare || !(e instanceof AiError)) throw e;
		console.warn('Gemini failed, using the backup key:', e.kind);
		return (await askSpare(spare, prompt, schema, temperature, timeoutMs)) as T;
	}
}

async function askGemini<T>(key: string, model: string, prompt: string, schema: object, opts: AskOptions): Promise<T> {
	const { temperature = 0.9, search = false, timeoutMs = 60_000 } = opts;
	const r = await call(
		key,
		`/${model}:generateContent`,
		{
			contents: [{ role: 'user', parts: [{ text: prompt }] }],
			...(search && { tools: [{ google_search: {} }] }),
			generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature }
		},
		timeoutMs
	);
	const text: string = r?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
	return parseJson(text) as T;
}

