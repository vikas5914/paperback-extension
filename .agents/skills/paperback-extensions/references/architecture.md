# Architecture — file layout, responsibilities, versioning, build

Everything here is for the **0.9 SDK** on the `0.9/stable` branch of the inkdex repos.

## Contents

- [Repo skeleton](#repo-skeleton)
- [Per-extension directory](#per-extension-directory)
- [pbconfig.ts](#pbconfigts)
- [Versioning rules](#versioning-rules)
- [Toolchain and configs](#toolchain--configs)
- [Tests](#tests)
- [License headers](#license-headers)

## Repo skeleton

Standalone extension repositories inherit this layout from `template-extensions`. Theme repositories can specialize it; use their dedicated reference instead of assuming this exact per-source shape.

```
.github/
  pull_request_template.md          # DO NOT edit this in a PR
  workflows/
    bundle-deploy.yaml              # npm run bundle → GitHub Pages under /<branch>/
    conformance.yaml                # tsc + oxlint + oxfmt on PRs
    test.yaml                       # paperback-cli test (also hourly cron)
    registry-management.yaml        # dispatches to central inkdex/extensions registry
.husky/pre-push                     # runs `npm run conformance`
.oxlintrc.json                      # oxlint config (type-aware)
.oxfmtrc.json                       # oxfmt config (sortImports: true)
package.json  tsconfig.json  LICENSE (GPL-3.0-or-later)  README.md
src/
  <SourceName>/                     # one dir per extension; dir name = the source id
  tests/
    <SourceName>.ts                 # thin per-source test entry
    suite.ts                        # shared harness (registerDefaultTests)
```

Issues/discussions are disabled on the production extension repositories, so support is centralized in `inkdex/extensions`. Publishing is automatic: a push to `0.9/stable` bundles to GitHub Pages and dispatches the central registry. **Never manually edit `inkdex/extensions` metadata from a source PR.** New sources do need a root-README "Available Extensions" entry in their own repository.

## Per-extension directory

Entry point is always `main.ts` (never `<SourceName>.ts`), plus mandatory `pbconfig.ts` and `static/icon.png`. Split by concern:

| File                  | Holds                                                         | Rule                                                                                                          |
| --------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `main.ts`             | extension class, singleton export, request orchestration      | keep it focused; small local constants/helpers are acceptable when the comparable merged source does the same |
| `pbconfig.ts`         | metadata, default-exported `satisfies ExtensionInfo`          | name = site branding exactly                                                                                  |
| `static/icon.png`     | source icon                                                   | square PNG, from the site                                                                                     |
| `models.ts`           | shared constants, types, search-metadata types, option arrays | centralize DOMAIN/API_URL here when multiple files use them; ALL_CAPS option constants                        |
| `network.ts`          | `PaperbackInterceptor` subclass(es), rate limiter             | unique interceptor class name per source                                                                      |
| `parsers.ts`          | Cheerio parsing — standalone functions OR a parser class      | both accepted; match the neighbor. If a class, internal methods `private`                                     |
| `forms.ts`            | `Form` / `AdvancedSearchForm` subclasses                      | no `FormState` class pattern                                                                                  |
| `utils.ts` / `utils/` | standalone functions/classes with methods                     | NOT a dumping ground; ordinary fetches don't earn one; substantial isolated crypto (`utils/crypto.ts`) may    |

`models` = data structures; `utils` = functions/classes with methods. Keep that line.

### Two structural styles

- **Flat** (most sources): the files above at the extension root.
- **Capability-sharded** (large sources like MangaDex, MangaTaro): `main.ts` composes mixins from `implementations/<capability>/` (e.g. `chapter-providing/`, `discover-section/`, `search-results/`, `settings-form/`, `manga/`, `managed-collection/`, `shared/`), with the interceptor in `services/network.ts`. Subdir names are kebab-case and roughly track capabilities, but aren't a mechanical 1:1 copy of the pbconfig intent names — follow the neighboring sharded source.

## pbconfig.ts

```ts
import { ContentRating, SourceIntents, type ExtensionInfo } from "@paperback/types";

export default {
  name: "Content Template", // = site branding, exactly
  description: "…",
  version: "1.0.0-alpha.4", // semver 2.0.0; prereleases allowed
  icon: "icon.png", // filename in static/
  language: "en", // lowercase ISO
  contentRating: ContentRating.EVERYONE, // use MATURE even for a small mature subset; per-title rating is separate
  capabilities: [
    // declares which interfaces the class implements
    SourceIntents.SETTINGS_FORM_PROVIDING,
    SourceIntents.DISCOVER_SECTION_PROVIDING,
    SourceIntents.SEARCH_RESULT_PROVIDING,
    SourceIntents.CHAPTER_PROVIDING,
  ],
  badges: [],
  developers: [{ name: "…", website: "…", github: "…" }], // real support contact
} satisfies ExtensionInfo;
```

There is no `id`/`author`/`websiteBaseURL` here (unlike 0.8) — the dir name is the id; the base URL lives in code.

## Versioning rules

- Semantic Versioning 2.0.0. **Any modified existing source must have its `version` bumped** (PR-template requirement). New standalone source → `alpha.1`. **Reviving** a previously-existing source → bump from its old version, not a reset.
- Commit type = highest semver impact: `feat`/`refactor` (minor/…) > `fix` (patch) > `chore` (none). Wrong version names get flagged.

## Toolchain & configs

- Build/dev: `paperback-cli` (from `@paperback/toolchain`): `bundle`, `serve`, `serve --watch` (dev), `logcat`, `test`.
- Lint/format: **oxc** — `oxlint` (enforces `consistent-type-imports` → use `import type`) + `oxfmt` (`sortImports: true`). Not ESLint/Prettier.
- `tsconfig.json`: ESNext, `module: preserve`, `moduleResolution: bundler`, `resolveJsonModule`, `noEmit`, `strict`, `noImplicitOverride`, `verbatimModuleSyntax`, `isolatedModules`. `noUncheckedIndexedAccess` is **repo-specific**. Check the target repository's live `tsconfig.json` rather than assuming.
- `package.json` scripts: `conformance` = `tsc && lint:check && format:check` (also the pre-push hook). HTML sources import Cheerio as `import * as cheerio from "cheerio"`.

## Tests

- Generate with `npx paperback-cli test --generate <Name>` — a thin wrapper around `registerDefaultTests(suite, <Name>, sourceInfo)`. Don't invent custom manga fixtures unless default inference genuinely can't work.
- Default tests are capability-driven: `initialise` → `getSortingOptions` → `getSearchResults` → `getMangaDetails` (first result's id) → `getChapters` → `getChapterDetails` (first chapter). They **require** non-empty search results and chapters. They do **not** exercise Discover sections or settings forms — verify those manually in the app. Test files import from `.js` paths (ESM) even though sources are `.ts`.
- `npm test` must pass. A genuine "test suite not implemented" is an acceptable pass; explain any failure under the PR summary block rather than editing the template.

## License headers

Every **extension implementation file** (generated `src/tests/*` are exempt — the test generator omits them):

```ts
/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © <year> Inkdex */
```
