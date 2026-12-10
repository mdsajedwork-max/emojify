// Run: node src/lib/merge.check.ts
import assert from 'node:assert/strict';
import { plan, type Doc, type Side } from './merge.ts';

const at = (n: number) => ({ toMillis: () => n });
const side = (list: [string, Doc][], reviews: [string, Doc][] = [], folders: Side['folders'] = []): Side => ({
	list: new Map(list),
	reviews: new Map(reviews),
	folders
});
let n = 0;
const newId = () => `new${++n}`;

// newer wins (the review's time counts), older loses, only-mine is added
const owner = side(
	[['movie-1', { status: 'watched', addedAt: at(1), folders: ['o1'] }], ['movie-2', { status: 'planning', updatedAt: at(50) }]],
	[['movie-1', { rating: 5, updatedAt: at(10) }]],
	[{ id: 'o1', name: 'Date night' }]
);
const joiner = side(
	[
		['movie-1', { status: 'watched', addedAt: at(2), folders: ['j1', 'j2'] }],
		['movie-2', { status: 'dropped', updatedAt: at(40) }],
		['tv-3', { status: 'ongoing', seasons: [1, 2], totalSeasons: 4, addedAt: at(5), folders: ['j3'] }]
	],
	[['movie-1', { rating: 9, note: 'loved it', updatedAt: at(20) }]],
	[{ id: 'j1', name: ' date NIGHT ' }, { id: 'j2', name: 'Horror' }, { id: 'j3', name: 'Later' }]
);
const p = plan(owner, joiner, newId, 2);
assert.deepEqual(p.newFolders, [{ id: 'new1', name: 'Horror' }]); // "Date night" joins o1; "Later" is over the limit of 2
assert.deepEqual(
	p.writes.map((w) => [w.key, w.doc.folders, w.review?.rating ?? null]),
	[
		['movie-1', ['o1', 'new1'], 9],
		['tv-3', [], null]
	]
);
// season progress travels with the title
const tv = p.writes.find((w) => w.key === 'tv-3')!.doc;
assert.deepEqual([tv.status, tv.seasons, tv.totalSeasons], ['ongoing', [1, 2], 4]);

// episodes: a newer episode tick makes that side win, and its episodes travel with the title
const withEps = (list: [string, Doc][], eps: [string, Doc][]): Side => ({ ...side(list), episodes: new Map(eps) });
const o2 = withEps([['tv-5', { status: 'ongoing', seasons: [1], updatedAt: at(10) }]], [['tv-5', { s: { 2: [1] }, updatedAt: at(10) }]]);
const j2 = withEps([['tv-5', { status: 'ongoing', seasons: [1], updatedAt: at(5) }]], [['tv-5', { s: { 2: [1, 2, 3] }, updatedAt: at(30) }]]);
const w2 = plan(o2, j2, newId, 20).writes;
assert.deepEqual(w2.map((w) => [w.key, (w.episodes?.s as Record<string, number[]>)[2]]), [['tv-5', [1, 2, 3]]]);
// owner newer: nothing written
assert.equal(plan(j2, { ...o2, episodes: new Map() }, newId, 20).writes.length, 0);
console.log('merge ok');
