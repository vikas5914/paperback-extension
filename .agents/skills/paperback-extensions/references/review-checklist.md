# Pre-PR review checklist

Run this before declaring work done or opening a PR. Items are tagged by authority:

- **[policy]** — documented in CONTRIBUTING, the PR template, or enforced by the SDK/CI. These block merge.
- **[common]** — frequently-requested maintainer preference. Follow unless the neighboring source you're modeling clearly does otherwise.
- **[situational]** — context-dependent advice; apply judgment.

Don't treat every line as an automatic rejection — check the tag. Sources: inkdex maintainers (niclimcy, celarye, Catta1997, Guillaume-favier) across general-extensions/madara PRs + central CONTRIBUTING.

## 1. File separation of concerns

- [common] Keep `main.ts` centered on the extension class, singleton export, and request orchestration. Small local constants/helpers exist in current merged sources; extract them when they are substantial, shared, or obscure the class.
- [common] Shared constants/data structures/types live in `models.ts`; define `DOMAIN`/`API_URL` once rather than duplicating them across files.
- [common] Standalone functions/classes in `utils.ts` — not abused. An ordinary API fetch does NOT get its own util module; only highly custom, isolated logic (crypto, webview) does.
- [common] Parsing is separated into `parsers.ts` — as standalone functions OR a parser class; both exist in stable, so match the neighbor you're modeling. If a class, mark internal methods `private`.
- [common] `getDiscoverSectionItems` is a thin section-ID switch delegating to methods; no parsing inline.

## 2. Remove comments and dead code

- [common] Explanatory / boilerplate / "standard across all extensions" comments removed — the #1 AI tell. Document a standard pattern once at most, never per-file/class.
- [common] No commented-out code. Replace with a real `// TODO` or delete.
- [situational] Keep only genuinely non-obvious platform-specific notes (e.g. a payload requiring `WKWebView`) and real TODOs.

## 3. AI-assistance disclosure

- [policy] If AI-assisted, each commit ends with the trailer `Assisted-by: AGENT_NAME:MODEL_VERSION` (AGENT_NAME = the CLI/tool, MODEL_VERSION = the model). Multiple tools space-delimited: `Assisted-by: ClaudeCode:claude-opus-4.8 Codex:gpt-5.5`.

## 4. Don't touch the PR template

- [policy] PR template unchanged (no AI-regenerated version, no removed options). Explain test failures under the summary block instead.

## 5. Error handling

- [common] Errors that must reach the user are **thrown**, never hidden in `console.log`/`console.error`; thrown with a useful message and original error preserved as `cause`.
- [common] try/catch around parsing is kept tight. Request-level catches ARE allowed for deliberate retry/fallback/state cleanup; logs ARE allowed for intentionally non-fatal background work. The rule is "don't swallow a failure the user needs to see," not "never catch a request."

## 6. Interceptors / requests

- [common] Cloudflare challenge detected once in `interceptResponse` (throw `CloudflareError`); no scattered per-call `throwOnCF` path.
- [common] Interceptor/requestManager class name is unique to this extension (e.g. `MangaballInterceptor`).
- [common] A rate limiter is present. Placement is deliberate (request interceptors run in registration order, responses in reverse) — no fixed "must be last" rule. Rate is a per-site choice (~1/3/10 req/s are guidelines; "adjust as needed").
- [common] Request body matches its Content-Type.

## 7. Don't over-abstract

- [common] No single-use constants ("only used once, inline it"). No wrapper-of-wrapper functions.
- [situational] Prefer native array methods (`.map`/`.filter`/`.reduce`) where clearer — `for...of` is fine and widely used in stable.
- [common] `cheerio` used instead of hand-rolled HTML parsing (for HTML sites).
- [policy] No dead/uncalled code (functions, types, constants with no caller). Remove or wire up.

## 8. Current APIs only

