## 1. Route pages

- [ ] 1.1 Merge the Emojify overrides in `routes/(app)/title/[type]/[id]/+page.svelte` (51) and verify the file has no `data-theme` and the title page looks the same in light and dark
- [ ] 1.2 Merge the overrides in `routes/(app)/my-list/+page.svelte` (22) and `routes/(app)/my-list/[f]/+page.svelte` (9); verify no `data-theme` in either and both pages look the same in light and dark
- [ ] 1.3 Merge the overrides in `routes/(app)/ai/+page.svelte` (23); verify no `data-theme` and the AI page (empty and with results) looks the same in light and dark
- [ ] 1.4 Merge the overrides in `routes/+page.svelte` (19); verify no `data-theme` and the sign-in page looks the same in light and dark
- [ ] 1.5 Merge the overrides in `guide/[id]` (16), `person/[id]` (12), `u/[uid]` (11) and `home` (3) pages; verify no `data-theme` in each and each page looks the same in light and dark

## 2. Components

- [ ] 2.1 Merge the overrides in `lib/app/ListSheet.svelte` (28); verify no `data-theme` and the list sheet (add, edit, review) looks the same in light and dark
- [ ] 2.2 Merge the overrides in `lib/ds/Modal.svelte` (23); verify no `data-theme` and a sheet and a dialog modal look the same in light and dark
- [ ] 2.3 Merge the overrides in `lib/app/AccountSheet.svelte` (18); verify no `data-theme` and each account sheet view looks the same in light and dark
- [ ] 2.4 Merge the overrides in `lib/app/Episodes.svelte` (17) and `lib/app/ListGrid.svelte` (15); verify no `data-theme` in either and the episodes list and my-list grid look the same in light and dark
- [ ] 2.5 Merge the overrides in the remaining components (GuidesTab, FitButton, PersonRow, EmptyState, GuideTile, NotifBell, CategoryPage, FollowButton, GuideCheck, PeopleCompare, KeyGuide, TopBar); verify `grep -r "data-theme" src/lib/app src/lib/ds/*.svelte` finds nothing

## 3. Tokens and attribute

- [ ] 3.1 Merge `lib/ds/sk-tokens.css` and `lib/ds/emojify.css` into `lib/ds/tokens.css` (Emojify values on `:root`, dark values on `[data-mode='dark']`), delete the two files and their imports; verify `npm run build` passes and light and dark look the same
- [ ] 3.2 Remove `data-theme` from `app.html` and from its boot-color selectors; verify `grep -r "data-theme" src` finds nothing and the first paint has the right light or dark background
- [ ] 3.3 Run `npm run check` and `npm run build`; verify no new errors
