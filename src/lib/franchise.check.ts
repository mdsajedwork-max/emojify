// Run: node src/lib/franchise.check.ts
import assert from 'node:assert/strict';
import { merge, match, matchAll, parse, byDate, keysOf, pickCover, CAP_NEW, CAP_REVIEWED, CAP_TOTAL, CANDIDATES_MAX, type Item } from './server/franchise.ts';
import type { Part } from './server/tmdb.ts';

const part = (id: number, name: string, date: string, type: 'movie' | 'tv' = 'movie'): Part => ({
	id,
	type,
	kind: type === 'tv' ? 'TV' : 'Movie',
	name,
	year: date.slice(0, 4),
	rating: 7,
	backdrop: null,
	poster: `p/${id}`,
	date
});
const tmdb = (p: Part): Item => ({ ...p, from: 'tmdb' });
const ai = (p: Part): Item => ({ ...p, from: 'ai' });

// TMDB items are never dropped, even when the AI brings a different set
const seed = [tmdb(part(1, 'Star Wars', '1977-05-25')), tmdb(part(2, 'Empire', '1980-05-21'))];
const r1 = merge(seed, [ai(part(3, 'Rogue One', '2016-12-16')), tmdb(part(9, 'New TMDB', '1999-01-01'))], 'u1');
for (const s of seed) assert.ok(r1.items.some((t) => t.id === s.id && t.type === s.type), 'TMDB item dropped');
assert.ok(r1.items.some((t) => t.id === 9), 'TMDB addition missing');

// duplicates are removed (same type-id), existing copies win
const r2 = merge(seed, [tmdb(part(1, 'Star Wars (dup)', '1977-05-25')), ai(part(2, 'Empire again', '1980-05-21'))], 'u1');
assert.equal(r2.items.length, seed.length, 'duplicates were added');
assert.equal(r2.added, 0);
assert.equal(r2.items.find((t) => t.id === 1)?.name, 'Star Wars', 'existing copy replaced');
const r3 = merge([], [ai(part(5, 'A', '2000-01-01')), ai(part(5, 'A', '2000-01-01', 'tv'))], 'u1');
assert.equal(r3.items.length, 2, 'same id with a different type should be two titles');

// AI additions record who added them; TMDB ones don't
assert.equal(r1.items.find((t) => t.id === 3)?.by, 'u1');
assert.equal(r1.items.find((t) => t.id === 9)?.by, undefined);

// caps: at most CAP_NEW new per refresh, CAP_TOTAL in all
const many = Array.from({ length: 80 }, (_, i) => ai(part(1000 + i, `T${i}`, `2001-01-${String((i % 28) + 1).padStart(2, '0')}`)));
const r4 = merge([], many, 'u1');
assert.equal(r4.added, CAP_NEW, 'more than CAP_NEW added');
assert.equal(r4.items.length, CAP_NEW);
// a reviewed build or add takes up to CAP_REVIEWED
const lots = Array.from({ length: 200 }, (_, i) => ai(part(7000 + i, `L${i}`, '2005-01-01')));
assert.equal(merge([], lots, 'u1', CAP_REVIEWED).added, CAP_REVIEWED);
assert.equal(merge([], many, 'u1', CAP_REVIEWED).added, 80, 'reviewed cap dropped titles under it');
const full = Array.from({ length: CAP_TOTAL }, (_, i) => tmdb(part(2000 + i, `F${i}`, '1990-01-01')));
const r5 = merge(full, many, 'u1');
assert.equal(r5.items.length, CAP_TOTAL, 'franchise grew past CAP_TOTAL');
assert.equal(r5.added, 0);
// when room is short, TMDB titles win the room over AI titles
const tight = Array.from({ length: CAP_TOTAL - 2 }, (_, i) => tmdb(part(3000 + i, `G${i}`, '1990-01-01')));
const r6 = merge(tight, [ai(part(4001, 'AI one', '2001-01-01')), ai(part(4002, 'AI two', '2002-01-01')), tmdb(part(4003, 'TMDB late', '2003-01-01'))], 'u1');
assert.ok(r6.items.some((t) => t.id === 4003), 'TMDB title lost to the caps');
assert.equal(r6.items.length, CAP_TOTAL);

// undated titles sort last, the rest by date
const r7 = merge([], [ai({ ...part(7, 'Announced', ''), date: '' }), ai(part(8, 'Old', '1980-01-01')), ai(part(9, 'New', '2020-01-01'))], 'u1');
assert.deepEqual(r7.items.map((t) => t.name), ['Old', 'New', 'Announced'], 'undated not last');
assert.equal(byDate({ date: '' }, { date: '2000-01-01' }) > 0, true);

