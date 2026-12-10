## Context

See proposal.md (Why) for the motivation, and specs/franchise-guide and specs/franchise-refresh for the required behavior. Current state that shapes the approach:

- Every Firestore collection today belongs to one user (`users/{uid}/…`, `profiles/{uid}`, `invites`, `emails`) and is written by the client under rules. There is no server-side Firestore access and no `firebase-admin`.
- Server code runs as SvelteKit endpoints on Vercel (bom1). Secrets are declared in `src/env.ts` (`defineEnvVars`) and read from `$app/env/private` (only `TMDB_READ_TOKEN` today).
- `src/lib/server/tmdb.ts` has the cached `tmdb()` client, `toTitle`, `searchAll`. It has no collection helpers.
- Gemini runs only in the browser with the user's own key (`gemini.ts` `ask(key, model, prompt, schema)`, `aikey.svelte.ts`). The key is promised never to leave the device.
- `taste.ts` is pure (type-only imports). `norm()` and `sameTitle(suggestion, title)` already do the fuzzy name + year matching used by AI picks, and can run on the server as they are.
- My List tabs are a `TABS` array with `?tab=` in `src/routes/(app)/my-list/+page.svelte`. Detail routes are recognized by `isDetail` / `kindFor` in `PageSkeleton.svelte`. `list.svelte.ts` holds the user's list state (`entryOf`, `badgeOf`) without Firestore.
- TMDB: `/search/collection?query=` and `/collection/{id}` (returns `parts`: movies with `release_date`, `poster_path`, `backdrop_path`, `genre_ids`, `original_language`). Collections contain movies only.

## Goals / Non-Goals

**Goals:**
- One shared, server-written copy of each franchise that any signed-in user can read.
- The server never trusts a client-supplied TMDB id: it matches names to TMDB itself.
- Reuse the existing TMDB client, title cards, Gemini helpers and matching.

**Non-Goals:**
- Moderation tools, an admin UI, or undoing a specific refresh. The record of who added a title is kept for later use.
- Search better than name matching (no full-text index).
- Live sync of the franchise list while the Guides tab is open: it reads once, and franchise pages listen live.

## Decisions

### 1. Data model: one document per franchise
`franchises/{id}`:
```
name, nameKey (norm(name)), words: string[] (norm(name) split, for search),
cover (backdrop URL | null), collectionIds: number[], source: 'tmdb' | 'ai',
items: [{ type, id, name, year, date, poster, backdrop, kind, from: 'tmdb' | 'ai', by?: uid }],
count, createdAt, updatedAt, checkedAt | null, claim: { uid, at } | null
```
- Id: `c<collectionId>` for TMDB-seeded franchises (this makes creation idempotent: decision 4), and `a-<slug of nameKey>` for AI-built ones (the same name finds the same doc).
- Items live inside the doc, not in a subcollection: a franchise page is one read, live via one `onSnapshot`, and 300 items × ~250 B stays far under the 1 MiB document limit. `items` is kept sorted by release date on write (undated last), so clients just render it.
- *Alternative:* a subcollection per item. Rejected: N reads per page and multi-document merge writes, for no gain at this size.

### 2. Server writes with `firebase-admin`, clients read under rules
Add `firebase-admin` (server only) and a `FIREBASE_SERVICE_ACCOUNT` secret (service account JSON) declared in `src/env.ts`. A `src/lib/server/admin.ts` initializes the admin app once and exports `adminDb` and `verifyUser(request)`. `verifyUser` reads `Authorization: Bearer <Firebase ID token>`, calls `verifyIdToken`, and returns the uid or throws 401. Firestore rules: `match /franchises/{id} { allow read: if request.auth != null; allow write: if false; }`. The Admin SDK bypasses rules.
- *Alternative:* the Firestore REST API with the user's own token. Rejected: it would need client-writable rules, which is the trust model option B rejects.

### 3. Endpoints
All under `src/routes/api/franchise/`, all `verifyUser`-gated:

| Method & path | Does |
|---|---|
| `GET /api/franchise/search?q=` | Stored franchises where `words` `array-contains` the query's first normalized word, filtered so every query word is a prefix of some name word (max 10), then TMDB `/search/collection` results whose `c<id>` isn't among them (max 10) |
| `POST /api/franchise` `{ collectionId }` | Create `c<id>` from TMDB if absent (transaction `create`, or return existing). Returns the id |
| `POST /api/franchise/[id]/claim` `{ manual }` | Transaction: refuse 409 if `claim` is younger than 3 min, or (manual && `checkedAt` < 24 h), or (!manual && `checkedAt` < 30 d). Otherwise set `claim = { uid, at: now }`. Returns `{ name, titles: [{name, year, type}] }` (existing titles, for the prompt) |
| `POST /api/franchise/[id]/refresh` `{ suggestions }` | Require `claim.uid == uid` and the claim not expired. Match, merge and save (decision 5), set `checkedAt`, clear `claim`. Returns `{ added }` |
| `POST /api/franchise/[id]/release` | Clear the caller's own claim (used when the device-side AI call fails) |
| `POST /api/franchise/build` `{ name, suggestions }` | AI build: match first. With 0 matches return 422 and create nothing. Otherwise create `a-<slug>` (or merge into it if it exists, with the same rules as refresh), with `checkedAt = now` |

