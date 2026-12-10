## Why

After `remove-anime-theme`, Emojify is the only theme, but its look is still written as overrides: 327 `[data-theme='emojify']` selectors on top of the old Anime base styles in 26 component and route files, plus a `--sk-*` token sheet whose values Emojify overrides. Every style change still means reading two layers and working out which one wins. Merging the overrides into the base styles leaves one layer per file.

## What Changes

- In each file, merge the `[data-theme='emojify']` rules into the base rules they override and delete the base rules they replace.
- Rewrite `[data-theme='emojify'][data-mode='dark']` selectors as `[data-mode='dark']`.
- Merge `lib/ds/sk-tokens.css` and `lib/ds/emojify.css` into `lib/ds/tokens.css`, keeping only the values Emojify uses.
- Remove the `data-theme` attribute from `app.html` once no selector reads it.
- No visible change: every screen looks the same in light and dark.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- None. This is a CSS refactor with no behavior change (`skip_specs: true`).

## Impact

- Components: `lib/app/` AccountSheet, CategoryPage, Episodes, FitButton, FollowButton, GuideCheck, GuideTile, GuidesTab, KeyGuide, ListGrid, ListSheet, NotifBell, PeopleCompare, PersonRow, TopBar; `lib/ds/` EmptyState, Modal.
- Routes: `+page`, `(app)/ai`, `guide/[id]`, `home`, `my-list`, `my-list/[f]`, `person/[id]`, `title/[type]/[id]`, `u/[uid]`.
- Tokens: `lib/ds/tokens.css`, `lib/ds/sk-tokens.css`, `lib/ds/emojify.css`; boot colors in `app.html`.
- Depends on `remove-anime-theme` being applied first.
