## 1. TMDB server helper

- [ ] 1.1 Add `src/lib/server/tmdb.ts` (fetch with bearer token, timeout, typed error, category to query map); verify `npm run check` passes and a quick server load returns titles
- [ ] 1.2 Confirm the token never reaches the client; verify by searching the built client bundle (`npm run build`, then grep `.svelte-kit/output/client` for the token) with no matches

## 2. Pages

- [ ] 2.1 Add `/browse/[category]` with movie/TV tabs and paging; verify all four categories list 20 titles and page 2 differs from page 1
- [ ] 2.2 Add `/search?q=`; verify "naruto" returns labelled results and a nonsense query shows "No results"
- [ ] 2.3 Add `/title/[type]/[id]`; verify a known id shows all fields and a bad id shows "Not found"
- [ ] 2.4 Link the catalog from `/app` and add a nav with the categories and search; verify navigation works when signed in and redirects when signed out

## 3. Errors and attribution

- [ ] 3.1 Show the friendly error when TMDB fails; verify with a temporarily wrong token
- [ ] 3.2 Add the TMDB attribution footer on catalog pages; verify it shows on browse, search and detail pages