Search and the Guides list go through the server or the client SDK: the Guides tab list is read client-side (`franchises` ordered by `updatedAt` desc, limit 100), and search goes through the server because it mixes TMDB results in.
- *Why claim/refresh as two calls?* The Gemini call happens on the device between them (the key never reaches the server). The claim makes "one at a time" and the cooldowns server-enforced before any AI cost is spent.

### 4. Seeding from TMDB collections
Add `collection(id)` and `searchCollections(q)` to `tmdb.ts` (cached, `DAY` TTL for collections). Seed items = `parts` with a poster, mapped through `toTitle(part, 'movie')`, plus `date` (the full release date, for sorting) and `from: 'tmdb'`. Every refresh also re-reads each `collectionIds` collection and adds any new parts, so new movies arrive even if the AI misses them.

### 5. Matching and merging (server)
For each suggestion `{ name, year?, type: 'movie' | 'tv' }` (max 80 accepted, rest ignored): search `/search/movie` or `/search/tv` (cached `tmdb()`), take the first result where `sameTitle` holds, with a poster. Run at most 6 searches at a time, the same politeness limit as `resolve()`. Merge into a map keyed `type-id`: existing items are kept untouched (TMDB items are never removed), new matches are added with `from: 'ai', by: uid`, capped at 50 new and 300 total. Sort by `date` asc, undated last. Write `items`, `count`, `updatedAt`, `checkedAt` in the same transaction that verifies and clears the claim.
- `sameTitle` and `norm` are imported from `taste.ts`. The TMDB results go through `toTitle`, so `kind` (Anime/Cartoon) stays consistent with the rest of the app.

### 6. Device side: refresh module
`src/lib/franchise.ts`:
- `refresh(id, manual)` → `claim` → build the prompt (franchise name + the titles it already has, asking for *all* movies and series in that franchise or shared universe, including spin-offs and specials, with year and type) → `ask()` with a schema of `{ titles: [{ name, year, type }] }` → `refresh` endpoint. On an AI error it calls `release` and rethrows.
- `build(name)` → `ask()` → `build` endpoint.
- Every request carries `await auth.currentUser.getIdToken()`.
- Auto-trigger: the franchise page calls `refresh(id, false)` once on open when `aiKey.key` is set and `checkedAt` is null or older than 30 days. A 409 is ignored silently. The page's `onSnapshot` shows the result.

### 7. UI
- **Guides tab:** a third `TABS` entry `{ id: 'guides', label: 'Guides' }`. A grid of folder cards (cover backdrop, name, "watched/total"), plus a search input (debounced 300 ms) that calls the search endpoint. Started franchises (watched > 0) are sorted first. Results are tapped through: stored → `goto('/guide/' + id)`, TMDB → `POST /api/franchise` then goto.
- **Franchise page:** `src/routes/(app)/guide/[id]/+page.svelte`, client-only (it reads Firestore with the client SDK and `onSnapshot`). It has a header (cover, name, progress, "Check for new titles" or the cooldown time or the no-key hint) and the items in `PosterRow grid` order. Register the route in `isDetail` / `kindFor` (grid skeleton).
- **Progress** = `items.filter(i => entryOf(i)?.status === 'watched').length`, derived from `list.svelte.ts`, so it updates live.

### 8. Server-side limits against misuse
Signed-in users only. Suggestions are capped at 80 and names at 200 characters. Every added title must exist on TMDB and match a suggested name. Each refresh adds at most 50 titles. Cooldown and lock are enforced in transactions. `by: uid` is recorded on AI-added items. This does not stop a signed-in user from adding real-but-unrelated titles. That is accepted for a small community app (see Risks).

## Risks / Trade-offs

- [A user adds real but unrelated titles to a franchise] → capped at 50 per refresh, once per 24 h, every item tagged with the adder's uid, so they can be found and removed with a one-off admin script. Moderation UI is a non-goal.
- [The AI misses or mislabels titles (e.g. returns an unrelated "Venom" cartoon)] → `sameTitle` + year tolerance limits wrong matches. TMDB-sourced movies are never removed. Wrong AI items would need the same admin cleanup.
- [Service-account secret leak] → server-only env var, never imported by client code (`$app/env/private` enforces this at build). Grant the account only Firestore access.
- [Cold-start cost of `firebase-admin` on endpoints] → only the franchise endpoints import it. Catalog pages are unaffected.
- [Firestore has no text search] → word-prefix matching on `words` covers names like "star wars" or "harry potter". Fuzzy search is a non-goal.
- [Claim held by a crashed client blocks a manual check] → the claim expires after 3 minutes (spec).

## Migration Plan

1. Create the service account, add `FIREBASE_SERVICE_ACCOUNT` to Vercel (Production + Preview) and `.env.local`, and declare it in `src/env.ts`.
2. Deploy the Firestore rules with the `franchises` block (`firebase deploy --only firestore:rules`).
3. Ship server + UI together. The empty collection shows the empty state.
4. Seed a few starters by searching them in the app (Star Wars, Harry Potter, The Lord of the Rings, Fast & Furious) and building "Marvel Cinematic Universe" and "DC Extended Universe" with AI.

Rollback: hide the Guides tab. The collection can stay, since nothing else reads it.

## Open Questions

- Starter franchise list beyond the four above: content choice, can be done any time after launch.
