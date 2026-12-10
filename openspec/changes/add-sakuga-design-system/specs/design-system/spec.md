## Purpose

Gives every screen of Emojify one consistent anime-style ("sakuga") look: shared design tokens, a fixed set of controls, and app components that match them.

## ADDED Requirements

### Requirement: Single token source
All colors, radii, border widths, shadows, type sizes, spacing and layer order SHALL come from one global token set. Components MUST NOT hard-code these values.

#### Scenario: Restyle from one place
- **WHEN** the primary color token is changed
- **THEN** every primary button, active tab, and primary surface in the app shows the new color without other edits

#### Scenario: Library and app components share tokens
- **WHEN** a library control and an app card are shown side by side
- **THEN** both use the same border width, radius, ink color and offset shadow

### Requirement: Surface style
Every outlined surface (cards, inputs, modals, tiles) SHALL be a solid paper fill with an ink outline and a hard offset shadow. Surfaces MUST NOT use gradients, blur, or translucent layers.

#### Scenario: Card at rest
- **WHEN** a card is displayed
- **THEN** it has the paper fill, the ink border at the token width, the token radius and the resting offset shadow

### Requirement: Interactive states
Every clickable element SHALL have distinct hover, pressed, keyboard-focus and disabled states.

#### Scenario: Keyboard focus
- **WHEN** a user tabs to any clickable element
- **THEN** a visible focus outline appears around it

#### Scenario: Pressed
- **WHEN** a user presses a clickable card or tile
- **THEN** its shadow shrinks and it shifts toward the shadow, as if pushed into the page

#### Scenario: Disabled
- **WHEN** an element is disabled
- **THEN** it uses the muted track fill and dim text, ignores clicks, and plays no effects

### Requirement: Standard controls
The app SHALL use the sakuga controls for buttons, text inputs, toggles, sliders, checkboxes, radios, tabs, progress, rating, toasts and tooltips. Value controls MUST stay in sync with the page's data in both directions and MUST submit their values in forms.

#### Scenario: Two-way value
- **WHEN** a user types into a text input
- **THEN** the page's bound value updates, and when the page changes the value, the input shows it

#### Scenario: Form submit
- **WHEN** a form containing sakuga value controls is submitted
- **THEN** each control's current value is included in the submission

### Requirement: App components
The app SHALL provide Card, Modal, Nav, PageShell, Avatar, EmojiTile, EmptyState, Skeleton and FieldError components built only from the shared tokens.

#### Scenario: Modal accessibility
- **WHEN** a modal opens
- **THEN** focus moves into it, Tab stays inside it, Escape closes it, and focus returns to the element that opened it

#### Scenario: Error shown with more than color
- **WHEN** a field has a validation error
- **THEN** an error message with an icon appears under the field, not only a color change

### Requirement: No idle motion
Elements at rest SHALL NOT animate. Loading placeholders MUST be static.

#### Scenario: Loading state
- **WHEN** content is loading
- **THEN** static placeholder blocks are shown with no shimmer or pulse

### Requirement: Responsive layout
Every page SHALL work from 390 px wide upward without horizontal scrolling.

#### Scenario: Narrow phone
- **WHEN** any page is shown at 390 px wide
- **THEN** no horizontal scrollbar appears and all controls are reachable

### Requirement: No layout jump on load
Sakuga controls SHALL occupy their final size before their scripts finish loading.

#### Scenario: Slow script
- **WHEN** a page is server-rendered and the control scripts load late
- **THEN** surrounding content does not shift when the controls appear
