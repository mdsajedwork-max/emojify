## Purpose

Keeps list upkeep and AI picks within a small, predictable number of TMDB and Gemini calls, so the app stays fast on phones and inside free API quotas.

## ADDED Requirements

### Requirement: New-season check runs at most once a day per account
The app SHALL check the signed-in list for newly aired seasons at most once per calendar day (device local time) per account on a device. Opening My List again on the same day SHALL NOT call TMDB for this check. A check that fails SHALL be retried on the next My List open that day.

#### Scenario: Second open on the same day
- **WHEN** a user opens My List, the check completes, and they open My List again the same day
- **THEN** no season lookup request is sent the second time

#### Scenario: Next day
- **WHEN** the user opens My List on a later day
- **THEN** the check runs once again

#### Scenario: Failed check
- **WHEN** the check fails (network or TMDB error)
- **THEN** the day is not recorded as checked, and the next My List open tries again

### Requirement: Ended shows are not checked for new seasons
The check SHALL skip series that TMDB reports as ended or canceled. When a lookup finds a show has ended, the app SHALL record that on its list item, and later checks SHALL leave it out without a lookup. A show with no ended mark SHALL be checked as before.

#### Scenario: Show finds out it ended
- **WHEN** the check looks up a watched series and TMDB reports it as Ended
- **THEN** its list item is marked ended, and its aired seasons are still caught up in the same check

#### Scenario: Ended show on a later day
- **WHEN** the next day's check runs and a series is already marked ended
- **THEN** no lookup is sent for that series

#### Scenario: Returning series
- **WHEN** TMDB reports a series as Returning Series
- **THEN** it is not marked ended and stays in future checks

### Requirement: Genres saved with a title when they are known
When a title is added to My List from a page that already has its genres, the app SHALL save those genres on the list item. The folder page SHALL use saved genres first and SHALL look up only titles that have none.

#### Scenario: Added from the title page
- **WHEN** a user adds a title from its title page
- **THEN** the list item carries the title's genres, and the folder page shows its genre chip without a lookup

#### Scenario: Older item without genres
- **WHEN** the folder page shows an item saved before this change
- **THEN** its genres come from the device cache or a lookup, as today

### Requirement: One lookup request per AI run
After Gemini answers, the app SHALL find all suggested titles on TMDB through a single request to its own server, not one request per title. Results SHALL keep the order and the matching rules (kind, year, already-saved filtering) that AI picks use today.

#### Scenario: AI run with 12 suggestions
- **WHEN** an AI picks run returns 12 suggestions
- **THEN** the browser sends one lookup request for all of them

#### Scenario: Some suggestions not found
- **WHEN** some suggested titles have no TMDB match
- **THEN** they are left out and the rest are shown in the AI's order

### Requirement: Same AI request reuses the day's answer
The app SHALL keep each AI picks answer on the device until the end of the day, keyed by the mood, the chosen kinds, the filters and the current list. Repeating the same request that day SHALL show the kept answer without calling Gemini. A changed list (a title added, removed, or rated) SHALL make a new call. The home hero SHALL keep using its daily picks as today.

#### Scenario: Same mood twice
- **WHEN** a user runs "Cozy & light" for all kinds, then runs it again the same day without changing their list
- **THEN** the second run shows the same picks with no Gemini call

#### Scenario: List changed in between
- **WHEN** the user rates a title between the two runs
- **THEN** the second run calls Gemini again

#### Scenario: Failed answers are not kept
- **WHEN** a run fails
- **THEN** nothing is kept, and running it again calls Gemini
