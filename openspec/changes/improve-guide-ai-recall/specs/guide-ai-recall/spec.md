## Purpose

Makes AI-built franchise guides as complete and accurate as possible. The AI researches the web, including community-maintained lists. Our own limits and TMDB matching don't throw real titles away. Users see what couldn't be matched. Each guide shows its most successful title as its cover.

## ADDED Requirements

### Requirement: One web-searching AI call with a fallback
Creating a guide, adding titles to a guide, asking again from the preview, and refreshing a guide SHALL each send one request to Gemini, on the user's own key, with Google Search enabled and a JSON list answer. If that request is refused because of the model, the search tool or quota, or its answer can't be read as a title list, the system MUST retry the same request once without search. Only if the retry also fails is the user shown an error. AI picks MUST keep its current behavior.

#### Scenario: Search available
- **WHEN** a user with a key whose model supports search builds a guide
- **THEN** one Gemini request with Google Search enabled is made, and its titles go to the preview

#### Scenario: Search refused
- **WHEN** the Gemini request with search is refused (for example, the model doesn't support search with JSON output, or the search allowance is used up)
- **THEN** the same request is sent once without search, and its titles go to the preview, with no error shown

#### Scenario: Unreadable answer
- **WHEN** the answer with search is text that isn't a valid title list
- **THEN** the system first tries to read a title list out of it, and if that fails, retries without search

### Requirement: Structured prompt content
The guide prompt SHALL contain:
- the guide's name;
- the example title, when there is one;
- the user's description, marked as overriding the defaults;
- an instruction to research community-maintained lists (encyclopedia lists of the franchise's films and series, the franchise's fan wiki, watch-order guides);
- default inclusions: theatrical films, live-action series, animated series, TV films, specials, spin-offs and prequels in the same continuity;
- default exclusions: documentaries, making-ofs, games, fan films, parodies, unrelated remakes;
- an instruction to go through every category and era before answering;
- the titles already known (not to repeat);
- the output format: official English title, first release year, movie or tv, category, one entry per series.

It MUST NOT cap the number of titles. Guide requests MUST use a low temperature (0.2).

#### Scenario: User rules override defaults
- **WHEN** the description says "include the LEGO specials"
- **THEN** the prompt contains that description marked as overriding the default exclusions

#### Scenario: No length cap
- **WHEN** any guide prompt is built
- **THEN** it doesn't limit how many titles the AI may return

### Requirement: Limits sized for big franchises
The server SHALL accept up to 250 suggestions per request. Creating a guide or adding titles after a preview MUST add up to 150 new titles. An unattended refresh MUST add at most 50. A guide MUST hold at most 300 titles. Suggestions beyond a limit MUST NOT be silently counted as matched.

#### Scenario: Large franchise
- **WHEN** the AI returns 120 valid titles for a new guide and all match TMDB
- **THEN** the preview shows all 120 and creating the guide saves all 120

#### Scenario: Refresh limit
- **WHEN** a monthly refresh finds 80 new titles
- **THEN** at most 50 are added

### Requirement: Year-aware TMDB matching
Each suggestion with a year SHALL first be searched on TMDB with that year (release year for movies, first air year for series). It MUST be searched without a year only if that finds no match. The existing name and year matching rules still decide what counts as a match.

#### Scenario: Remake with the same name
- **WHEN** the AI suggests "Dune" (1984), a movie
- **THEN** it matches the 1984 film, not the 2021 one

### Requirement: Collection expansion
For every matched movie that belongs to a TMDB collection, the preview SHALL also include that collection's other movies (with posters) that aren't already in it. They MUST be ticked by default and labelled as coming from TMDB. This MUST NOT use any AI request.

#### Scenario: One Iron Man film pulls in the rest
- **WHEN** the AI's list matches "Iron Man" (2008) but not "Iron Man 3"
- **THEN** the preview also shows "Iron Man 2" and "Iron Man 3" from the Iron Man collection

### Requirement: Unfound names are listed
The preview SHALL list the names (with year and type) of suggestions that couldn't be matched on TMDB, collapsed by default, along with their count.

#### Scenario: Seeing what failed
- **WHEN** 4 suggestions couldn't be matched
- **THEN** the preview shows "4 not found on TMDB", and opening it lists those 4 names with their years

### Requirement: Cover is the most successful title
Every time a guide is created, has titles added or is refreshed, its cover SHALL be set to the backdrop of the movie with the highest box-office revenue on TMDB among its titles. If no movie in the guide has revenue data, the cover MUST be the backdrop of the title with the most TMDB votes. Titles without a backdrop are skipped. If no title has a backdrop, the cover stays as it was.

#### Scenario: Star Wars cover
- **WHEN** the Star Wars Collection guide is refreshed
- **THEN** its cover becomes the backdrop of the movie with the highest TMDB revenue in it

#### Scenario: Series-only guide
- **WHEN** a guide contains only series
- **THEN** its cover is the backdrop of the series with the most TMDB votes
