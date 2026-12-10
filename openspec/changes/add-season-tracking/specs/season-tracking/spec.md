## Purpose

Lets users track which seasons of a TV or anime series they have watched, see half-watched shows as Ongoing, and notice when a finished show gets a new season.

## ADDED Requirements

### Requirement: Per-season watched state
For a saved TV or anime TV title, the system SHALL let the owner mark each aired season as watched or unwatched independently. Specials (season 0) SHALL be listed but SHALL NOT count toward completion. Seasons that have not aired yet SHALL NOT be shown as markable. Movies SHALL NOT offer seasons.

#### Scenario: Mark one season
- **WHEN** the owner of a 4-season show ticks season 2 only
- **THEN** season 2 is saved as watched and seasons 1, 3 and 4 stay unwatched

#### Scenario: Unmark a season
- **WHEN** the owner unticks a watched season
- **THEN** that season is saved as unwatched and the others are unchanged

#### Scenario: Unsaved show
- **WHEN** the owner ticks a season of a show that is not in their list
- **THEN** the show is added to their list with that season watched

#### Scenario: Specials ignored
- **WHEN** a show has seasons 0–3 and the owner ticks seasons 1–3
- **THEN** the show counts as fully watched

### Requirement: Watched opens the season list
For a series, choosing Watched SHALL first list its seasons, pre-ticked with the ones already watched, with an "All seasons" option. Saving with every aired season ticked SHALL mark the show Watched and continue to the review. Saving with only some ticked SHALL save them and make the show Ongoing, with no review.

#### Scenario: Full show
- **WHEN** the owner chooses Watched on a 3-season show, picks "All seasons" and saves
- **THEN** seasons 1–3 are saved as watched, the status becomes Watched and the review form opens

#### Scenario: Some seasons
- **WHEN** the owner chooses Watched on a 5-season show, ticks seasons 1–2 and saves
- **THEN** seasons 1–2 are saved, the status becomes Ongoing and no review form is shown

#### Scenario: Watched on a dropped show
- **WHEN** the owner chooses Watched on a Dropped show and saves seasons 1–2 of 5
- **THEN** the status becomes Ongoing

### Requirement: Status follows seasons
For series, the status SHALL be derived from the watched seasons, except Dropped, which the owner sets explicitly:
- no seasons watched → Planning
- some but not all aired seasons watched → Ongoing
- all aired seasons watched → Watched

Ongoing SHALL NOT be selectable directly. Choosing Planning SHALL clear the watched seasons. Choosing Dropped SHALL keep them.

#### Scenario: Becomes ongoing
- **WHEN** a Planning show gets its first season ticked and it has more aired seasons
- **THEN** its status is Ongoing

#### Scenario: Back from watched
- **WHEN** the owner unticks a season of a Watched show
- **THEN** its status is Ongoing

#### Scenario: Dropped keeps progress
- **WHEN** the owner drops a show with seasons 1–2 watched
- **THEN** the status is Dropped and seasons 1–2 stay watched

#### Scenario: Planning clears progress
- **WHEN** the owner sets an Ongoing show to Planning
- **THEN** no seasons are watched

### Requirement: Review only when fully watched
For series, writing or editing an emoji review SHALL be possible only while the status is Watched. A review written earlier SHALL record how many aired seasons the show had when it was written.

#### Scenario: Ongoing cannot review
- **WHEN** the owner opens the options of an Ongoing show without a review
- **THEN** no review form is offered

#### Scenario: Review records season
- **WHEN** the owner reviews a Watched 4-season show
- **THEN** the review is shown as written at season 4

### Requirement: New season moves show back to ongoing
When the owner's My List is opened, the system SHALL check the current aired season count of each series that is Watched or Ongoing. If a Watched show now has more aired seasons than were recorded, its status SHALL become Ongoing and it SHALL show a "New season" tag until all aired seasons are watched again. An existing review SHALL be kept, still visible, labelled with the season it was written at, and editable once the show is Watched again.

#### Scenario: New season airs
- **WHEN** a show recorded as 4 seasons and Watched now has 5 aired seasons and the owner opens My List
- **THEN** the show is Ongoing, tagged "New season", and its review is shown as "reviewed at S4"

#### Scenario: Catching up
- **WHEN** the owner then ticks season 5
- **THEN** the show is Watched, the tag disappears, and the review can be edited

#### Scenario: Lookup fails
- **WHEN** the season count cannot be fetched
- **THEN** the list shows the stored status unchanged and no error blocks the page

### Requirement: Ongoing in My List
My List SHALL show an Ongoing filter with its count, alongside the other statuses. Each series that is Ongoing or Dropped with watched seasons SHALL show its progress as "S<watched> of <aired>" (fully watched series need none). Other people viewing a public list SHALL see the same Ongoing status and progress.

#### Scenario: Filter ongoing
- **WHEN** the owner selects the Ongoing chip
- **THEN** only series with some but not all seasons watched are shown

#### Scenario: Progress label
- **WHEN** a show has 2 of 5 aired seasons watched
- **THEN** its card shows "S2 of 5"
