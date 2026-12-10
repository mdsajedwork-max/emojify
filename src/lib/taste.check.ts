// Run: node src/lib/taste.check.ts
import assert from 'node:assert/strict';
import { inYears, profile, prompt, resolve, sameTitle, norm, answerOf, PICKS_MAX, type Suggestion, notWatched } from './taste.ts';
import type { Saved } from './watchlist.svelte';
import type { Title } from './server/tmdb';

const at = (n: number) => ({ toMillis: () => n });
let n = 0;
const item = (name: string, extra: Partial<Saved> & { at?: number } = {}): Saved =>
	({
		id: ++n,
		type: 'movie',
		kind: 'Movie',
		name,
		year: '2020',
		rating: 7,
		backdrop: null,
		poster: null,
		status: 'planning',
		folders: [],
		updatedAt: at(extra.at ?? n),
		...extra
	}) as Saved;

// empty list
assert.equal(profile([]), '');
assert.match(prompt('cozy', ['anime'], ''), /go by the mood alone/);
assert.match(prompt('', ['movie', 'tv'], ''), /anything good/);
assert.doesNotMatch(prompt('x', ['movie'], ''), /anime \(series/);

// grouping, rating + note on rated lines only
const p = profile([
	item('Frieren', { kind: 'Anime', type: 'tv', status: 'watched', review: { rating: 10, note: 'quiet,\n  melancholy' } }),
	item('Inception', { status: 'watched', review: { rating: 7 } }),
	item('Meh Movie', { status: 'watched', review: { rating: 5 } }),
	item('Bad One', { status: 'dropped', review: { rating: 2 } }),
	item('Gave Up', { status: 'dropped' }),
	item('Half Show', { type: 'tv', status: 'dropped', seen: 'S1, S2 (3 eps)', totalSeasons: 4, review: { rating: 6 }, at: 1 }),
	item('Seen It', { status: 'watched' }),
	item('Breaking Bad', { type: 'tv', kind: 'TV', status: 'ongoing' }),
	item('Someday', { status: 'planning' })
]);
assert.match(p, /Loved \(9-10\):\n- Frieren \(2020, Anime\) 10\/10 "quiet, melancholy"/);
assert.match(p, /Liked \(6-8\):\n- Inception \(2020, Movie\) 7\/10/);
assert.match(p, /Meh \(5\):\n- Meh Movie/);
assert.match(p, /Disliked \(1-4\):\n- Bad One \(2020, Movie\) 2\/10 \(dropped\)/);
assert.match(p, /- Half Show \(2020, TV\) 6\/10 \(dropped; rated on watched S1, S2 \(3 eps\) of 4 seasons only\)/);
assert.match(p, /Dropped \(stopped watching\):\n- Gave Up \(2020, Movie\)\n/);
assert.match(p, /Watched, no rating:\n- Seen It/);
assert.match(p, /Watching now:\n- Breaking Bad \(2020, TV\)/);
assert.match(p, /Planning to watch:\n- Someday \(2020, Movie\)$/);

// caps: 300 rated/dropped/watched (newest kept), 100 others, notes trimmed to 200
const many = [
	...Array.from({ length: 350 }, (_, i) => item(`R${i}`, { status: 'watched', review: { rating: 7, note: 'x'.repeat(500) }, at: 1000 + i })),
	...Array.from({ length: 150 }, (_, i) => item(`P${i}`, { at: i }))
];
const capped = profile(many);
assert.equal(capped.split('\n').filter((l) => /^- R\d/.test(l)).length, 300);
assert.equal(capped.split('\n').filter((l) => /^- P\d/.test(l)).length, 100);
assert.ok(capped.includes('- R349 ') && !capped.includes('- R49 '), 'newest rated kept');
assert.ok(!capped.includes('x'.repeat(201)) && capped.includes('x'.repeat(200)));

// matching
const t = (name: string, extra: Partial<Title> = {}): Title => ({ id: ++n, type: 'movie', kind: 'Movie', name, year: '2021', rating: 7, backdrop: null, poster: 'p', ...extra });
const s = (name: string, extra: Partial<Suggestion> = {}): Suggestion => ({ name, type: 'movie', why: 'because', ...extra });
assert.equal(norm('Amélie & Co.'), 'amelie and co');
assert.ok(sameTitle(s('Dune', { year: 2021 }), t('Dune: Part One')));
assert.ok(sameTitle(s('Spirited Away'), t('Spirited away')));
assert.ok(!sameTitle(s('Alien'), t('Aliens')));
assert.ok(!sameTitle(s('Dune', { year: 1984 }), t('Dune')), 'year mismatch');
assert.ok(sameTitle(s('Dune', { year: 2020 }), t('Dune')), 'year within 1');

const dune = t('Dune', { year: '2021' });
const yourName = t('Your Name.', { kind: 'Anime', year: '2016' });
const saved = t('Inception', { year: '2010' });
const db: Record<string, Title[]> = { dune: [t('Dune', { year: '1984' }), dune], 'your name': [yourName], inception: [saved], made: [t('Something Else')] };
let lookups = 0;
// one batch lookup: lists[i] answers picks[i]
const lookup = async (picks: Suggestion[]) => (lookups++, picks.map((p) => db[norm(p.name)] ?? []));

const out = await resolve(
	[
		s('Made Up Movie'), // invented: no match
		s('Dune', { year: 2021 }), // picks the 2021 one, not 1984
		s('Inception'), // already saved
		s('Your Name', { type: 'anime', year: 2016 }),
		s('Dune', { year: 2021 }), // duplicate
		{ name: '', type: 'movie', why: '' } // junk
	],
	['movie', 'anime'],
	lookup,
	new Set([`movie-${saved.id}`])
);
assert.deepEqual(
	out.map((o) => o.title.id),
	[dune.id, yourName.id]
);
assert.equal(out[0].why, 'because');
assert.equal(lookups, 1, 'all picks in one lookup');

// kinds narrow: only movies wanted → the anime film is dropped
const onlyMovies = await resolve([s('Your Name', { type: 'anime' }), s('Dune', { year: 2021 })], ['movie'], lookup, new Set());
assert.deepEqual(
	onlyMovies.map((o) => o.title.id),
	[dune.id]
);

// a failing search drops that pick only; at most 12 shown
const lots = Array.from({ length: 20 }, (_, i) => s(`T${i}`));
const pool = async (picks: Suggestion[]) => picks.map((p) => (p.name === 'T0' ? [] : [t(p.name)]));
const twelve = await resolve(lots, ['movie'], pool, new Set());
assert.equal(twelve.length, PICKS_MAX);
assert.equal(twelve[0].title.name, 'T1');
// a lookup that fails finds nothing, without throwing
assert.deepEqual(await resolve(lots.slice(0, 3), ['movie'], async () => { throw new Error('down'); }, new Set()), []);

// answer shape
assert.deepEqual(answerOf({ taste: ' You like quiet. ', picks: [s('A')] }), { taste: 'You like quiet.', picks: [s('A')] });
assert.deepEqual(answerOf([s('B')]), { taste: '', picks: [s('B')] });
assert.deepEqual(answerOf(null), { taste: '', picks: [] });
assert.match(prompt('x', ['movie'], 'Loved (9-10): A'), /NEVER suggest anything listed above/);

console.log('taste.check: ok');

// filters from search: genres and years reach the prompt; the year range is enforced on the results
assert.match(prompt('x', ['anime'], '', { genres: ['Comedy', 'Romance'], from: 2000, to: 2010 }), /genres: Comedy, Romance\.[\s\S]*released 2000-2010/);
assert.doesNotMatch(prompt('x', ['anime'], ''), /genres:|released/);
assert.ok(inYears('2005', { genres: [], from: 2000, to: 2010 }) && !inYears('1999', { genres: [], from: 2000, to: 0 }) && !inYears('', { genres: [], from: 0, to: 2010 }));
assert.ok(inYears('', { genres: [], from: 0, to: 0 }));
// prerequisites: watched ones drop out (by TMDB match, else by name); others stay, in order
{
	const items = [{ type: 'movie', id: 1, name: 'Iron Man', status: 'watched' }, { type: 'movie', id: 2, name: 'Thor', status: 'planning' }, { type: 'tv', id: 9, name: 'Loki', status: 'watched' }];
	const left = notWatched([{ name: 'Iron Man', title: { type: 'movie', id: 1 } }, { name: 'Thor', title: { type: 'movie', id: 2 } }, { name: 'loki' }, { name: 'Unknown Film' }], items);
	if (JSON.stringify(left.map((b) => b.name)) !== JSON.stringify(['Thor', 'Unknown Film'])) throw new Error('notWatched ' + JSON.stringify(left));
}

console.log('filters ok');
