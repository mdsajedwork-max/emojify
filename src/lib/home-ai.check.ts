// Run: node src/lib/home-ai.check.ts
import assert from 'node:assert/strict';
import { homePrompt, likedPrompt, resolveHome, outcomes, appendRecords, homeAnswerOf, NOTES_MAX, MISS_AFTER, RECORDS_MAX, type PickRecord } from './home-ai.ts';
import type { Title } from './server/tmdb.ts';

const T = (id: number, name: string, type: 'movie' | 'tv', kind: Title['kind'], backdrop = true): Title => ({
	id, type, kind, name, year: '2010', rating: 7, backdrop: backdrop ? `b/${id}` : null, poster: `p/${id}`
});
const rec = (i: number, extra: Partial<PickRecord> = {}): PickRecord => ({ key: `movie-${i}`, name: `R${i}`, place: 'movie', shownAt: i, ...extra });

// prompt: every section, notes cut, history capped
const records = [
	...Array.from({ length: 30 }, (_, i) => rec(i, { outcome: 'hit', rating: 9 })),
	...Array.from({ length: 30 }, (_, i) => rec(100 + i, { outcome: 'miss' })),
	...Array.from({ length: 60 }, (_, i) => rec(200 + i))
];
const p = homePrompt({ notes: 'n'.repeat(2000), profile: 'Loved (9-10):\n- Frieren', records, mood: 'cozy', day: '2026-12-07' });
for (const h of ['ROLE', 'YOUR NOTES', 'HITS', 'MISSES', 'ALREADY SUGGESTED', 'THEIR LIST', 'TODAY', 'RULES', 'OUTPUT']) assert.ok(p.includes(h), h);
assert.ok(p.includes('n'.repeat(NOTES_MAX)) && !p.includes('n'.repeat(NOTES_MAX + 1)), 'notes cut');
assert.equal((p.match(/ 9\/10/g) ?? []).length, 15, 'hits capped');
assert.ok(p.includes('R129') && !p.includes('- R114\n'), 'misses capped to newest 15');
const sugg = p.split('ALREADY SUGGESTED')[1].split('\n')[1].split('; ');
assert.equal(sugg.length, 80, 'suggested capped');
assert.ok(p.includes('"cozy"') && p.includes('Frieren'));
assert.ok(homePrompt({ notes: '', profile: '', records: [], day: 'd' }).includes('first day'));
const lp = likedPrompt({ title: { name: 'Arcane', year: '2021', kind: 'tv' }, rating: 9, note: 'loved the art', notes: 'x', profile: '', records: [] });
assert.ok(lp.includes('"Arcane" (2021, tv): 9/10') && lp.includes('loved the art') && lp.includes('16 titles'));

// resolveHome: one lookup, dedupe across places, saved dropped, kinds per row, hero needs a backdrop, < 3 → empty
const cat: Record<string, Title> = {
	Inception: T(1, 'Inception', 'movie', 'Movie'),
	Arcane: T(2, 'Arcane', 'tv', 'Cartoon'),
	Frieren: T(3, 'Frieren', 'tv', 'Anime'),
	Dark: T(4, 'Dark', 'tv', 'TV'),
	Flat: T(5, 'Flat', 'movie', 'Movie', false),
	Saved: T(6, 'Saved', 'movie', 'Movie'),
	...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`M${i}`, T(100 + i, `M${i}`, 'movie', 'Movie')])),
	...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`S${i}`, T(200 + i, `S${i}`, 'tv', 'TV')]))
};
let calls = 0;
const lookup = async (ps: { name: string }[]) => (calls++, ps.map((x) => (cat[x.name] ? [cat[x.name]] : [])));
const s = (name: string, type: 'movie' | 'tv' | 'anime') => ({ name, type, why: '' });
const ans = homeAnswerOf({
	notes: 'k', taste: 't',
	hero: [s('Inception', 'movie'), s('Flat', 'movie'), s('Arcane', 'tv'), s('Dark', 'tv')],
	movie: [s('Inception', 'movie'), s('Saved', 'movie'), s('Frieren', 'anime'), ...Array.from({ length: 14 }, (_, i) => s(`M${i}`, 'movie'))],
	tv: [s('Dark', 'tv'), ...Array.from({ length: 13 }, (_, i) => s(`S${i}`, 'tv'))],
	anime: [s('Frieren', 'anime'), s('Nope', 'anime')]
});
const r = await resolveHome(ans, lookup, new Set(['movie-6']));
assert.equal(calls, 1, 'one lookup');
assert.deepEqual(r.hero.map((t) => t.name), ['Inception', 'Arcane', 'Dark'], 'hero: backdrop only');
assert.ok(!r.movie.some((t) => ['Inception', 'Saved', 'Frieren'].includes(t.name)), 'movie: no dupes, saved or anime');
assert.equal(r.movie.length, 11, 'only the first 14 asked count: 3 rejected');
assert.ok(!r.tv.some((t) => t.name === 'Dark') && r.tv.length === 12);
assert.deepEqual(r.anime, [], 'under 3 → empty');

// outcomes: hit with rating, miss after a week, open otherwise
const now = 10 * MISS_AFTER;
const o = outcomes(
	[rec(1, { shownAt: now - 1 }), rec(2, { shownAt: now - MISS_AFTER - 1 }), rec(3, { shownAt: now - 1000 }), rec(4, { shownAt: 0, outcome: 'hit' })],
	[{ type: 'movie', id: 1, review: { rating: 9 } }, { type: 'movie', id: 4 }],
	now
);
assert.deepEqual(o.map((x) => [x.outcome, x.rating]), [['hit', 9], ['miss', undefined], [undefined, undefined], ['hit', undefined]]);

// appendRecords: no duplicates, newest RECORDS_MAX kept
const big = Array.from({ length: RECORDS_MAX }, (_, i) => rec(i));
const a = appendRecords(big, [T(0, 'Dup', 'movie', 'Movie'), T(9999, 'New', 'movie', 'Movie')], 'hero', 5);
assert.equal(a.length, RECORDS_MAX);
assert.equal(a.at(-1)!.key, 'movie-9999');
assert.equal(a.filter((x) => x.key === 'movie-0').length, 0, 'oldest dropped');

console.log('home-ai.check: ok');
