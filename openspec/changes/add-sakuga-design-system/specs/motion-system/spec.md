## Purpose

Defines how Emojify animates: drawn anime-style effects and spring motion for app moments, matching the sakuga controls, with full respect for reduced-motion preferences.

## ADDED Requirements

### Requirement: Shared effect layer
All drawn effects SHALL render on one overlay above the page that never blocks clicks or other input.

#### Scenario: Effect over a modal
- **WHEN** an effect plays while a modal is open
- **THEN** the effect draws above the modal and clicks still reach the modal

### Requirement: Moment-to-effect map
App moments SHALL trigger these effects:

| Moment | Effect |
|---|---|
| Press on a clickable card or tile | squash |
| Select an emoji | pick (ticks, then a glint) |
| Copy an emoji | copy (small burst, "ポン" word, glint) |
| Save or favourite | save (ticks, smoke, glint) |
| First sign-in, finished upload, publish | win (anticipation squash, big burst, shards, smoke, "ドン" word, smoke rings) |
| Modal open | land (spring in, speed lines, smoke) |
| Modal close, dismiss, sign out | poof (shrink to nothing, smoke) |
| Delete item | remove (shards, smoke, item shrinks then its space collapses) |
| Validation or action error | nope (sideways shake, wobble marks) |
| Route change | swoosh (content slides in, speed lines) |

Moments not listed SHALL have no effect.

#### Scenario: Copy an emoji
- **WHEN** a user copies an emoji
- **THEN** a small burst and the "ポン" word appear at the tile, followed by a glint

#### Scenario: Returning sign-in is plain
- **WHEN** a returning user signs in
- **THEN** no win effect plays

#### Scenario: Error has no celebration
- **WHEN** a form submit fails validation
- **THEN** the first invalid field shakes sideways with wobble marks, and no word or accent burst plays

### Requirement: Motion rules
Effects SHALL follow these rules:
- At most one sound-effect word per moment, shown on the hit.
- Large effects fire on release or landing, never on press.
- Things leave by shrinking or thinning, never by fading out.
- Squash keeps volume (shorter means wider).
- Element motion uses springs, with overshoot where the effect calls for it.

#### Scenario: One word only
- **WHEN** any single moment plays
- **THEN** at most one sound-effect word is drawn

#### Scenario: Big effect on release
- **WHEN** a user presses and holds a primary action
- **THEN** only the press squash plays until release, and the burst plays on release

#### Scenario: Modal leaves by shrinking
- **WHEN** a modal closes
- **THEN** it shrinks to nothing rather than fading out

### Requirement: Reduced motion
When the operating system requests reduced motion, the app SHALL draw no effects and play no spring motion, and MUST still apply every state change immediately.

#### Scenario: Delete with reduced motion
- **WHEN** reduced motion is on and a user deletes an item
- **THEN** the item disappears at once with no effect, and the confirmation toast still appears

#### Scenario: Modal with reduced motion
- **WHEN** reduced motion is on and a modal opens
- **THEN** it appears in its final position immediately and receives focus

#### Scenario: Preference changes live
- **WHEN** the user turns on reduced motion while the app is open
- **THEN** the next moment plays no effect, without a reload

### Requirement: Effects never break the app
If the effect layer is unavailable, moments SHALL still complete their state change without errors.

#### Scenario: Effect layer missing
- **WHEN** the effect layer failed to load and a user copies an emoji
- **THEN** the emoji is copied, the toast appears, and no error is thrown
