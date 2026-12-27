# API reference — Paperback 0.9 (`@paperback/types`)

The extension is a class `implements ExtensionImpl<typeof Config>` that exports a constructed singleton. The declared `capabilities` (SourceIntents) in `pbconfig.ts` determine which interfaces/methods the class must implement. Verify exact signatures against the installed `@paperback/types` version (this reflects `1.0.0-alpha.92`) — it's alpha and shifts.

## Contents

- [0.8 to 0.9 name changes](#08--09-name-changes-common-traps)
- [Capabilities and methods](#capabilities--interfaces--methods)
- [Class skeleton](#class-skeleton)
- [Core data shapes](#core-data-shapes)
- [Application global](#the-application-global-no-import)
- [Networking and interceptors](#networking--interceptor-pattern)
- [Parsing](#parsing-cheerio)
- [Pagination](#pagination)
- [Forms](#forms)

## 0.8 → 0.9 name changes (common traps)

| Old (0.8) — WRONG                                      | New (0.9) — use this                                                                                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getHomePageSections`                                  | `getDiscoverSections()` + `getDiscoverSectionItems(section, metadata)`                                                                                             |
| `getMangaShareUrl()`                                   | `shareUrl` field on `mangaInfo`                                                                                                                                    |
| `getCloudflareBypassRequestAsync()`                    | declare `CLOUDFLARE_BYPASS_PROVIDING`, throw `CloudflareError` from `interceptResponse`, and implement `cloudflareBypassCompleted(request, cookies, localStorage)` |
| source-level `registerInterceptor`                     | register interceptors inside `initialise()` via `<interceptor>.registerInterceptor()`                                                                              |
| `getSearchResults(query, metadata)` w/ `SearchRequest` | `getSearchResults(query: SearchQuery<Meta>, metadata?, sortingOption?)`                                                                                            |
| `requestManager.schedule`                              | `Application.scheduleRequest(...)`                                                                                                                                 |
| base `Source` / `APIWrapper`                           | `ExtensionImpl`                                                                                                                                                    |

## Capabilities → interfaces → methods

**All these methods are `async` (return `Promise<…>`).** The base `Extension` already includes `MangaProviding`, so `getMangaDetails` exists independent of `CHAPTER_PROVIDING`. The table below is the common _comic-source_ subset — the SDK also defines `MANAGED_COLLECTION_PROVIDING`, `PROGRESS_PROVIDING`, the optional `processTitlesForUpdates` chapter hook, and non-image page formats (HTML novels, EPUB/PDF/CBZ). Check the `SourceIntents` enum and interfaces in `@paperback/types` for the full surface.

| `SourceIntents` flag          | Interface                        | Methods (all `async`)                                                                                                                                                                       |
| ----------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (base)                        | MangaProviding                   | `getMangaDetails(mangaId): Promise<SourceManga>`                                                                                                                                            |
| `CHAPTER_PROVIDING`           | ChapterProviding                 | `getChapters(sourceManga, sinceDate?): Promise<Chapter[]>`, `getChapterDetails(chapter): Promise<ChapterDetails>`                                                                           |
| `SEARCH_RESULT_PROVIDING`     | SearchResultsProviding           | `getSearchResults(query, metadata?, sortingOption?): Promise<PagedResults<SearchResultItem>>`; optional `getSortingOptions?(query: SearchQuery<Meta>): Promise<SortingOption[]>`            |
| `DISCOVER_SECTION_PROVIDING`  | DiscoverSectionProviding         | `getDiscoverSections(): Promise<DiscoverSection[]>`, `getDiscoverSectionItems(section, metadata?): Promise<PagedResults<DiscoverSectionItem>>`                                              |
| `SETTINGS_FORM_PROVIDING`     | SettingsFormProviding            | `getSettingsForm(): Promise<Form>`                                                                                                                                                          |
| `CLOUDFLARE_BYPASS_PROVIDING` | CloudflareBypassRequestProviding | optional `cloudflareBypassCompleted(request, cookies, localStorage): Promise<void>`; implement it when captured state must be persisted (older `saveCloudflareBypassCookies` is deprecated) |

Universal lifecycle: `initialise(): Promise<void>`. Advanced-search hook (when a source has search filters): `getAdvancedSearchForm?(query: SearchQuery<Meta>): Promise<AdvancedSearchForm>`.

Use only **non-deprecated** `SourceIntents` — check the enum in your IDE. Use `ExtensionImpl`, not older bases. Never re-export or re-wrap Paperback types; import and use them directly.

## Class skeleton

```ts
export class ContentTemplateExtension implements ExtensionImpl<typeof ContentTemplateConfig> {
  mainRateLimiter = new BasicRateLimiter("main", {
    numberOfRequests: 15,
    bufferInterval: 10,
    ignoreImages: true,
  });
  mainInterceptor = new MainInterceptor("main");

  async initialise(): Promise<void> {
    this.mainRateLimiter.registerInterceptor();
    this.mainInterceptor.registerInterceptor();
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    /* ... */
  }
  async getChapters(sourceManga: SourceManga, sinceDate?: Date): Promise<Chapter[]> {
    /* ... */
  }
  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    /* ... */
  }
  // + search / discover / settings per declared capabilities
}
export const ContentTemplate = new ContentTemplateExtension();
```

**Interceptor ordering:** request interceptors execute in registration order; response interceptors execute in **reverse** registration order. Place the rate limiter deliberately for the behavior you want — there's no single "correct" position (the live template registers it first; some sources register it last). What matters is understanding the directional order, not a fixed rule.

## Core data shapes

```ts
// getMangaDetails
return {
  mangaId,
  mangaInfo: {
    primaryTitle,
    secondaryTitles /* string[] */,
    thumbnailUrl,
    synopsis,
    contentRating,
    status,
    author,
    artist,
    rating,
    tagGroups /* TagSection[] */,
    artworkUrls,
    shareUrl /* replaces getMangaShareUrl */,
  },
};

const chapter: Chapter = { chapterId, sourceManga, langCode: "en", chapNum: 1, title, volume };
const details: ChapterDetails = { id: chapter.chapterId, mangaId, pages /* string[] */ };
```

- Prefer standard language codes (`en`, `fr`, or the site's API code) for `langCode`; do not invent flag-emoji identifiers for new code.
- Normalize `chapterId` derived from URLs (strip stray leading slash — inconsistent ids destroy saved reading progress).
- **Per-title `mangaInfo.contentRating`** comes from that title's own data (its genres, or the site/API's per-title rating), set at the app-return boundary; fall back to a source default only when title data is unreliable. This is distinct from the source-level `pbconfig.contentRating`: use MATURE even when only a small subset is mature, and ADULT when explicit adult content is a normal part of the catalog.

Types you'll use: `SourceManga`, `Chapter`, `ChapterDetails`, `Tag`, `TagSection`, `SearchQuery<Meta>` (`.title`, `.metadata`), `SearchResultItem` (`mangaId`, `title`, `subtitle`, `imageUrl`), `PagedResults<T>` (`{ items, metadata? }`), `DiscoverSection`, `DiscoverSectionItem`, `DiscoverSectionType` (enum: `featured`, `prominentCarousel`, `simpleCarousel`, …), `SortingOption`, `ContentRating` (`EVERYONE`/`MATURE`/`ADULT`), `Cookie`, `URL`.

## The `Application` global (no import)

- `Application.scheduleRequest({ url, method, headers?, body?, cookies? })` → `[Response, ArrayBuffer]` — the HTTP primitive.
- `Application.arrayBufferToUTF8String(buffer)`, `Application.decodeHTMLEntities(str)`, `Application.getDefaultUserAgent()`.
- `Application.getState(key)` / `Application.setState(value, key)` — persistent KV.
- `Application.Selector(this, "method")` — bind a form callback.

Use the `URL` class for **dynamic** path building and encoded query params — that's what reviewers ask for when hand-joining causes malformed URLs (e.g. a missing slash → `https://site.nettitle-detail`). Plain template-literal interpolation of an already-delimited literal endpoint is fine and common in stable sources.

## Networking / interceptor pattern

```ts
export class MainInterceptor extends PaperbackInterceptor {
  override async interceptRequest(request: Request): Promise<Request> {
    request.headers = {
      ...request.headers,
      "user-agent": await Application.getDefaultUserAgent(),
      referer: `${DOMAIN}/`,
    };
    return request;
  }
  override async interceptResponse(
    _request: Request,
    response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    if (response.headers?.["cf-mitigated"] === "challenge") {
      throw new CloudflareError({
        url: DOMAIN,
        method: "GET",
        headers: { "user-agent": await Application.getDefaultUserAgent() },
      });
    }
    return data;
  }
}
```

- Cloudflare _challenge detection_ lives here — don't scatter a `throwOnCF` flag across per-call sites. (A request-level `try/catch` for a deliberate retry — e.g. FlameComics refreshing a rotated Next.js build id — is a legitimate, separate thing.)
- Rate limiting is a separate `BasicRateLimiter` interceptor. Guideline rates: ~1/s strict, ~3/s balanced, ~10/s loose — CONTRIBUTING says "adjust as needed" (some sources go higher). Pick per-site; it's not a fixed preset.
- Body must match Content-Type (send a URL-encoded string, not an object, for `x-www-form-urlencoded`).

**Cloudflare bypass provider:** declare `CLOUDFLARE_BYPASS_PROVIDING`, use a `CookieStorageInterceptor`, and persist the Cloudflare cookies the app captures via `cloudflareBypassCompleted`:

```ts
async cloudflareBypassCompleted(
  _request: Request,
  cookies: Cookie[],
  _localStorage: Record<string, string>,
): Promise<void> {
  for (const c of cookies) {
    if (c.name.startsWith("cf") || c.name.startsWith("_cf") || c.name.startsWith("__cf")) {
      this.cookieStorageInterceptor.setCookie(c);
    }
  }
}
```

## Parsing (cheerio)

```ts
const [, buffer] = await Application.scheduleRequest({ url, method: "GET" });
const $ = cheerio.load(Application.arrayBufferToUTF8String(buffer));
return parseMangaDetails($, mangaId); // parsing lives in parsers.ts
```

Keep parsing out of `main.ts`, in `parsers.ts` — as standalone functions or a parser class; both are accepted in stable, so match the neighboring source you're modeling on. Wrap the parsing in try/catch and `throw` on failure (optionally `new Error(msg, { cause })`) so the user sees it — never `console.log`/`console.error` to _hide_ a fatal error. (Logging intentionally non-fatal background work, and request-level catches for retry/fallback/cleanup, are fine.) JSON-API sites (e.g. Next.js `__NEXT_DATA__` / `/api/...`) skip cheerio; parse the JSON instead. Run independent fetches with `Promise.all`.

## Pagination

```ts
const page = metadata?.page ?? 1;
// fetch page → items
return { items, metadata: items.length > 0 ? { page: page + 1 } : undefined };
```

- `hasMore` / next-page must derive from the **unfiltered** server response length or flag. When you filter locally, filter first then slice/page from the filtered candidate set.
- No "last page" signal on some sites → stop when a request 404s or returns no items.
- Discover sections are fetched per-section; if several share one payload (e.g. a single `/home`), caching it across sections in a refresh is a reasonable optimization (defensive, not maintainer-enforced). Likewise, avoid surfacing paid/locked chapters in update cards where you can.

## Forms

`getSettingsForm(): Promise<Form>` and `getAdvancedSearchForm(query): Promise<AdvancedSearchForm>` return form classes that override `getSections()`. Rows: `Section`, `ToggleRow`, `InputRow`, `LabelRow`, `SelectRow`, `ButtonRow`, `NavigationRow`, `TriStateSelectRow`. Reactivity via `this.reloadForm()`; callbacks bound with `Application.Selector(this, "method")`. No `FormState` class pattern.

```ts
export class AdvancedSearchFormImpl extends AdvancedSearchForm {
  private mode: "include" | "exclude";

  constructor(searchQuery: SearchQuery<Meta>) {
    super();
    const metadata = searchQuery.metadata ?? { mode: "include" }; // init once with ??, no non-null assertions
    this.mode = metadata.mode;
  }
  override getSections() {
    return [
      Section("filter", [
        SelectRow("mode", {
          title: "Filter",
          value: [this.mode],
          items: MODE_OPTIONS,
          layout: "list", // `items` (+ `layout`); `options` is deprecated
          minItemCount: 1,
          maxItemCount: 1, // single-select → 1; see note below
          onValueChange: Application.Selector(this as AdvancedSearchFormImpl, "handleModeChange"),
        }),
      ]),
    ];
  }
  async handleModeChange(value: string[]): Promise<void> {
    this.mode = value[0] === "exclude" ? "exclude" : "include";
  }
  override getSearchQueryMetadata(): Meta {
    return { mode: this.mode };
  } // flows back into getSearchResults
}
```

- `SelectRow` uses `items` + `layout` (the older `options` prop is deprecated).
- `maxItemCount` expresses **selection semantics**: `1` for a single-select field (like this mutually-exclusive `include`/`exclude` mode), a larger bound (up to the item count) only for genuinely multi-select fields such as type/status/year filters. Don't blanket-set it to the number of options.
- Site taxonomies (genres): prefer fetching from an authoritative endpoint when one exists (with a cached/bundled fallback so a new server genre doesn't force a release). But if the API taxonomy is incompatible with the search endpoint (e.g. thousands of values the search rejects, as in AllManga PR #238), mirror the site's accepted curated set in `models.ts` and document why.
- Persist state that must survive via `Application.getState`/`setState`. Filters flow: form `getSearchQueryMetadata()` → `SearchQuery.metadata` → `getSearchResults`.