// parse: bad rows dropped, names trimmed and capped, count capped
const junk = [null, 5, { name: '' }, { name: 'x', type: 'anime' }, { name: '  Dune  ', type: 'movie', year: 2021 }, { name: 'Y'.repeat(500), type: 'tv' }];
const p = parse(junk);
assert.equal(p.length, 2);
assert.equal(p[0].name, 'Dune');
assert.equal(p[0].year, 2021);
assert.equal(p[1].name.length, 200);
assert.equal(parse(Array.from({ length: 400 }, (_, i) => ({ name: `n${i}`, type: 'movie' }))).length, CANDIDATES_MAX);

// match: only suggestions that TMDB confirms (name + year) are kept, and no title twice
const catalog = [part(10, 'Dune', '2021-09-15'), part(11, 'Dune: Part Two', '2024-02-27'), part(12, 'Unrelated', '2000-01-01')];
const search = async (name: string, type: 'movie' | 'tv') => catalog.filter((t) => t.type === type && t.name.toLowerCase().includes(name.toLowerCase()));
const m = await match(
	[
		{ name: 'Dune', year: 2021, type: 'movie' },
		{ name: 'Dune', year: 2021, type: 'movie' },
		{ name: 'Made Up Film', type: 'movie' },
		{ name: 'Dune', year: 1984, type: 'movie' }
	],
	search
);
assert.deepEqual(m.map((t) => t.id), [10], 'match kept an unconfirmed or duplicate title');
assert.equal(m[0].from, 'ai');

// the starting title ('user') is kept through the caps, ahead of AI titles, and records who added it
const full2 = Array.from({ length: CAP_TOTAL - 1 }, (_, i) => tmdb(part(5000 + i, `H${i}`, '1990-01-01')));
const start = { ...part(6000, 'Start', '1977-05-25'), from: 'user' as const };
const r8 = merge(full2, [ai(part(6001, 'AI late', '2030-01-01')), start], 'u9');
assert.ok(r8.items.some((t) => t.id === 6000 && t.from === 'user' && t.by === 'u9'), 'starting title dropped by the caps');
assert.ok(!r8.items.some((t) => t.id === 6001), 'AI title kept ahead of the starting title');

// keysOf lists every type-id, so the duplicate lookup sees all of them
assert.deepEqual(keysOf(r8.items.slice(0, 2)), r8.items.slice(0, 2).map((t) => `${t.type}-${t.id}`));
assert.equal(keysOf(r8.items).length, r8.items.length);

// matchAll counts suggestions that matched nothing; duplicates of a found title are not "missing"
const m2 = await matchAll(
	[
		{ name: 'Dune', year: 2021, type: 'movie' },
		{ name: 'Dune', year: 2021, type: 'movie' },
		{ name: 'Made Up Film', type: 'movie' },
		{ name: 'Nope Again', type: 'tv' }
	],
	search
);
assert.equal(m2.found.length, 1, 'matchAll found count');
assert.deepEqual(m2.missing.map((c) => c.name), ['Made Up Film', 'Nope Again'], 'matchAll unfound names');
assert.equal(m2.missing[1].type, 'tv');

// year first: "Dune" 1984 matches the 1984 film even when the plain search lists 2021 first; no year → plain search only
const dunes = [part(20, 'Dune', '2021-09-15'), part(21, 'Dune', '1984-12-14')];
const calls: (number | undefined)[] = [];
const byYear = async (name: string, type: 'movie' | 'tv', year?: number) => {
	calls.push(year);
	return dunes.filter((t) => !year || t.year === String(year));
};
assert.deepEqual((await match([{ name: 'Dune', year: 1984, type: 'movie' }], byYear)).map((t) => t.id), [21]);
assert.deepEqual(calls, [1984]);
// a year off by more than TMDB's (year-search finds nothing) falls back to the plain search
calls.length = 0;
assert.deepEqual((await match([{ name: 'Dune', year: 2022, type: 'movie' }], byYear)).map((t) => t.id), [20]);
assert.deepEqual(calls, [2022, undefined]);

// cover: top revenue with a backdrop, else most votes with a backdrop, else null
const lit = (id: number, extra: Partial<Item>): Item => ({ ...ai(part(id, `C${id}`, '2000-01-01')), backdrop: `b/${id}`, ...extra });
assert.equal(pickCover([lit(1, { revenue: 5, votes: 99 }), lit(2, { revenue: 9 }), { ...lit(3, { revenue: 50 }), backdrop: null }])?.id, 2);
assert.equal(pickCover([lit(4, { votes: 10, type: 'tv' }), lit(5, { votes: 30, type: 'tv' }), lit(6, { revenue: 0, votes: 1 })])?.id, 5, 'series-only: most votes');
assert.equal(pickCover([{ ...lit(7, { revenue: 9 }), backdrop: null }]), null);
assert.equal(pickCover([]), null);

console.log('franchise ok');
