// Run: node src/lib/gemini.check.ts
import assert from 'node:assert/strict';
import { ask, kindOf, parseJson, pickModel, testKey, testSpare, setSpare, providerOf, AiError, FALLBACK_MODEL } from './gemini.ts';

// error mapping
assert.equal(kindOf(400, 'API key not valid. Please pass a valid API key.'), 'rejected');
assert.equal(kindOf(400, 'Invalid JSON payload'), 'failed');
assert.equal(kindOf(401, ''), 'rejected');
assert.equal(kindOf(403, 'PERMISSION_DENIED'), 'rejected');
assert.equal(kindOf(404, 'models/x is not found'), 'model');
assert.equal(kindOf(429, 'Resource exhausted'), 'busy');
assert.equal(kindOf(503, 'high demand'), 'busy');
assert.equal(kindOf(500, ''), 'failed');

const gen = ['generateContent'];
// model choice
assert.equal(pickModel([{ name: 'models/gemini-flash-latest', supportedGenerationMethods: gen }]), 'models/gemini-flash-latest');
assert.equal(pickModel([{ name: 'models/gemini-2.5-flash', supportedGenerationMethods: gen }, { name: FALLBACK_MODEL, supportedGenerationMethods: gen }]), FALLBACK_MODEL);
assert.equal(
	pickModel([
		{ name: 'models/gemini-2.5-flash', supportedGenerationMethods: gen },
		{ name: 'models/gemini-3-flash', supportedGenerationMethods: gen },
		{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: gen },
		{ name: 'models/gemini-4-flash-preview', supportedGenerationMethods: gen },
		{ name: 'models/gemini-5-flash', supportedGenerationMethods: ['embedContent'] }
	]),
	'models/gemini-3-flash'
);
assert.equal(pickModel([]), FALLBACK_MODEL);

// stubbed fetch: the key goes in a header, never in the URL
const calls: { url: string; init: RequestInit }[] = [];
const reply = (status: number, body: unknown) => async (url: string, init: RequestInit) => {
	calls.push({ url, init });
	return new Response(JSON.stringify(body), { status });
};
const KEY = 'test-key-123';

globalThis.fetch = reply(200, { models: [{ name: 'models/gemini-3-flash', supportedGenerationMethods: gen }] }) as typeof fetch;
assert.equal(await testKey(KEY), 'models/gemini-3-flash');
assert.ok(!calls[0].url.includes(KEY));
assert.equal((calls[0].init.headers as Record<string, string>)['x-goog-api-key'], KEY);

const fails = async (status: number, body: unknown, kind: string) => {
	globalThis.fetch = reply(status, body) as typeof fetch;
	await assert.rejects(testKey(KEY), (e) => e instanceof AiError && e.kind === kind);
};
await fails(400, { error: { message: 'API key not valid.' } }, 'rejected');
await fails(403, {}, 'rejected');
await fails(404, {}, 'model');
await fails(429, {}, 'busy');
globalThis.fetch = (async () => {
	throw new TypeError('network');
}) as typeof fetch;
await assert.rejects(testKey(KEY), (e) => e instanceof AiError && e.kind === 'offline');

// ask: parses the JSON text Gemini returns
globalThis.fetch = reply(200, { candidates: [{ content: { parts: [{ text: '[{"name":"Frieren","type":"anime","why":"x"}]' }] } }] }) as typeof fetch;
assert.deepEqual(await ask(KEY, 'models/gemini-3-flash', 'hi', {}), [{ name: 'Frieren', type: 'anime', why: 'x' }]);
assert.ok(calls.at(-1)!.url.endsWith('/models/gemini-3-flash:generateContent'));
globalThis.fetch = reply(200, { candidates: [{ content: { parts: [{ text: 'not json' }] } }] }) as typeof fetch;
await assert.rejects(ask(KEY, 'm', 'hi', {}), (e) => e instanceof AiError && e.kind === 'failed');

// default request (AI picks): no tools, temperature 0.9
globalThis.fetch = reply(200, { candidates: [{ content: { parts: [{ text: '[]' }] } }] }) as typeof fetch;
await ask(KEY, 'm', 'hi', {});
let sent = JSON.parse(String(calls.at(-1)!.init.body));
assert.equal(sent.tools, undefined);
assert.equal(sent.generationConfig.temperature, 0.9);
// guide request: google_search tool and low temperature
await ask(KEY, 'm', 'hi', {}, { search: true, temperature: 0.2 });
sent = JSON.parse(String(calls.at(-1)!.init.body));
assert.deepEqual(sent.tools, [{ google_search: {} }]);
assert.equal(sent.generationConfig.temperature, 0.2);

// forgiving parse: prose around the JSON, or an object
globalThis.fetch = reply(200, { candidates: [{ content: { parts: [{ text: 'Here you go:\n[{"name":"Andor"}]\nEnjoy' }] } }] }) as typeof fetch;
assert.deepEqual(await ask(KEY, 'm', 'hi', {}), [{ name: 'Andor' }]);
assert.deepEqual(parseJson('x {"a":1} y'), { a: 1 });
assert.throws(() => parseJson('[broken'), (e) => e instanceof AiError && e.kind === 'failed');

// backup key: provider from the prefix, Gemini failure falls back, a top-level array comes back unwrapped
assert.equal(providerOf('gsk_x')?.name, 'Groq');
assert.equal(providerOf('sk-or-x')?.name, 'OpenRouter');
assert.equal(providerOf('sk-x')?.name, 'OpenAI');
assert.equal(providerOf('AIza'), undefined);
globalThis.fetch = reply(200, { data: [{ id: 'whisper' }, { id: 'llama-3.3-70b-versatile' }] }) as typeof fetch;
assert.equal(await testSpare('gsk_x'), 'llama-3.3-70b-versatile');
setSpare({ key: 'gsk_x', model: 'llama-3.3-70b-versatile' });
globalThis.fetch = (async (url: string) =>
	String(url).includes('groq')
		? new Response(JSON.stringify({ choices: [{ message: { content: '{"items":[{"name":"Dune"}]}' } }] }))
		: new Response('{}', { status: 429 })) as typeof fetch;
assert.deepEqual(await ask(KEY, 'm', 'hi', { type: 'ARRAY' }), [{ name: 'Dune' }]);
assert.deepEqual(await ask('', 'm', 'hi', { type: 'ARRAY' }), [{ name: 'Dune' }]);
// a busy Groq model falls through to the next one
const asked: string[] = [];
globalThis.fetch = (async (_: string, init: RequestInit) => {
	const m = JSON.parse(String(init.body)).model;
	asked.push(m);
	return m === 'llama-3.3-70b-versatile' ? new Response('{}', { status: 429 }) : new Response(JSON.stringify({ choices: [{ message: { content: '{"a":1}' } }] }));
}) as typeof fetch;
assert.deepEqual(await ask('', 'm', 'hi', {}), { a: 1 });
assert.deepEqual(asked, ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b']);
setSpare(null);
globalThis.fetch = reply(429, {}) as typeof fetch;
await assert.rejects(ask(KEY, 'm', 'hi', {}), (e) => e instanceof AiError && e.kind === 'busy');

console.log('gemini.check: ok');
