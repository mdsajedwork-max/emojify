## Purpose

The Emojify brand mascot: the logo as a friendly 3D cartoon buddy bot that keeps the current mark's identity, shows
squash-and-stretch expressions at key moments, and stays still and cheap the rest of the time.

## ADDED Requirements

### Requirement: Mascot keeps the Emojify identity in 3D
In the Emojify theme, the logo SHALL render as a 3D buddy bot that keeps the current mark's identity: a yellow
rounded-square head, dark outline feel, pink cheeks, an open smile and a clapperboard hat. It SHALL add bot details
(ear bolts on the sides, a small antenna, glossy eye shine) and SHALL NOT resemble an existing third-party character.
It SHALL be lit like a studio (key, fill and rim light) with a soft contact shadow, and be detailed enough to look
finished at 112px and larger.

#### Scenario: Login page shows the detailed mascot
- **WHEN** a signed-out visitor opens the login page in the Emojify theme
- **THEN** the 3D mascot is shown at 112px with visible shading, highlights, cheeks, bolts and the clapperboard

#### Scenario: Top bar shows the mascot small
- **WHEN** any Emojify page with the top bar is shown
- **THEN** the top bar logo is the same mascot, sized to the bar, and still links home

#### Scenario: Anime theme unchanged
- **WHEN** the Anime theme is active
- **THEN** the Anime logo is shown exactly as before and no 3D code is downloaded

### Requirement: Cartoony expressions change the shape
The mascot SHALL have a set of buddy expressions in which the head and parts deform cartoon-style, not only the
face: at least happy (bounce with squash), wink, laugh (squash and jiggle), surprised (stretch tall, eyes wide),
curious (lean and bend to one side), proud (puff up, wider), and thinking (eyes look up, clapper taps). Every
expression SHALL start from and return to the resting pose smoothly.

#### Scenario: An expression deforms the head
- **WHEN** the surprised expression plays
- **THEN** the head visibly stretches taller and narrower, then springs back to its resting shape

#### Scenario: Clapper acts with the face
- **WHEN** the laugh or thinking expression plays
- **THEN** the clapperboard stick opens and snaps in time with the expression

### Requirement: Animates only on page load and while AI works
The mascot SHALL play exactly one expression (chosen from the friendly set) each time a new page loads in the app,
SHALL play the thinking expression on a loop for as long as any AI request is in progress, and SHALL otherwise rest
still on the default pose with no ongoing animation.

#### Scenario: New page load plays one expression
- **WHEN** the user navigates to a different page
- **THEN** the mascot plays one expression once and then rests still

#### Scenario: Thinking while AI works
- **WHEN** an AI request starts (AI picks, "Will I like it?", guide suggestions or any other AI call)
- **THEN** the mascot plays the thinking expression until the last running AI request finishes, then returns to rest

#### Scenario: Idle costs nothing
- **WHEN** no expression is playing
- **THEN** the mascot does not redraw continuously

### Requirement: Fallback to the flat logo
The current flat SVG logo SHALL be shown while the mascot is loading, and SHALL remain in place if 3D rendering is
unavailable or fails. With reduced motion, the mascot SHALL show only its still resting pose.

#### Scenario: No WebGL
- **WHEN** the browser cannot create a WebGL context or the model fails to load
- **THEN** the flat SVG logo stays visible and no error is shown to the user

#### Scenario: Reduced motion
- **WHEN** the user prefers reduced motion
- **THEN** the mascot shows its resting pose without playing expressions

### Requirement: Unused bot heads removed
The earlier unused mascot components (the flat SVG bot head and the shader bot head) SHALL be removed from the
project.

#### Scenario: Nothing references them
- **WHEN** the project is type-checked after the change
- **THEN** it passes and no source file refers to the removed components
