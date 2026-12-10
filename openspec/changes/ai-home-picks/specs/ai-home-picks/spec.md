## Purpose

Makes the home page personal: AI picks from the person's own list for the hero, the Movies, TV Shows and Anime rows, and "As you liked", with a memory of the person's taste and of how past picks landed, so the picks improve over time. TMDB lists remain the fallback.

## ADDED Requirements

### Requirement: Daily AI home picks per account
For a signed-in person with a Gemini key, the system SHALL make the home hero and the Movies, TV Shows and Anime rows from one Gemini request per account per local day, made on the first home visit of that day. The answer MUST be saved on the account and reused for the rest of the day on every device. No title MUST appear in more than one of these four places, and no title already on the person's list MUST appear. Each row MUST contain only titles of its kind (Movies: films that aren't anime; TV Shows: series that aren't anime; Anime: anime series or films).

#### Scenario: First visit of the day
- **WHEN** a person with a key opens Home for the first time today, and no answer for today is saved on their account
- **THEN** one Gemini request is made, and the hero and the three rows show its picks

#### Scenario: Second device the same day
- **WHEN** the same person opens Home on another device later that day
- **THEN** the saved picks are shown and no Gemini request is made

#### Scenario: No duplicates
- **WHEN** the daily picks are shown
- **THEN** no title appears in both the hero and a row, or in two rows, and none is already on the person's list

### Requirement: "As you liked" from a review above 5
While the "AI for As you liked" setting is on, saving a review rated above 5 (on the 10-point scale) SHALL make one Gemini request for titles similar to that title, using its rating, note and the person's taste memory. The row MUST be titled after that title and keep its picks, on every device, until the next review above 5. Reviews saved within 10 seconds of each other MUST make at most one request, for the last one. Until the first such review, the row MUST show the TMDB similar titles for the person's most recent title rated above 5, as it does today.

#### Scenario: Review above 5
- **WHEN** the setting is on and the person rates a title 8
- **THEN** one Gemini request is made, and the "As you liked <title>" row shows its picks

#### Scenario: Review of 5 or less
- **WHEN** the person rates a title 4
- **THEN** no request is made and the row is unchanged

#### Scenario: Several reviews quickly
- **WHEN** the person rates three titles above 5 within 10 seconds
- **THEN** at most one request is made, for the last of them

### Requirement: Settings toggle for "As you liked"
The account sheet's AI section SHALL show an "AI for As you liked" toggle, saved on the account and applied on every device. It MUST default to on. While it is off, the row MUST use TMDB's similar titles for the most recent title rated above 5 and MUST NOT make Gemini requests. Turning it back on MUST NOT make a request by itself. The next review above 5 does.

#### Scenario: Toggle off
- **WHEN** the person turns the toggle off and rates a title 9
- **THEN** no Gemini request is made and the row shows TMDB similar titles for that title

#### Scenario: Toggle on another device
- **WHEN** the person turns the toggle off on their phone
- **THEN** their PC also uses TMDB similar titles for the row

### Requirement: Taste memory that grows
The system SHALL keep, per account, short taste notes (at most 1,500 characters) and a record of past picks: each pick's title, where and when it was shown, and its outcome (added to the list, rated and with what rating, or ignored after being shown for 7 days). Every daily request MUST include the current notes, the person's list, and recent hits and misses, and its answer MUST include updated notes that refine the previous ones. The pick record MUST keep at most the last 300 picks. The notes and record MUST be readable and writable only by their owner.

#### Scenario: Notes refined daily
- **WHEN** the daily request is made and notes from an earlier day exist
- **THEN** the request includes those notes, and the saved notes are replaced by the refined notes from its answer

#### Scenario: A pick that landed
- **WHEN** a person adds yesterday's pick to their list and rates it 9
- **THEN** the next daily request lists it as a hit with that rating

#### Scenario: A pick that was ignored
- **WHEN** a pick was shown for 7 days and never added
- **THEN** later requests list it as a miss, and it is not picked again

#### Scenario: Privacy
- **WHEN** another signed-in person tries to read someone's taste notes or pick record
- **THEN** the read is refused

### Requirement: Fallbacks
Without a Gemini key, or when a Gemini request or its title lookup fails or gives fewer than 3 usable titles for a place, the system SHALL show what it shows today for that place: trending in the hero, TMDB popular for the Movies, TV Shows and Anime rows, and TMDB similar titles for "As you liked". A failed daily request MUST NOT be retried more than once per visit. The rows MUST keep their "see more" links.

#### Scenario: No key
- **WHEN** a person without a Gemini key opens Home
- **THEN** the hero shows trending and the rows show TMDB popular and similar titles, and no Gemini request is made

#### Scenario: AI fails
- **WHEN** the daily request fails
- **THEN** the hero and rows show their TMDB fallbacks, with no error message blocking the page
