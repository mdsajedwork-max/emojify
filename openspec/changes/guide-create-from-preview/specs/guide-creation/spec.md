## Purpose

Building a shared guide with AI: the AI suggests titles, the person reviews a preview, then saves it. Covers how the preview is checked, how the cover and description are chosen, and what saving may and may not do.

## ADDED Requirements

### Requirement: The preview does all lookups
The preview SHALL match every suggestion on TMDB, include the starting title, and include each movie's box office and vote count, the chosen cover and an AI-written description. Each ask and each "Try again" SHALL produce a fresh preview, with its cover and description chosen again from the titles found.

#### Scenario: Try again finds a bigger earner
- **WHEN** a recheck adds a title with a higher box office than any title in the last preview
- **THEN** the new preview shows that title's backdrop as the cover

#### Scenario: Description in the preview
- **WHEN** a preview is shown
- **THEN** it shows the description the guide will be saved with (or none, if the AI could not write one)

### Requirement: Saving only writes
Creating a guide, or adding titles to one, SHALL make no TMDB or AI requests. It SHALL save the preview's titles that are still ticked, with their stored details, the preview's description and a cover chosen from those titles.

#### Scenario: TMDB is slow at save time
- **WHEN** TMDB is rate-limiting or unreachable while the person taps Create on a ready preview
- **THEN** the guide is saved with every ticked title

#### Scenario: Unticking the cover title
- **WHEN** the person unticks the title the preview chose as the cover and saves
- **THEN** the cover is the ticked title with the highest box office (else the most votes) that has a backdrop

### Requirement: Saved titles come from a preview
The server SHALL accept on save only titles that its own preview returned unchanged, within one hour of that preview. Titles that were altered, invented or are older SHALL be refused, and nothing SHALL be saved.

#### Scenario: Altered title
- **WHEN** a save request contains a title whose details differ from what the preview returned
- **THEN** the save is refused and no guide is written

#### Scenario: Old preview
- **WHEN** the person taps Create more than an hour after the preview
- **THEN** the save is refused with "This preview expired, ask again"

### Requirement: Clear failure messages
A preview that fails because of TMDB SHALL say "TMDB is busy, try again" after retrying. No title SHALL be dropped silently: suggestions that could not be checked because of a TMDB error SHALL be counted with the unmatched ones.

#### Scenario: TMDB rate limit during the preview
- **WHEN** TMDB refuses a lookup once during a preview
- **THEN** the lookup is retried and the preview completes normally
