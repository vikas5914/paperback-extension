# Discovery playbook — reverse-engineer a content site

Load this when building a **new source from a URL**. Prove every endpoint, selector, and field with live evidence before writing extension code.

## Tooling

**Primary:** [agent-browser](https://github.com/vercel-labs/agent-browser) (Vercel Labs).

```bash
# Install if missing
npm install -g agent-browser
agent-browser install

# Session start
agent-browser open <DOMAIN>
agent-browser wait --load networkidle
agent-browser network har start
agent-browser snapshot -i -c
```

| Need             | Command                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------- |
| Structure / refs | `snapshot`, `snapshot -i -c`, `snapshot -s "<sel>"`                                     |
| Interact         | `click @eN`, `fill @eN "…"`, `press Enter`                                              |
| Text / HTML      | `get text <sel>`, `get html <sel>`, `get count <sel>`, `get attr <sel> <attr>`          |
| JS state         | `eval '<expression>'`                                                                   |
| Network          | `network requests --type xhr,fetch`, `network request <id>`, `network har stop out.har` |
| Cookies / auth   | `cookies`, `state save <path>`, `state load <path>`                                     |
| CF / UI debug    | `open … --headed`, then re-check cookies                                                |

**Secondary:** plain HTTP (`curl`/fetch) to re-play APIs once method, headers, cookies, and body are known. Cheerio (or `get count` / `eval`) to prove selectors.

If `agent-browser` is unavailable, use any equivalent browser automation. **Never** silently degrade to homepage-HTML-only guessing.

## Mandatory tour

Do not stop at the homepage. Visit every surface that exists:

| Stop                  | Capture                                                            |
| --------------------- | ------------------------------------------------------------------ |
| **Home / browse**     | Section candidates (popular, latest, genres); listing URL or XHR   |
| **Search**            | Query param/API; empty vs results; filters/sort if present         |
| **Title / series**    | mangaId shape; cover; title; status; authors; tags; description    |
| **Chapter list**      | Pagination or infinite scroll; chapter id/url; locked/paid markers |
| **Reader / pages**    | Image URL list or decrypt pipeline; multi-page vs long-strip       |
| **Next chapter/page** | Continuity; CDN host patterns                                      |

At each stop, after network idle (or the key XHR finishes):

1. Final URL (after redirects)
2. Snapshot and/or scoped HTML of the main content region
3. `network requests --type xhr,fetch` (include document if SSR-relevant)
4. Full body of interesting JSON responses (`network request <id>`)
5. For SPAs: `eval` for `__NEXT_DATA__`, buildId, embedded state, GraphQL operation names

## Parallel passive probes

Run alongside the browser tour:

- Plain GET homepage + one series URL — compare SSR HTML vs client-only shell
- Fingerprints: Madara / WordPress manga themes / Next.js / Nuxt / Vite
- From HAR (not blind guesses): `/api/`, `graphql`, manga/chapter paths, CDN hosts
- Bot walls: Cloudflare, Turnstile, challenge titles; required `Referer` / `Origin` / custom headers

### Madara / theme divert

If markers indicate Madara (or another shared inkdex theme), **stop standalone discovery** and follow `references/madara.md` (or that theme’s repo). Do not invent a general-extensions source for a theme site.

**Madara markers** (any strong one, or ≥2 weak ones, triggers the divert):

- Strong: asset paths containing `/wp-content/themes/madara/`; `admin-ajax.php` POSTs with `action=madara_load_more` (or other `madara_*` actions); `/wp-content/plugins/wp-manga/` assets.
- Weak: `wp-manga-*` CSS classes (`.wp-manga-chapter`, `.wp-manga-section`); `body` class containing `wp-manga`; WordPress generator meta plus `/manga/<slug>/` + `/manga/<slug>/chapter-<n>/` URL shapes; `manga-item` / `page-content-listing` listing markup.

WordPress alone is **not** Madara — a WP site with none of the above stays on the general path.

## Evidence rules

| Claim          | Proof required                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| Selector works | `get count` or Cheerio count ≥ expected **and** a sample field matches visible text/image                |
| Endpoint works | Seen in HAR **or** successfully re-played with same method/headers/body and parseable response           |
| Pagination     | Observed next page/offset/cursor **and** how `hasMore` is derived from the **unfiltered** server payload |
| Image pipeline | Absolute URL construction demonstrated, or decrypt/token steps executed at least once                    |

- Prefer stable selectors (`data-*`, semantic classes, `a[href^="/manga/"]`) over deep `nth-child` chains.
- Prefer **JSON APIs** over HTML when both exist and the API covers search, details, chapters, and pages.
- Record **negative evidence** (e.g. “no public pages API; images only after reader JS + token X”).

## Cloudflare and anti-bot

1. Detect challenge (CF cookies, challenge title/body, interstitial HTML).
2. Use `--headed` and wait for clearance when the environment allows.
3. `state save` / cookie export; replay requests with those cookies.
4. In the extension: challenge **detection** lives in the response interceptor (`CloudflareError`); cookie persistence follows neighbor patterns (`CookieStorageInterceptor` + `cloudflareBypassCompleted` when used).
5. If a surface stays blocked after reasonable retries, mark it discovery-blocked and keep mapping other surfaces.

## Discover stop condition

Discovery is complete only when evidence answers all of:

1. How to list or search titles
2. How to resolve **mangaId**
3. How to list **chapters**
4. How to obtain **page images** (or exact crypto/webview steps)
5. Required headers, cookies, and rate-limit posture

If any of those is missing, escalate (deeper HAR, more `eval`, mirrors, mobile UA, alternate reader entry) before classifying. Do not implement on partial guesses.

## Escalation ladder (before giving up)

1. Full mandatory tour + HAR on every stop
2. Cookie/CF persistence + headed clearance
3. Alternate strategies for images (reader HTML vs API vs embedded JSON vs `__NEXT_DATA__`)
4. Mirror domains / mobile User-Agent if the site serves different markup
5. Compare with a similar inkdex source if the site is a known theme variant

If looping with **no new evidence**, stop and produce a Blocked report (see `SKILL.md`). “Didn’t inspect network” is never a valid reason to block early.
