// Run: node src/lib/import.check.ts
import assert from 'node:assert/strict';
import { parseFile, stripSeason, candidatesFor, classify, settle, mergePlan, leftToResolve, aiAnswers, aiPrompt, ImportError, ROWS_MAX, type Mine } from './import.ts';
import type { Title } from './server/tmdb';

const T = (id: number, name: string, year: string, type: 'movie' | 'tv' = 'movie', kind: Title['kind'] = type === 'tv' ? 'TV' : 'Movie'): Title => ({ id, type, kind, name, year, rating: 7, backdrop: null, poster: null });

// ---- IMDb ratings: header detection, types, ratings
const imdb = parseFile(
	'﻿Const,Your Rating,Date Rated,Title,Original Title,URL,Title Type,IMDb Rating,Runtime (mins),Year\r\n' +
		'tt1375666,9,2020-01-01,Inception,Inception,u,Movie,8.8,148,2010\r\n' +
		'tt0944947,8,2020-01-01,"Game of Thrones",x,u,TV Series,9.2,57,2011\r\n' +
		'tt1480055,10,2020-01-01,"Winter Is Coming",x,u,TV Episode,9,62,2011\r\n'
);
assert.equal(imdb.source, 'imdb-ratings');
assert.deepEqual(imdb.rows.map((r) => [r.imdb, r.kind, r.status, r.rating]), [['tt1375666', 'movie', 'watched', 9], ['tt0944947', 'tv', 'watched', 8], ['tt1480055', 'movie', 'watched', 10]]);
assert.equal(imdb.rows[2].skip, 'Not a movie or show', 'TV episode skipped');

// ---- IMDb watchlist: planning, no rating
const wl = parseFile('Position,Const,Created,Modified,Description,Title,URL,Title Type,Year\n1,tt0816692,a,b,,Interstellar,u,movie,2014\n');
assert.equal(wl.source, 'imdb-watchlist');
assert.deepEqual([wl.rows[0].status, wl.rows[0].rating, wl.rows[0].year], ['planning', undefined, 2014]);

// ---- Letterboxd: half stars doubled, watchlist by file name
const lb = parseFile('Date,Name,Year,Letterboxd URI,Rating\n2024-01-01,"Dune: Part Two",2024,u,4.5\n2024-01-02,Heat,1995,u,\n');
assert.equal(lb.source, 'letterboxd');
assert.deepEqual(lb.rows.map((r) => [r.name, r.rating, r.status]), [['Dune: Part Two', 9, 'watched'], ['Heat', undefined, 'watched']]);
assert.equal(parseFile('Date,Name,Year,Letterboxd URI\n2024-01-01,Heat,1995,u\n', 'watchlist.csv').rows[0].status, 'planning');

// ---- MyAnimeList: statuses (text and codes), score 0 = none, CDATA, seasons stripped
const mal = parseFile(`<?xml version="1.0"?><myanimelist><myinfo><user_name>x</user_name></myinfo>
<anime><series_title><![CDATA[Shingeki no Kyojin Season 2]]></series_title><series_type>TV</series_type><series_episodes>12</series_episodes><my_score>9</my_score><my_status>Completed</my_status></anime>
<anime><series_title>Mob Psycho 100 III</series_title><series_type>TV</series_type><series_episodes>12</series_episodes><my_score>0</my_score><my_status>Watching</my_status></anime>
<anime><series_title>Tom &amp; Jerry</series_title><series_type>Movie</series_type><series_episodes>1</series_episodes><my_score>7</my_score><my_status>6</my_status></anime>
</myanimelist>`);
assert.equal(mal.source, 'mal');
assert.deepEqual(mal.rows.map((r) => [r.name, r.season, r.status, r.rating]), [
	['Shingeki no Kyojin', 'Season 2', 'watched', 9],
	['Mob Psycho 100', 'III', 'ongoing', undefined],
	['Tom & Jerry', undefined, 'planning', 7]
]);
assert.equal(mal.rows[0].extra, 'TV, 12 eps');

// ---- Emojify CSV export: TMDB id kept
const emo = parseFile('﻿Name,Kind,Year,Status,My rating (1-10),My note,Folders,Seasons watched,TMDB rating,TMDB link\r\nDark,TV,2017,Watched,8,,,,8.4,https://www.themoviedb.org/tv/70523\r\n');
assert.equal(emo.source, 'emojify');
assert.deepEqual([emo.rows[0].tmdb, emo.rows[0].status, emo.rows[0].rating], [{ type: 'tv', id: 70523 }, 'watched', 8]);

// ---- unknown, empty, too large
assert.throws(() => parseFile('a,b\n1,2\n'), ImportError);
assert.throws(() => parseFile('{nope'), ImportError);
assert.throws(() => parseFile('Date,Name,Year\n'), /no titles/);
const big = 'Date,Name,Year\n' + Array.from({ length: ROWS_MAX + 1 }, (_, i) => `d,T${i},2000`).join('\n');
assert.throws(() => parseFile(big), /Import up to/);

// ---- season stripping
for (const [s, base, season] of [
	['Kimetsu no Yaiba 2nd Season', 'Kimetsu no Yaiba', '2nd Season'],
	['Attack on Titan: The Final Season Part 2', 'Attack on Titan', 'The Final Season Part 2'],
	['Spy x Family Part 2', 'Spy x Family', 'Part 2'],
	['Vinland Saga Season 2', 'Vinland Saga', 'Season 2']
]) assert.deepEqual(stripSeason(s, 'anime'), { base, season }, s);
assert.deepEqual(stripSeason('Rocky II', 'movie'), { base: 'Rocky II' }, 'films keep roman numerals');
assert.deepEqual(stripSeason('Season 2', 'anime'), { base: 'Season 2' }, 'a name that is only a suffix stays');

