# Site archetypes — classify before coding

Load after Discover. Pick **one primary archetype** from live evidence. Document hybrids explicitly (e.g. “REST list + HTML reader”).

**Decision rule:** prefer the **thinnest reliable path**. If a JSON API covers search, details, chapters, and pages, do not also scrape HTML for those.

Neighbors below are examples on `inkdex/general-extensions` `0.9/stable`. Always open a **recently merged** same-archetype source with `gh` and match its file split and style — do not treat this table as frozen forever.

## Archetype table

| Archetype           | Live signals                                                           | Typical files                                       | Neighbor examples                                         | Discovery focus                                              |
| ------------------- | ---------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------ |
| **HTML + Cheerio**  | Series/list/reader are SSR or static HTML; no complete JSON API        | `parsers.ts` heavy; `models.ts` selectors/constants | MangaDemon, RoyalRoad, MangaFox, MangaKatana, WeebCentral | CSS selectors, href → id, pagination HTML, reader `<img>`    |
| **REST JSON**       | XHR/fetch returns stable list/detail/chapter/pages JSON                | `models.ts` types; thin parsers; URL builders       | MangaDex, MangaFire, Comix                                | Base API URL, auth/headers, pagination meta, CDN hosts       |
| **GraphQL**         | `/graphql` (or similar); operation names/queries in network or bundles | `models.ts` query strings; crypto utils if needed   | AllManga                                                  | Operations, variables, auth headers, page/image edge fields  |
| **Next.js data**    | `/_next/data/<BUILD_ID>/…`, `__NEXT_DATA__`, buildId in HTML           | Build-id discovery + JSON types                     | FlameComics                                               | Discover BUILD_ID (regex + fallback), data route shapes, CDN |
| **Hybrid / crypto** | Pages need decrypt, descramble, signed tokens, webview, CDN failover   | `utils/` (crypto, descramble, webView, cache)       | AllManga crypto, Comix decrypt/descramble, MangaFire CDN  | Exact algorithm, key source, failover list                   |

## Capability defaults by archetype

|          | HTML                                   | REST                      | GraphQL                | Next data              | Hybrid            |
| -------- | -------------------------------------- | ------------------------- | ---------------------- | ---------------------- | ----------------- |
| Discover | Parse home carousels/sections          | List endpoints / curated  | queryPopular-style ops | `/_next/data` listings | Per sub-path      |
| Search   | Form GET/POST or search page           | `/search` or query params | `mangas(search:)` etc. | Data route or API      | Same              |
| Details  | Series HTML                            | `/manga/{id}` JSON        | manga query            | series data JSON       | Same              |
| Chapters | Chapter list HTML or paginated partial | chapters endpoint         | episode/chapter ops    | chapters in data JSON  | Same              |
| Pages    | Reader HTML images                     | pages endpoint            | chapterPages / edges   | chapter data JSON      | Decrypt then URLs |

## Neighbor selection

1. Classify archetype from evidence (not from the domain name).
2. List `src/` on `inkdex/general-extensions` `0.9/stable`.
3. Open 1–2 sources of the same archetype; prefer simpler neighbors for new HTML sites and richer ones only when the target needs the same complexity (filters, settings, CDN failover).
4. Match: file split (flat vs capability-sharded), interceptor style, form patterns, metadata typing.
5. **ContentTemplate** remains an API demo, not a style model.

### When to capability-shard

Only if the neighbor is sharded **and** the source is large (many settings forms, managed collections, etc.). Default for new auto-built sources: **flat** layout (`main.ts`, `models.ts`, `network.ts`, `parsers.ts`, optional `forms.ts` / `utils.ts`).

## Hard-feature checklist

After classify, tick what the Site Map requires:

- [ ] Cloudflare interceptor + cookie storage
- [ ] Rate limiter (`BasicRateLimiter` or neighbor equivalent)
- [ ] Mirror / domain setting
- [ ] Language or image-quality settings
- [ ] Adult content toggle
- [ ] Image decrypt / descramble / webview helper
- [ ] CDN prefix failover
- [ ] Paid/locked chapter filtering
- [ ] Next.js BUILD_ID refresh strategy

Implement only what evidence requires. Do not add settings forms “for completeness.”

## Theme sites

If fingerprints show **Madara** (or another shared theme with an inkdex repo), this table does not apply — use `references/madara.md` / that theme workflow instead of a general-extensions standalone source.