- [policy] `ExtensionImpl` (not an older base). Non-deprecated `SourceIntents` only.
- [common] `URL` class for **dynamic** paths and encoded query params; plain interpolation of already-delimited literal endpoints is acceptable.
- [common] Paperback types used directly — not re-exported or re-wrapped.
- [common] No `FormState` class pattern; `SelectRow` uses `items`+`layout` (not deprecated `options`); follow how current sources build forms.
- [policy] No `new Array(n)` — use `Array.from({ length: n })` or a literal (oxlint).
- [policy] Type-only imports use `import type`; imports left in oxfmt's sorted order.

## 9. Follow existing extensions

- [common] Patterns (GraphQL queries, `EndOfPageResults`, discover sections) copied from a current comparable source such as MangaFire, Mgeko, or MangaDex rather than invented.
- [policy] Generic-theme site extends the shared generic base in its theme repository; only unique sites are bespoke in `general-extensions`. For Madara, load `madara.md`.

## 10. Naming & branding

- [policy] `pbconfig.name` matches the site's branding exactly (no extra suffixes).
- [policy] PascalCase dirs/classes, no spaces/special chars. Implementation subdir names kebab-case (`discover-section/`, `chapter-providing/`).
- [common] ALL_CAPS option constants (`SECTIONS.LATEST`).
- [situational] Avoid variable names that read as a JS global (`data`, not `json` — reads as the `JSON` global).

## 11. Versioning & commits

- [policy] **Every modified existing standalone extension gets a version bump** in `pbconfig.ts` (PR template requirement). Madara uses the separate versioning rules in `madara.md`.
- [policy] New source → `alpha.1`; revived source → bump from old version (not a reset).
- [policy] Commit type = highest semver impact (`feat`/`refactor` > `fix` > `chore`); Conventional Commits, scope = source name.

## 12. pbconfig metadata

- [common] All fields sensible; `developers` block real and useful (user's only in-app support contact — no bare non-copyable URLs).
- [situational] Localized source (e.g. French) → consider localizing the `description` too.

## 13. Icon & license headers

- [policy] Square PNG at `static/icon.png`, taken from the site.
- [common] SPDX + copyright header on every **extension implementation file** (`/* SPDX-License-Identifier: GPL-3.0-or-later */` + copyright). Generated `src/tests/*` files are exempt (the generator omits them).

## 14. contentRating & data correctness

- [common] Per-title `mangaInfo.contentRating` set once at the app-return boundary, from that title's own data; source default only as fallback. Source-level `pbconfig.contentRating` is separate: use MATURE even for a small mature subset and ADULT for an explicitly adult catalog.
- [common] Prefer standard language codes for `langCode`; do not introduce flag-emoji identifiers in new code.
- [common] Chapter IDs normalized (no stray leading slash — protects reading progress).
- [common] Optional fields guarded (`chapter.images ?? {}` before `Object.entries`). `?? default` for defaults, not `|| 0` where 0 is valid; correct default value (`?? "or"` not `?? true`).
- [common] No `(string | undefined)[]` leaking into a `string[]` field — a `$(el).attr("src")` map must filter/guard empties before assigning to `pages` (common bug under `strict`).

## 15. Pagination & concurrency

- [common] `hasMore` from unfiltered response length; local filters applied before slicing.
- [common] No request-specific mutable state on the instance/API object (race under out-of-order calls).
- [common] Independent fetches parallelized with `Promise.all`.
- [situational] Cache a shared home payload across Discover sections; avoid surfacing paid/locked chapters in update cards. (Defensive recommendations — not consistently enforced; current sources vary.)
- [common] No circular imports.

## 16. Tests, README & conformance (final gate)

- [policy] `npm run conformance` passes (tsc + oxlint + oxfmt).
- [policy] `npm test` passes; tests generated via `npx paperback-cli test --generate <Name>` (no gratuitous custom fixtures).
- [situational] Discover sections and settings forms verified **manually in-app** (default tests only cover initialise→search→manga→chapters).
- [policy] New source (or removal / branding / domain change) → update the repo's root README "Available Extensions" list; maintainers block on a missing entry.
- [policy] PR is focused, described, links a related issue if applicable; a green PR still needs ≥1 maintainer approval.
