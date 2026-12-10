## Purpose

Lets users browse franchises (Marvel, Star Wars, Harry Potter…) as folders, open one to see all its movies and series in release order, track their own progress through it, and search for any franchise.

## ADDED Requirements

### Requirement: Guides tab on My List
My List SHALL have a third tab, "Guides", after Mine and Social, reachable at `?tab=guides`. The tab MUST show a franchise search box and a grid of franchise folders. Each folder MUST show the franchise name, a thumbnail and the user's progress. Folders the user has started (at least one title watched) MUST come first, ordered by most recently updated franchise, followed by the rest.

#### Scenario: Opening the tab
- **WHEN** a user taps "Guides" on My List
- **THEN** the URL becomes `?tab=guides` and the franchise folders and search box are shown

#### Scenario: Started franchises first
- **WHEN** the user has watched 3 Star Wars titles and no Harry Potter titles
- **THEN** the Star Wars folder appears before the Harry Potter folder

#### Scenario: No franchises yet
- **WHEN** the shared database has no franchises
- **THEN** the tab shows an empty state that invites the user to search for a franchise

### Requirement: Progress on folders and franchise pages
Progress SHALL be shown as "watched / total", where total is the number of titles in the franchise and watched is how many of them are in the user's list with status Watched. It MUST update live when the user changes a title's status.

#### Scenario: Progress shown
- **WHEN** a franchise has 33 titles and 12 of them are Watched in the user's list
- **THEN** its folder and page show "12/33"

#### Scenario: Status changes
- **WHEN** the user marks one more title in the franchise as Watched
- **THEN** the progress shows "13/33" without a reload

### Requirement: Franchise page in release order
Opening a folder SHALL show the franchise page at `/guide/[id]`: its name, a cover image, the progress, and every title (movies and series) in release order, oldest first. Titles with no release date MUST come last. Each title MUST use the app's poster card with the user's status and review badges, and open the title's page when tapped. The page MUST have a Back button and no bottom nav, like other detail pages.

#### Scenario: Ordered list
- **WHEN** the user opens the Star Wars franchise
- **THEN** its titles are listed by release date, oldest first, with announced (undated) titles at the end

#### Scenario: Badges on titles
- **WHEN** a title in the franchise is in the user's list with a review
- **THEN** its card shows the user's status and review badge

#### Scenario: Unknown franchise id
- **WHEN** the user opens `/guide/[id]` for an id that does not exist
- **THEN** a "franchise not found" state is shown with a way back to Guides

### Requirement: Franchise search
The Guides tab search SHALL return franchises already in the shared database whose names match the query, followed by TMDB collections that match and are not stored yet. Each result MUST show its name and thumbnail. Opening a stored franchise MUST open its page. Opening a TMDB collection that isn't stored MUST create the franchise from that collection's movies, then open its page.

#### Scenario: Stored franchise found
- **WHEN** the user searches "star wars" and a Star Wars franchise is stored
- **THEN** it is the first result, and tapping it opens its page

#### Scenario: TMDB collection not stored yet
- **WHEN** the user searches "john wick" and taps the TMDB collection result
- **THEN** a John Wick franchise is created with that collection's movies and its page opens

#### Scenario: Nothing found
- **WHEN** a search returns no stored franchise and no TMDB collection
- **THEN** the user sees "no franchise found", plus "Build with AI" if they have a Gemini key, or a hint to add a key in the Account sheet if they don't

### Requirement: Build a franchise with AI
A user with a Gemini key SHALL be able to create a franchise that has no TMDB collection, from a name they type. The franchise MUST contain only titles that were found on TMDB. If no title is found, nothing is created and the user is told.

#### Scenario: Building the MCU
- **WHEN** a user with a key searches "Marvel Cinematic Universe", finds nothing, and taps "Build with AI"
- **THEN** a franchise is created with the MCU movies and series found on TMDB, and its page opens

#### Scenario: Nothing usable
- **WHEN** the AI returns no title that matches TMDB
- **THEN** no franchise is created and the user sees that nothing was found

### Requirement: Readable without a Gemini key
Users without a Gemini key SHALL be able to browse, search and open every stored franchise and create franchises from TMDB collections. AI-only actions (refresh, "Check for new titles", "Build with AI") MUST be replaced by a hint to add a key.

#### Scenario: No key on a franchise page
- **WHEN** a user without a key opens a franchise page
- **THEN** the titles and progress are shown, and instead of "Check for new titles" there is a hint that links to the Account sheet
