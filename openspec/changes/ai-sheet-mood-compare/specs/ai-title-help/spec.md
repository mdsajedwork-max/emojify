## Purpose

The title page's AI help: one entry point that lets a person ask whether they will like a title, whether it suits their current mood, or how it compares with another title, all spoiler-free.

## ADDED Requirements

### Requirement: AI button opens a choice sheet
Tapping the title page's AI button SHALL open a bottom sheet offering three questions: "Will I like it?", "Good for my mood now?" and "Compare with…". Choosing one SHALL show that question's view in the same sheet, with a way back to the choices. Without an AI key, the sheet SHALL show the existing add-a-key hint instead of the choices.

#### Scenario: Opening the sheet
- **WHEN** a person with an AI key taps the AI button on a title page
- **THEN** a bottom sheet opens listing the three questions, and no AI request is sent yet

#### Scenario: No key
- **WHEN** a person without any AI key taps the AI button
- **THEN** the sheet shows the add-a-key hint

### Requirement: Will I like it keeps today's behaviour
Choosing "Will I like it?" SHALL produce the same answer as the current fit check (verdict, score, watch-first list, likes, cautions, what people say), including reuse of an answer already fetched for that title during the visit.

#### Scenario: Asked before
- **WHEN** the person already got the fit answer for this title this visit and chooses "Will I like it?" again
- **THEN** the saved answer shows immediately without a new AI request

### Requirement: Mood check
Choosing "Good for my mood now?" SHALL let the person describe their mood as free text (typed or spoken) and pick zero or more feeling chips, then ask the AI whether this title suits that mood right now. The answer SHALL include a verdict (yes, maybe, no), a 1-10 score for this mood, a short reason, and, when the verdict is not yes, the mood or moment it would suit better. Asking SHALL require some text or at least one chip. A new mood SHALL send a new request.

#### Scenario: Mood that fits
- **WHEN** the person writes "tired, want something light" on a light comedy and asks
- **THEN** the sheet shows a verdict, a mood score and why it suits that mood

#### Scenario: Nothing entered
- **WHEN** the mood text is empty and no chip is picked
- **THEN** the ask control is disabled

#### Scenario: New mood
- **WHEN** the person changes the mood after an answer and asks again
- **THEN** a new answer for the new mood replaces the old one

### Requirement: Compare two titles
Choosing "Compare with…" SHALL let the person pick a second title by searching titles or choosing from their My List, then ask the AI to compare the two for this person. The answer SHALL show both titles, which one suits them more (or a tie), a 1-10 score for each, and a few short points on where each one wins (for example tone, pacing, length). The current title SHALL NOT be pickable as the second title. A comparison of the same pair SHALL be reused for the rest of the visit, in either order.

#### Scenario: Comparing
- **WHEN** the person picks a second title and asks
- **THEN** the sheet shows both titles, a winner for them, both scores and where each wins

#### Scenario: Same pair again
- **WHEN** the person compares the same two titles again during the visit
- **THEN** the saved comparison shows without a new AI request

### Requirement: Shared answer rules
Every answer in the sheet SHALL be spoiler-free (no twists, deaths, endings or events past the first act or episode), SHALL use the person's list and ratings as their taste, SHALL show the thinking orb while waiting, and SHALL show a readable error with a retry when the AI fails. When only a backup key is set, the answers SHALL still work without web search.

#### Scenario: AI fails
- **WHEN** the AI request fails
- **THEN** the sheet shows the error and a Try again button, and the person's mood text or picked title is kept