// ---- candidates: same name/year, the row's kind preferred, TMDB id exact
const aot = T(1429, 'Attack on Titan', '2013', 'tv', 'Anime');
assert.deepEqual(candidatesFor(mal.rows[0], [T(9, 'Shingeki no Kyojin', '2015', 'movie'), { ...aot, name: 'Shingeki no Kyojin' }]).map((t) => t.id), [1429]);
assert.deepEqual(candidatesFor(emo.rows[0], [T(70523, 'Dark', '2017', 'tv'), T(1, 'Dark', '2017', 'tv')]).map((t) => t.id), [70523]);

// ---- classify: states, seasons entry, duplicate movie, locked / existing
const rows = [
	{ n: 1, raw: 'AoT', name: 'AoT', kind: 'anime' as const, status: 'watched' as const, rating: 8 },
	{ n: 2, raw: 'AoT S2', name: 'AoT', kind: 'anime' as const, status: 'ongoing' as const, rating: 9 },
	{ n: 3, raw: 'Heat', name: 'Heat', kind: 'movie' as const, status: 'planning' as const },
	{ n: 4, raw: 'Heat', name: 'Heat', kind: 'movie' as const, status: 'watched' as const, rating: 7 },
	{ n: 5, raw: 'Dune', name: 'Dune', kind: 'movie' as const, status: 'watched' as const, rating: 6 },
	{ n: 6, raw: 'Lost', name: 'Lost', kind: 'movie' as const, status: 'watched' as const },
	{ n: 7, raw: 'Saved', name: 'Saved', kind: 'movie' as const, status: 'watched' as const, rating: 3 },
	{ n: 8, raw: 'Mine', name: 'Mine', kind: 'movie' as const, status: 'watched' as const, rating: 2 },
	{ n: 9, raw: 'Ep', name: 'Ep', kind: 'movie' as const, status: 'watched' as const, skip: 'Not a movie or show' }
];
const heat = T(949, 'Heat', '1995');
const saved = T(50, 'Saved', '2001');
const reviewed = T(60, 'Mine', '2002');
const mine = new Map<string, Mine>([
	['movie-50', { type: 'movie', id: 50, reviewed: false }],
	['movie-60', { type: 'movie', id: 60, reviewed: true }]
]);
const cands = [[aot], [aot], [heat], [heat], [T(1, 'Dune', '1984'), T(2, 'Dune', '2021')], [], [saved], [reviewed], []];
const entries = classify(rows, cands, mine);
assert.deepEqual(entries.map((e) => [e.id, e.state, e.resolved]), [
	['r1', 'seasons', false],
	['r3', 'ready', true],
	['r5', 'ambiguous', false],
	['r6', 'notFound', false],
	['r7', 'existing', false],
	['r8', 'locked', true],
	['r9', 'skipped', true]
]);
assert.deepEqual([entries[0].rows.length, entries[0].status, entries[0].rating], [2, 'ongoing', 9], 'seasons: mixed -> ongoing, highest rating');
assert.deepEqual([entries[1].status, entries[1].rating], ['watched', 7], 'same movie twice: further status, higher rating');
assert.equal(leftToResolve(entries), 4);

// ---- resolving, then the merge plan
const done = entries.map((e) => {
	if (e.id === 'r1') return { ...e, resolved: true };
	if (e.id === 'r5') return settle({ ...e, title: e.candidates[1], state: 'ready' }, mine);
	if (e.id === 'r6') return { ...e, choice: 'skip' as const, resolved: true };
	if (e.id === 'r7') return { ...e, choice: 'take' as const, resolved: true };
	if (e.id === 'r8') return { ...e, choice: 'take' as const }; // can't take over a reviewed title
	return e;
});
assert.equal(leftToResolve(done), 0);
const plan = mergePlan(done, mine);
assert.ok(!plan.writes.some((w) => w.title.id === 60), 'a title reviewed here is never written');
assert.deepEqual(plan.writes.map((w) => [w.title.id, w.status, w.rating, w.replace]), [
	[1429, 'ongoing', undefined, false],
	[949, 'watched', 7, false],
	[2, 'watched', 6, false],
	[50, 'watched', 3, true]
]);
assert.deepEqual([plan.added, plan.kept, plan.skipped], [3, 1, 2]);
// keep mine: not written
assert.equal(mergePlan([{ ...done[4], choice: 'keep' }], mine).writes.length, 0);

// ---- AI answers: range, duplicates, bad picks
const amb = [entries[2], entries[3]];
assert.match(aiPrompt(amb), /1\. "Dune"[\s\S]*1\. Dune \(1984, Movie\)[\s\S]*2\. "Lost"/);
assert.deepEqual(
	aiAnswers([{ row: 1, pick: 2, sure: true, why: 'the 2021 one' }, { row: 1, pick: 1, sure: true, why: 'dup' }, { row: 2, pick: 4, search: 'Lost Highway', year: 1997, sure: false, why: 'x' }, { row: 9, pick: 1, sure: true, why: 'out' }], amb),
	[
		{ row: 1, pick: 2, search: undefined, year: undefined, sure: true, why: 'the 2021 one' },
		{ row: 2, pick: -1, search: 'Lost Highway', year: 1997, sure: false, why: 'x' }
	]
);
assert.deepEqual(aiAnswers('nope', amb), []);

console.log('import.check: ok');
