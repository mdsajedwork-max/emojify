## Purpose

Lets signed-in users browse, search and view details of movies, TV shows, cartoons and anime, using data from TMDB.

## ADDED Requirements

### Requirement: Category browsing
The system SHALL offer four categories: Movies, TV Shows, Cartoons (animation, excluding Japanese-original titles) and Anime (Japanese-original animation, movies and TV). Each SHALL list popular titles with poster, title, year and rating, 20 per page, with next and previous paging.

#### Scenario: Open a category
- **WHEN** a signed-in user opens the Anime category
- **THEN** they see up to 20 Japanese-original animated titles sorted by popularity

#### Scenario: Next page
- **WHEN** the user goes to the next page of a category
- **THEN** the next 20 titles are shown, and none from the previous page are repeated

### Requirement: Search
The system SHALL let a user search movies and TV shows by title and show matching results with their type (movie or TV).

#### Scenario: Matching search
- **WHEN** the user searches "naruto"
- **THEN** results include titles containing "Naruto", each labelled movie or TV

#### Scenario: No results
- **WHEN** the search matches nothing
- **THEN** a "No results" message is shown

### Requirement: Title details
The system SHALL show a detail page for any listed title with overview, genres, release or first-air date, rating and backdrop image.

#### Scenario: Open a title
- **WHEN** the user selects a title from a list or search
- **THEN** its detail page shows those fields

#### Scenario: Unknown title
- **WHEN** the detail page is requested for an id TMDB does not know
- **THEN** a "Not found" page is shown

### Requirement: Credential secrecy
The system MUST NOT expose the TMDB API key or token to the browser.

#### Scenario: Inspecting browser traffic
- **WHEN** a user inspects page source and network requests
- **THEN** no TMDB credential appears, and no request goes from the browser directly to api.themoviedb.org

### Requirement: Upstream failure
The system SHALL show a friendly error, not a crash, when TMDB is unavailable or rate-limits the app.

#### Scenario: TMDB down
- **WHEN** TMDB returns an error or times out
- **THEN** the user sees "Couldn't load titles, try again" and the rest of the app still works

### Requirement: Attribution
The system SHALL show TMDB attribution ("This product uses the TMDB API but is not endorsed or certified by TMDB" with the TMDB logo) on catalog pages.

#### Scenario: Viewing a catalog page
- **WHEN** any catalog, search or detail page is shown
- **THEN** the TMDB attribution is visible in the footer
