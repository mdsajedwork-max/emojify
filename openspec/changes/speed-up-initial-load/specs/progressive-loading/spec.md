## Purpose

Makes the app show useful content fast and fill in step by step: the shell, then catalog text row by row, then sharp images, then the user's own badges. No single slow source (a TMDB call, the session restore, the database connection) may hold up everything else.

## ADDED Requirements

### Requirement: Catalog rows appear independently
On Home, Movies, TV and Anime (browse view), the hero SHALL be shown as soon as its data is ready, without waiting for the other rows. Every other row (including "You might also like" and the popular, top rated and similar rows) MUST replace its own skeleton when its own data arrives, in whatever order the rows finish. A row that fails MUST show its own error state, and the other rows MUST be unaffected.

#### Scenario: One slow row
- **WHEN** Home loads and the Anime row's TMDB call takes 3 seconds longer than the rest
- **THEN** the hero, "You might also like", Movies and TV rows are shown with their titles before the Anime row arrives, and the Anime row shows a skeleton until then

#### Scenario: One failed row
- **WHEN** the TV row's TMDB call fails on the TV page
- **THEN** that row shows its "couldn't load" state and every other row loads normally

#### Scenario: Hero fails
- **WHEN** the trending call fails on Home
- **THEN** the hero area shows its error state, and the other rows still load and are shown

### Requirement: Images sharpen after a small preview
Poster and backdrop images on catalog rows, the hero and title pages SHALL first show a low-resolution version of the same image, blurred, and then switch to the full-resolution image once it has fully loaded. The switch MUST NOT shift the layout. If the full image fails, the preview MUST stay visible, and if both fail, the existing no-image placeholder is shown.

#### Scenario: Slow network
- **WHEN** a poster row is shown on a slow connection
- **THEN** each card shows a blurred preview of its poster before its sharp poster appears, and the card's size does not change when it does

#### Scenario: Title text before images
- **WHEN** a row's data has arrived but its images have not
- **THEN** the title names, years and ratings are already readable

### Requirement: Catalog content does not wait for the session
Catalog content (Home, Movies, TV, Anime, title and person pages) SHALL be shown as soon as its data is ready, even if the signed-in session has not finished restoring. Only user-specific parts (status and review badges, the list button on a title, the avatar and account menu) MAY wait for the session. A visitor whose session turns out to be signed out MUST still be sent to the sign-in page. My List, profile pages and the AI page MAY keep waiting for the session before showing their content.

#### Scenario: Returning user on a slow device
- **WHEN** a signed-in user opens Home and their session takes longer to restore than the catalog data takes to load
- **THEN** the hero and rows are shown first, and badges and the avatar appear once the session is restored

#### Scenario: Signed-out visitor
- **WHEN** a signed-out visitor opens /movies directly
- **THEN** they are sent to the sign-in page once the app has confirmed there is no session

### Requirement: User data does not block the first content
On catalog pages, loading the user's list, follows and profile from the database SHALL NOT delay showing catalog content. Status and review badges MUST appear on the cards they belong to once the user's list has loaded, without reloading the page.

#### Scenario: Badges arrive later
- **WHEN** a signed-in user with saved titles opens Home
- **THEN** the rows are shown first, and the review emoji and status badges appear on matching cards once the list has loaded

#### Scenario: List actions still work
- **WHEN** the user opens the list sheet on a title right after the page appears
- **THEN** the sheet works as it did before this change, waiting for the list if it has not loaded yet

### Requirement: Redirect sign-in check only after a redirect
The app SHALL check for a completed redirect sign-in only on the first page load after this device started one. Other page loads MUST NOT contact the sign-in helper pages (`/__/auth/*`). Redirect sign-in MUST keep working, and its errors MUST still be shown on the sign-in page.

#### Scenario: Normal app open
- **WHEN** a signed-in user opens or reloads any app page
- **THEN** no request is made to `/__/auth/*`

#### Scenario: Popup blocked
- **WHEN** the sign-in popup is blocked and the user completes sign-in by redirect
- **THEN** they come back signed in, and on a failure the sign-in page shows the error

### Requirement: Effect scripts are cached between visits
The vendored effect scripts SHALL be cached by the browser between visits without a revalidation request each time, and a new version of a script MUST reach users after a deploy.

#### Scenario: Second visit
- **WHEN** a user opens the app a second time on the same day
- **THEN** the effect scripts are served from the browser cache with no network request

#### Scenario: Script updated
- **WHEN** a deploy changes an effect script
- **THEN** users get the new script on their next visit
