## Purpose

Lets a person bring their watch history from other services' export files into My List. Every row is matched to a TMDB title and shown in a preview where the person settles each mismatch, optionally with AI help, before anything is saved; existing reviews are never overwritten.

## ADDED Requirements

### Requirement: Supported import files
The app SHALL accept these files: an IMDb Ratings CSV, an IMDb Watchlist CSV, a MyAnimeList anime list XML, a Letterboxd-format CSV with Name, Year and Rating columns, and the app's own CSV or JSON export. The file SHALL be read on the device and SHALL NOT be uploaded.

#### Scenario: IMDb ratings file
- **WHEN** a person chooses an IMDb Ratings CSV
- **THEN** each movie, series or mini-series row is read with its IMDb id, title, year and the person's rating

#### Scenario: Unsupported row types are skipped
- **WHEN** an IMDb file contains episodes, video games or other non-movie, non-series rows
- **THEN** those rows appear in the preview as skipped because they are not a movie or show

#### Scenario: File too large
- **WHEN** the chosen file has more than 3,000 rows
- **THEN** the app says the file is too large to import at once, and nothing is imported

#### Scenario: Unreadable file
- **WHEN** the chosen file is not one of the supported formats or cannot be parsed
- **THEN** the app says the file could not be read and names the supported formats, and nothing is imported

### Requirement: Rows are matched to TMDB titles
The app SHALL match each row to a TMDB title. Rows with an IMDb id SHALL be matched by that id. Other rows SHALL be matched by name and year, where a match needs the same or a longer form of the name and a year within one year when both are known. Matching SHALL show progress while it runs.

#### Scenario: Exact match by IMDb id
- **WHEN** a row has an IMDb id that TMDB knows
- **THEN** the row is matched to that TMDB title and marked ready

#### Scenario: Name with one clear match
- **WHEN** a name-matched row has exactly one TMDB result that matches its name and year
- **THEN** the row is matched to it and marked ready

#### Scenario: Name with several possible matches
- **WHEN** a name-matched row has more than one matching TMDB result
- **THEN** the row is marked ambiguous and lists the possible titles

#### Scenario: No match
- **WHEN** no TMDB result matches a row
- **THEN** the row is marked not found and shows its title and year as written in the file

### Requirement: Status and rating mapping
The app SHALL map each source's status and rating onto My List statuses and the 1 to 10 review scale. Ratings SHALL be kept only on rows whose status is Watched or Dropped.

#### Scenario: Rated titles
- **WHEN** a row from an IMDb Ratings file or a Letterboxd-format file has a rating
- **THEN** it imports as Watched with that rating, with Letterboxd half-star ratings from 0.5 to 5 doubled to 1 to 10

#### Scenario: Watchlist titles
- **WHEN** a row comes from an IMDb Watchlist file
- **THEN** it imports as Planning to watch with no rating

#### Scenario: MyAnimeList statuses
- **WHEN** a MyAnimeList row is Completed, Watching, On-Hold, Dropped or Plan to Watch
- **THEN** it imports as Watched, Ongoing, Ongoing, Dropped or Planning to watch, and a score of 0 means no rating

#### Scenario: Rating on a status without reviews
- **WHEN** a row has a rating but imports as Planning to watch or Ongoing
- **THEN** the preview shows that the rating will not be kept

### Requirement: Season rows that point to one show
When several rows match the same TMDB series, the app SHALL combine them into one entry and show them as a conflict for the person to confirm. The combined entry SHALL default to Watched when every row is completed, otherwise Ongoing, with the highest rating among the rows.

#### Scenario: MyAnimeList seasons
- **WHEN** rows for a show's first and second season both match the same TMDB series
- **THEN** the preview shows one combined entry listing both rows, with its default status and rating, waiting for confirmation

### Requirement: Existing My List entries are protected
The import SHALL NOT change a title that is already in My List with a review. A title already in My List without a review SHALL be shown as a conflict where the person keeps their entry or takes the imported one.

#### Scenario: Reviewed title is locked
- **WHEN** a matched row is for a title that already has a review in My List
- **THEN** the row is shown as already here and locked, and the merge leaves that title's status and review unchanged

#### Scenario: Unreviewed title conflict
- **WHEN** a matched row is for a title in My List without a review
- **THEN** the row waits for the person to choose keep mine or take imported, and the merge applies that choice

### Requirement: Preview and manual resolution
The app SHALL show every row of the file in a preview grouped as ready, needs you and already here, with counts. Each row that needs the person SHALL show the file's row next to its TMDB choices and SHALL let the person pick a choice, search TMDB, or skip the row.

#### Scenario: Pick a candidate
- **WHEN** the person picks one of an ambiguous row's TMDB titles
- **THEN** the row becomes resolved with that title

#### Scenario: Search for a not-found row
- **WHEN** the person searches TMDB from a not-found row and picks a result
- **THEN** the row becomes resolved with that title

#### Scenario: Skip a row
- **WHEN** the person skips a row
- **THEN** the row counts as resolved and is not imported

### Requirement: Optional AI help
The preview SHALL offer AI help that starts only when the person asks for it. The AI SHALL suggest a match for each unresolved row using the person's own AI key, choosing only among TMDB results the app found or giving a better name that the app searches and checks. Each suggestion SHALL be marked green when the AI is sure and the app's check agrees, otherwise yellow. Suggestions SHALL apply only when the person accepts them, and the AI SHALL NOT merge.

#### Scenario: AI is not started automatically
- **WHEN** the preview opens with unresolved rows
- **THEN** no AI request is made until the person taps the AI help button

#### Scenario: Suggestions need acceptance
- **WHEN** the AI returns suggestions
- **THEN** each unresolved row shows its suggestion as green or yellow, and rows stay unresolved until the person accepts a suggestion, accepts all green ones, or resolves them by hand

#### Scenario: No AI key
- **WHEN** the person taps AI help without an AI key set
- **THEN** the app explains how to add a key and makes no AI request

#### Scenario: AI request fails
- **WHEN** an AI request fails
- **THEN** the app shows the error and every row keeps its current state

### Requirement: Merge
The merge SHALL be available only when every row is resolved. It SHALL add the ready and resolved rows to My List with their status and rating, apply the person's conflict choices, leave locked titles unchanged, and report how many titles were added, kept and skipped.

#### Scenario: Merge blocked by unresolved rows
- **WHEN** any row still needs the person
- **THEN** the merge button is disabled and shows how many rows are left

#### Scenario: Successful merge
- **WHEN** the person merges with every row resolved
- **THEN** the titles appear in My List and the app shows the counts of added, kept and skipped titles

### Requirement: Resolve progress survives closing
The app SHALL keep an unfinished import's rows and choices on the device and offer to continue it when the import is opened again. A finished or discarded import SHALL be removed from the device.

#### Scenario: Continue an unfinished import
- **WHEN** the person closes the app mid-import and opens the import again
- **THEN** the app offers to continue with the same rows and choices, or start over
