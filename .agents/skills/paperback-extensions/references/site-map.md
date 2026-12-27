# Site Map — template and gates

Write this **after Discover / Classify** and **before Implement**. It is an agent working document so a long reverse-engineering run stays coherent. It is **not** a user approval gate.

## Location

1. Prefer `src/<SourceName>/SITE_MAP.md` once the directory exists
2. Else `.discovery/<SourceName>/SITE_MAP.md` in the target repo

## Commit policy

**Default: do not commit `SITE_MAP.md`** (or `.discovery/`) in inkdex PRs. Delete or leave untracked before the Ready commit unless the user explicitly asks to keep it.

## Template

Copy and fill every section. Use `n/a` only with a one-line reason.

```markdown
# Site Map: <SourceName>

## Meta

- Domains / mirrors:
- Archetype: HTML | REST | GraphQL | Next data | Hybrid
- Neighbor to mirror (inkdex source on 0.9/stable):
- Language (ISO):
- pbconfig contentRating guess: EVERYONE | MATURE | ADULT
- Cloudflare / bot: yes|no — cookie strategy:
- Target repo path:

## IDs

- mangaId: how derived (path segment, hid, numeric, slug) + normalize rules
- chapterId: how derived + normalize rules (no stray leading slash)

## Endpoints OR pages

### Discover

- Sections (id, title, type):
- Per section: method + URL/API, params, response fields → DiscoverSectionItem
- Pagination / hasMore:
- Or: none; search-only (reason)

### Search

- Method + URL/API:
- Query param / body:
- Headers / cookies:
- Result item fields → SearchResultItem:
- Filters / sort (id → query):
- Pagination / hasMore:

### Manga details

- Method + URL/API:
- Fields → SourceManga (title, image, desc, tags, status, rating):
- contentRating source field or default:

### Chapters

- Method + URL/API:
- Fields → Chapter (id, chapNum, name, time, volume, group):
- Sort order (server vs client):
- Paid/locked detection:
- Pagination:

### Pages

- Method + URL/API or reader HTML path:
- Image list construction (absolute URLs):
- Token / decrypt / descramble steps (if any):
- CDN failover:

## Selectors (HTML archetype only)

| Target      | Selector | Attr/text rule | Proof (count + sample) |
| ----------- | -------- | -------------- | ---------------------- |
| search item |          |                |                        |
| manga title |          |                |                        |
| cover       |          |                |                        |
| chapter row |          |                |                        |
| page image  |          |                |                        |

## Images / reader

- Mode: plain URL | tokenized | encrypted | scrambled | webview
- Steps:
- Risks:

## Risks

- Paid/locked chapters:
- Adult gating:
- Rate limits:
- Mirror / buildId churn:
- Other:

## Evidence log

- Pages opened:
- HAR highlights (endpoint → purpose):
- eval / **NEXT_DATA** / GraphQL findings:
- Negative evidence:
```

## Completeness gates

Do not start Implement-as-Ready until the map satisfies:

| Capability    | Required                                                            |
| ------------- | ------------------------------------------------------------------- |
| Search        | If the site has search: query source + result fields + hasMore rule |
| Manga details | Details source + title + image (desc/tags/status when available)    |
| Chapters      | List source + id + chapNum + time/sort + paid filtering rule        |
| Pages         | Image source + absolute URL construction (or full decrypt steps)    |
| Discover      | ≥1 section with stable source **or** explicit “none; search-only”   |

Missing manga **or** chapters **or** pages — or search, when the site has search — after exhaustive discovery → continue Discover or Exit **Blocked**. Do not invent endpoints.

## Map discipline during Implement

- Every public extension method’s data path must match a map entry.
- If code needs an endpoint or selector not in the map: re-verify with browser/HTTP, update the map, then code.
- Prefer real JSON field names from samples; do not over-model unused fields.
