## Purpose

Lets you browse a series' episodes by season and mark each one watched, keeping episode and season progress in step without changing season progress you saved earlier.

## ADDED Requirements

### Requirement: Episodes list on series pages
A TV or anime-series page SHALL show an Episodes section with a season picker. For the chosen season it lists each episode's:
- number
- title
- air date
- runtime, when known
- short summary

Specials (season 0) SHALL be listed after the numbered seasons. The section SHALL open on the first numbered season that isn't fully watched, or on season 1. Movies SHALL NOT show the section.

#### Scenario: Pick a season
- **WHEN** you open a series page and choose Season 2
- **THEN** Season 2's episodes are listed, each with its number, title and air date

#### Scenario: Season list fails to load
- **WHEN** a season's episodes can't be loaded
- **THEN** the section says so and offers Retry, and the rest of the page still works

### Requirement: Tick episodes
Each aired episode SHALL have a watched toggle. An episode that hasn't aired yet (no air date, or a date in the future) SHALL be shown with its air date and SHALL NOT be tickable. Ticking an episode of a title that isn't in My List SHALL add it to My List. Each tick SHALL be saved right away, and SHALL show on the other signed-in device or linked account without a reload.

#### Scenario: Tick one episode
- **WHEN** you tick episode 3 of Season 1 for a show you haven't saved
- **THEN** the show is added to My List as Ongoing, and episode 3 shows as watched after a reload

#### Scenario: Unaired episode
- **WHEN** an episode airs next week
- **THEN** it shows "Airs <date>" and has no toggle

### Requirement: A season tick covers its episodes
Marking a season watched SHALL save every aired episode of that season as watched. Unmarking a season SHALL clear its watched episodes. This applies to single seasons, to "All seasons", and to "Mark full show watched".

#### Scenario: Mark a season watched
- **WHEN** you mark Season 2 (10 aired episodes) watched
- **THEN** episodes 1–10 of Season 2 are saved as watched

#### Scenario: Unmark a season
- **WHEN** you unmark Season 2
- **THEN** none of Season 2's episodes are watched

#### Scenario: Episodes can't be read when ticking a season
- **WHEN** you mark a season watched and its episode list can't be loaded
- **THEN** nothing is saved and you are told to try again

### Requirement: Episodes complete a season
When every aired episode of a numbered season is watched, that season SHALL become watched. When any episode of a watched season is unticked, that season SHALL become unwatched. The show's status SHALL then follow the season rules:
- no seasons and no episodes of a numbered season watched is Planning
- some seasons, or some episodes of a numbered season, is Ongoing
- all aired seasons is Watched
- Dropped stays Dropped

Each change to an episode and to its season SHALL be saved together, so they never disagree.

#### Scenario: Episodes without a full season
- **WHEN** you tick episodes 1–3 of Season 1 of a Planning show, and no season is fully watched
- **THEN** the show is Ongoing and appears under Ongoing in My List, with no "S0 of N" label

#### Scenario: Last episode finishes the season
- **WHEN** Season 1 has 8 aired episodes, 7 are watched, and you tick the 8th
- **THEN** Season 1 becomes watched

#### Scenario: Last episode finishes the show
- **WHEN** ticking an episode makes every aired season watched
- **THEN** the show becomes Watched and you are offered the review, as with season ticks

#### Scenario: Untick in a finished show
- **WHEN** the show is Watched and you untick one episode of Season 2
- **THEN** Season 2 becomes unwatched and the show becomes Ongoing

#### Scenario: Dropped
- **WHEN** the show is Dropped and you tick its remaining episodes
- **THEN** the seasons update, and the show stays Dropped

### Requirement: Earlier progress is kept as it is
Season progress saved before this change SHALL NOT be rewritten, migrated or backfilled. A season marked watched with no saved episodes SHALL show all of its aired episodes as watched. Its episodes SHALL be saved only when you next change one of its episodes or that season.

#### Scenario: Old season tick
- **WHEN** you marked Seasons 1–2 watched before this change and open the show
- **THEN** every aired episode in Seasons 1–2 shows as watched, and nothing is written

#### Scenario: Editing an old season
- **WHEN** you then untick episode 4 of Season 2
- **THEN** Season 2's other aired episodes are saved as watched, episode 4 isn't, and Season 2 becomes unwatched

### Requirement: New episodes in a finished season
When a season that is watched, and has saved episodes, has more aired episodes than are saved as watched, the system SHALL make that season unwatched and recompute the show's status. It SHALL tag the show "New episodes" until the season is finished again. A season with no saved episodes (an older tick) SHALL NOT be changed by this check.

#### Scenario: Weekly show catches up
- **WHEN** you finished all 5 aired episodes of Season 3 and episode 6 airs
- **THEN** the next time you open the show or My List, Season 3 is unwatched, the show is Ongoing and tagged "New episodes"

### Requirement: Specials
Episodes of season 0 SHALL be tickable, but SHALL NOT count towards a season or the show being finished.

#### Scenario: Specials only
- **WHEN** you tick every special of a show and no numbered episodes
- **THEN** the show's seasons are unchanged and its status stays as it was (Planning when it was new)

### Requirement: Removing a title clears its episodes
Removing a series from My List SHALL also delete its saved episodes.

#### Scenario: Remove and re-add
- **WHEN** you remove a show and add it again later
- **THEN** none of its episodes are watched

### Requirement: Shared with a linked account
For linked accounts, episode progress SHALL be read and written in the shared list. When accounts merge, a title's episodes SHALL travel with the version of the title that wins.

#### Scenario: Merge
- **WHEN** both accounts track the same show and the joining account changed it more recently
- **THEN** after the merge, the shared list has the joining account's seasons and episodes for that show
