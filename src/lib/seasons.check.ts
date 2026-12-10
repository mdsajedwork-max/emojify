// Run: node src/lib/seasons.check.ts
import assert from 'node:assert/strict';
import { airedCount, catchUp, seasonStatus, toSeasons, seenText } from './seasons.ts';

// aired: past date with episodes; specials don't count; future and empty seasons don't
const s = toSeasons(
	[
		{ season_number: 0, name: 'Specials', episode_count: 3, air_date: '2010-01-01' },
		{ season_number: 1, name: 'S1', episode_count: 10, air_date: '2010-01-01' },
		{ season_number: 2, name: 'S2', episode_count: 10, air_date: '2012-01-01' },
		{ season_number: 3, name: 'S3', episode_count: 0, air_date: '2030-01-01' },
		{ season_number: 4, name: 'S4', episode_count: 8, air_date: null }
	],
	'2026-12-03'
);
assert.equal(airedCount(s), 2);

// status follows the ticked seasons
assert.equal(seasonStatus([], 4), 'planning');
assert.equal(seasonStatus([2], 4), 'ongoing');
assert.equal(seasonStatus([1, 2, 3, 4], 4), 'watched');
assert.equal(seasonStatus([0, 1, 2, 3, 4], 4), 'watched'); // specials ignored
assert.equal(seasonStatus([1, 2], 4, 'dropped'), 'dropped');
assert.equal(seasonStatus([1, 1], 2), 'ongoing'); // duplicates count once

// new season: a watched show goes back to ongoing and is tagged
assert.deepEqual(catchUp({ status: 'watched', seasons: [1, 2, 3, 4], totalSeasons: 4 }, 5), {
	totalSeasons: 5,
	status: 'ongoing',
	newSeason: true
});
assert.equal(catchUp({ status: 'watched', seasons: [1, 2], totalSeasons: 2 }, 2), null); // nothing new
assert.deepEqual(catchUp({ status: 'ongoing', seasons: [1], totalSeasons: 2 }, 3), { totalSeasons: 3, status: 'ongoing' });
// watched before season tracking: all aired seasons count as watched
assert.deepEqual(catchUp({ status: 'watched' }, 3), { seasons: [1, 2, 3], totalSeasons: 3 });
assert.equal(catchUp({ status: 'planning' }, 3), null);
// what a dropped series' review covers
assert.equal(seenText([2, 1, 4], { 3: [1, 2, 3, 4], 4: [1], 0: [1] }), 'S1–S2, S4, S3 (4 eps)');
assert.equal(seenText([], { 2: [5] }), 'S2 (1 ep)');
assert.equal(seenText([]), '');
console.log('seasons ok');
