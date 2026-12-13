## Purpose

Let people mention specific titles with `@` in their AI picks request, so they get picks similar to those titles that fit the rest of what they typed and their own taste.

## ADDED Requirements

### Requirement: Mention a title with @
The AI picks request box SHALL open a title dropdown when the person types `@`. The dropdown SHALL filter by the text typed after `@` and show each match's poster, name, year and kind. Titles in the person's own list that match SHALL come before other results. No separate button SHALL be needed.

#### Scenario: Dropdown opens and filters
- **WHEN** the person types `@your na` in the request box
- **THEN** a dropdown lists matching titles with poster, name, year and kind, updating as they keep typing

#### Scenario: Own list first
- **WHEN** a title in the person's list matches the typed text
- **THEN** it appears above matching titles not in their list

#### Scenario: Dismiss
- **WHEN** the person presses Escape, types a space with no match, or deletes the `@`
- **THEN** the dropdown closes and the text stays as typed

### Requirement: Mentions show as blue inline tokens
Choosing a title SHALL replace the `@query` text with the title's name shown as a blue mention, and the cursor SHALL continue after it so the person can keep typing. Deleting into a mention SHALL remove the whole mention. A request SHALL hold at most 3 mentions, and the mention text SHALL count toward the request's length limit.

#### Scenario: Pick a title
- **WHEN** the person picks "Your Name (2016)" from the dropdown
- **THEN** the text shows "Your Name" in blue and the cursor sits after it

#### Scenario: Delete a mention
- **WHEN** the person presses Backspace right after a mention
- **THEN** the whole mention is removed, not one letter

#### Scenario: Mention limit
- **WHEN** the request already has 3 mentions and the person types `@`
- **THEN** no dropdown opens and they see that 3 is the most

### Requirement: Picks similar to mentioned titles
When a request has mentions, the picks SHALL be chosen by the AI using the exact mentioned titles (name, year, kind), the rest of the request text, and the person's list and reviews. Picks SHALL be titles similar to the mentioned ones, SHALL NOT include the mentioned titles themselves, and SHALL NOT include titles already in the person's list. A request without mentions SHALL behave as it does today.

#### Scenario: Similar with a mood
- **WHEN** the person asks "like @Your Name but sadder"
- **THEN** the picks are titles similar to Your Name (2016) leaning sad, fitting their taste, and do not include Your Name

#### Scenario: Same name, different titles
- **WHEN** two requests have the same text but mention different titles with the same name
- **THEN** each gets its own answer, not the other's kept answer

#### Scenario: No mentions
- **WHEN** the request has no mentions
- **THEN** picks work exactly as the mood-only flow does
