// Run: node src/lib/episodes.check.ts
import assert from 'node:assert/strict';
import { shown, showStatus, staleSeasons, toEpisodes, toggle } from './episodes.ts';

// aired: a past date only; no date or a future one hasn't aired
const eps = toEpisodes(
	[
		{ episode_number: 1, name: 'a', air_date: '2020-01-01', runtime: 50, overview: '' },
		{ episode_number: 2, name: 'b', air_date: null, runtime: null, overview: '' },
		{ episode_number: 3, name: 'c', air_date: '2099-01-01', runtime: 40, overview: '' }
	],
	'2026-12-06'
);
assert.deepEqual(eps.map((e) => e.aired), [true, false, false]);

const aired = [1, 2, 3];
// tick the last one: season finished
assert.deepEqual(toggle([1, 2], 3, true, aired), { eps: [1, 2, 3], done: true });
// untick in a finished season
assert.deepEqual(toggle([1, 2, 3], 2, false, aired), { eps: [1, 3], done: false });
// unaired episodes can't be ticked; they don't hold a season back
assert.deepEqual(toggle([1, 2], 9, true, aired), { eps: [1, 2], done: false });
assert.equal(toggle([1], 2, true, [1, 2]).done, true);
// a season with nothing aired is never finished
assert.equal(toggle([], 1, true, []).done, false);

// older tick (no saved list): shows all aired; the first edit writes the rest
assert.deepEqual(shown(undefined, true, aired), [1, 2, 3]);
assert.deepEqual(shown(undefined, false, aired), []);
assert.deepEqual(toggle(shown(undefined, true, aired), 2, false, aired).eps, [1, 3]);

// renumbered: a saved number TMDB no longer has doesn't count either way
assert.equal(toggle([1, 2, 99], 3, true, aired).done, true);

// new episode: only a ticked season with a saved list goes stale
assert.deepEqual(staleSeasons([1, 2, 3], { 1: [1, 2], 3: [1, 2, 3] }, { 1: [1, 2, 3], 2: [1, 2, 3], 3: [1, 2, 3] }), [1]);

// status: part of a numbered season watched = ongoing; specials alone don't count; dropped stays
assert.equal(showStatus('planning', { 1: [3] }), 'ongoing');
assert.equal(showStatus('planning', { 0: [1, 2] }), 'planning');
assert.equal(showStatus('dropped', { 1: [3] }), 'dropped');
assert.equal(showStatus('watched', {}), 'watched');
console.log('episodes ok');
