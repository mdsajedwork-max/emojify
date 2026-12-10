## Purpose

Defines which destinations the app's main bottom navigation offers, in what order, and how pages that are not in it stay reachable.

## ADDED Requirements

### Requirement: Bottom navigation destinations
The bottom navigation SHALL show exactly three destinations in this order: Home, AI, My List. The AI destination SHALL sit in the center and be visually larger than the other two. The destination for the current page SHALL be marked as current.

#### Scenario: Three items
- **WHEN** a signed-in person views any app page
- **THEN** the bottom navigation shows Home, AI and My List, with AI in the center and larger

#### Scenario: Current page marked
- **WHEN** the person is on the AI tab
- **THEN** the AI destination is marked as current

### Requirement: Category pages stay reachable
The Movies, TV and Anime pages SHALL NOT appear in the bottom navigation, and SHALL remain reachable from Home's Movies, TV Shows and Anime rows ("See all") and by their existing URLs.

#### Scenario: See all opens a category page
- **WHEN** the person taps "See all" on Home's Anime row
- **THEN** the Anime page opens

#### Scenario: Old links keep working
- **WHEN** the person opens a saved link to /movies
- **THEN** the Movies page loads
