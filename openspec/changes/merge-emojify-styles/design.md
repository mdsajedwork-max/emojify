## Context

After `remove-anime-theme`, `<html>` always has `data-theme="emojify"`. Each affected file has base rules (the old Anime look) and `:global([data-theme='emojify'])` rules that override some of their properties. Because the attribute is always present, the override always wins, so the base values it replaces are dead. Base properties it does not override are still live. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One rule per element and state in each file, with the values that render today.
- One token sheet.

**Non-Goals:**
- Changing any visible style, spacing or color.
- Splitting components or renaming `--sk-*` tokens.

## Decisions

- **Merge per rule, not per file rewrite.** For each override: copy its properties into the matching base rule (override wins on conflicts), keep base properties it does not touch, then delete the override. Base rules for elements that Emojify hides or never renders are deleted. Alternative: rewrite each file's CSS from the rendered result. Rejected: harder to review and easier to drop a live property.
- **One file per task, largest first** (title page, ListSheet, Modal, my-list, ai, `+page`, AccountSheet, Episodes, ListGrid). Each task is reviewable on its own and can stop at any point, since leftover overrides still work while the attribute exists.
- **Tokens last.** Merge `sk-tokens.css` and `emojify.css` into `tokens.css` only after no component rule depends on the `:root` Anime values. Then drop `data-theme` from `app.html` and its boot colors' selectors.
- **Check each file in light and dark** before moving on. The user does visual checks; the implementer runs `npm run check` and greps the file for leftover `data-theme`.

## Risks / Trade-offs

- [A base property that the override did not reset now leaks (for example a border Emojify relied on being overridden elsewhere)] → Merge rule by rule and compare the screen in light and dark after each file.
- [Specificity changes: `:global([data-theme='emojify']) .x` beats `.x`, so a merged rule can lose to another rule it used to beat] → When a merged rule has a competing selector in the same file, check which one rendered before and keep that value.
- [Long-running change] → Each file task is independent; partial progress is safe because remaining overrides still match.

## Migration Plan

Apply file by file. Rollback is per file: revert that file.
