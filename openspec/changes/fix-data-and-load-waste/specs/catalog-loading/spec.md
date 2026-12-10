## Purpose

Keeps catalog pages fast and TMDB usage low: repeated requests are served from a short-lived server cache, independent data loads in parallel, and only likely clicks are preloaded.

## ADDED Requirements

### Requirement: Short-lived server cache for TMDB
The server SHALL reuse a successful TMDB response for the same request (same path and parameters) for 10 minutes, and genre lists for 24 hours. Identical requests that are already in flight MUST share one upstream call. Failed responses MUST NOT be cached.

#### Scenario: Revisiting a page
- **WHEN** a user opens Movies, goes elsewhere, and returns to Movies within 10 minutes
- **THEN** the second visit makes no TMDB calls

#### Scenario: Concurrent identical requests
- **WHEN** two requests for the same TMDB path and parameters arrive while the first is still waiting on TMDB
- **THEN** only one call is made to TMDB and both get its result

#### Scenario: Failure is not remembered
- **WHEN** a TMDB call fails and the same request is made again
- **THEN** TMDB is called again

#### Scenario: Searching on a category page
- **WHEN** a user submits several searches on the Movies page within a day
- **THEN** the movie genre list is fetched from TMDB at most once

### Requirement: Independent sections load in parallel
On Home, Movies, TV and Anime, every section that does not depend on the trending list SHALL start loading at the same time as the trending list. Only "You might also like" MAY wait for it.

#### Scenario: Home page load time
- **WHEN** Home loads
- **THEN** the Movies, TV and Anime rows are requested without waiting for the trending response

### Requirement: Preload only likely clicks
Hovering a navigation link (bottom nav, "See all") SHALL preload that page. Hovering a poster or hero slide MUST NOT load the title's details; its details load when the press starts.

#### Scenario: Moving the mouse across a poster row
- **WHEN** a user moves the pointer across a row of 20 posters without clicking
- **THEN** no title-detail requests are made

#### Scenario: Opening a title
- **WHEN** a user presses a poster
- **THEN** the title's details start loading on press, and the title page opens after release
