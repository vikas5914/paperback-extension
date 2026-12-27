---
name: paperback-extensions
description: Use when creating, modifying, reviewing, or debugging Paperback 0.9 content extensions in this repository (standalone and Madara or other theme sources), or when the user pastes a manga/comic/novel site URL and wants a new source reverse-engineered end-to-end (CSS selectors, HAR/network APIs, agent-browser, GraphQL, Next.js data routes, Cloudflare). Covers TypeScript @paperback/types sources, pbconfig, discover, search, interceptors, tests, and pre-PR review.
---

# Paperback extensions (inkdex, 0.9 SDK)

Build, fix, and review Paperback 0.9 "source" extensions the way inkdex maintainers actually require. This skill encodes conventions that live in PR review comments, not just docs — the org itself admits "our standardization docs lag behind enforced conventions."

**Target:** Paperback 0.9 / `@paperback/types` v1.0.0-alpha (`ExtensionImpl` API). NOT the old 0.8 `Source`/`APIWrapper` style. Branch convention is `<major>.<minor>/stable`, e.g. `0.9/stable`.

## This repository

This copy of the skill lives in a personal extension repository, not in an inkdex one. These points replace the matching inkdex instructions in this file and in `references/`:

- **Target repo:** always this one. Do not look for a `general-extensions` checkout. Use `inkdex/general-extensions` and `inkdex/madara-extensions` only as read-only references.
- **Theme sites:** build them here too. Use the engine in `src/<engine>/` if one exists. If not, write a self-contained source, or bring in a shared engine when a second site needs it. `references/madara.md` describes the inkdex Madara base, which is not in this repository.
- **Versioning:** each source has a literal `version` in `pbconfig.ts`. `BASE_VERSION` and `customVersion` do not apply unless an engine here adds them.
- **License headers:** `AGPL-3.0-or-later` with your copyright line on new files, in the `//` style of `src/ContentTemplate/`. Keep the original header on copied code.
- **Browser:** use the browser tool that the user's instructions name. Use `agent-browser` only when they name none.
- **Commits and PRs:** the inkdex registry, maintainer approval, and `Assisted-by` rules do not apply. Follow `AGENTS.md`.

## Which path?

| User intent                                     | Path                                                                                                                                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **URL / “add source for this site”**            | **New source from URL** (phases 0–6 below) — default when a content-site URL is present and no existing source is named                                                       |
| Fix, refactor, or extend an **existing** source | Discover only as needed (domain change / broken markup → targeted re-discovery of the affected surfaces); still follow repo pick + live references + core rules + review gate |
| Site is **Madara** (or other shared theme)      | `references/madara.md` (or that theme repo) — never invent a standalone general source for a theme site                                                                       |
| Review / pre-PR only                            | `references/review-checklist.md` + conformance/tests                                                                                                                          |

---

## New source from URL (end-to-end)

**Goal:** one invocation with a site URL → PR-ready source in `general-extensions` (auto-detected) with conformance + generated tests green — **or** a proven **Blocked** report. No user approval gate between discovery and implementation.

**Do not** skip Discover/Classify/Site Map to “just write Cheerio guesses.”  
**Do not** declare Ready without Verify green when the site is reachable.  
**Do not** ship a half-working source as Ready.

### Phase 0 — Preflight

1. Normalize URL → `DOMAIN` (origin for the base constant).
2. Theme fingerprints → Madara/theme workflow if applicable; else general.
3. **Target auto-detect:** prefer cwd / parent / sibling `general-extensions` (inkdex layout). Else best available template/general checkout; still produce a full `src/<SourceName>/` tree.
4. Derive PascalCase `SourceName` from site branding (refine after homepage loads) — not a random domain slug.
5. In git: branch `feat/<SourceName>` (or repo equivalent).

### Phase 1 — Discover

Load **`references/discovery.md`** and follow it completely.

- Primary tool: **agent-browser** (install if missing); fall back only to equivalent browser automation — never homepage-only guessing.
- Mandatory tour: home, search, title, chapters, reader (+ next page/chapter).
- Prove selectors and endpoints with counts, samples, and HAR/replay.
- Stop only when browse/search, mangaId, chapters, pages, and required headers/cookies are evidenced.

### Phase 2 — Classify

Load **`references/archetypes.md`**.

- Pick primary archetype: HTML | REST | GraphQL | Next data | Hybrid.
- Choose a recently merged **neighbor** of the same archetype on `0.9/stable`.
- Prefer the thinnest reliable path (JSON over HTML when complete).

### Phase 3 — Site Map

Load **`references/site-map.md`**. Write the map **before** coding. Fill completeness gates. Default: **do not commit** `SITE_MAP.md` in the Ready PR.

### Phase 4 — Implement

Load **`references/architecture.md`** + **`references/api-reference.md`**. Fetch live neighbor + `ContentTemplate` (API demo only) via `gh` on `0.9/stable`.

Order:

1. Scaffold flat layout unless neighbor is sharded and the source is large: `pbconfig.ts`, `main.ts`, `models.ts`, `network.ts`, `parsers.ts`, optional `forms.ts` / `utils.ts`.
2. Constants and types from the map → `models.ts`.
3. Interceptors → `network.ts` (unique class name; CF; cookies/rate limit if map requires).
4. Parsers pure; validate against discovery samples in-session.
5. Wire `ExtensionImpl` in `main.ts` — thin orchestration.
6. Forms only if the map needs filters/settings.
7. Square `static/icon.png` from site branding.
8. Root README “Available Extensions” entry.
9. New source version: `alpha.1` (see versioning rules).
10. SPDX headers on implementation files.

**Map discipline:** every public method’s data path must match the Site Map. New endpoint/selector → re-verify live, update map, then code.

Apply **Core review rules** below while writing.

### Phase 5 — Verify

```bash
npm run conformance
npx paperback-cli test --generate <SourceName>
npm test
```

- Conformance must pass.
- Generated tests (init → search → manga → chapters) must pass at least once when the site is reachable after CF workarounds. If the environment cannot reach the site → **not Ready** by default.
- Sanity-check Discover parsers with a one-off request if untested.
- Run **`references/review-checklist.md`** top to bottom.

### Phase 6 — Exit

#### Ready (all true)

Conformance green; generated tests green; README + icon + pbconfig + developers filled; review checklist done; SITE_MAP not in the commit (unless user asked to keep it).

Report: source path, archetype + neighbor, capabilities, how to run (`paperback-cli serve`), residual risks (CF, mirrors, buildId).

#### Blocked (only after exhaustive Discover)

Include: what worked; what failed; techniques tried (HAR, headed CF, mirrors, mobile UA, eval, cookie replay, image alternate paths); evidence; what human input would unblock. No Ready claim. Either commit nothing, or leave the branch as clearly marked unfinished WIP — never a half-working source that looks done.

**Exhaustion bar** before Blocked: mandatory tour (or proven unreachable stops); XHR/fetch/HAR inspected; CF/cookie attempts when relevant; ≥1 alternate image strategy; theme-variant check if applicable. Soft-stop if looping with no new evidence — never block because network was not inspected.

---

## Always (every path)

1. **Pick the right repo before coding.** Custom sites → `general-extensions`. Shared theme → that theme’s repo + generic base. Madara → `references/madara.md`.
2. **Fetch live references; don't guess.** Standalone: `inkdex/template-extensions/src/ContentTemplate/` + one recently merged comparable source in `inkdex/general-extensions` on `0.9/stable` (`gh`).
3. **Authority hierarchy:** installed `@paperback/types` → central `CONTRIBUTING.md` + PR template → recently **merged** neighbor for style.
   - `ContentTemplate` is an **API demonstration, not a style model** (inline parsing, explanatory comments, deprecated form props, `"EN"` langCodes — avoid those patterns).

## Reference files (load on demand)

| File                             | When                                                     |
| -------------------------------- | -------------------------------------------------------- |
| `references/discovery.md`        | New source from URL — browser/HAR/evidence               |
| `references/site-map.md`         | After classify — map template + gates                    |
| `references/archetypes.md`       | Classify archetype + neighbor                            |
| `references/architecture.md`     | File layout, versioning, build/CI, tests                 |
| `references/api-reference.md`    | 0.9 methods, Application, interceptors, forms, 0.8 traps |
| `references/review-checklist.md` | Before declaring work done / Ready                       |
| `references/madara.md`           | Madara theme sources only                                |

## Core review rules

Apply as the default. Use authority tags in `references/review-checklist.md` for policy vs preference.

**Structure**

- Keep `main.ts` on the extension class, singleton export, and request orchestration. Substantial parsing → `parsers.ts`; interceptors → `network.ts`; shared types/data → `models.ts`; reusable standalone logic → `utils.ts`. Small local constants/helpers OK when a merged neighbor keeps them; do not create files only to fill a template.
- Prefer a thin `getDiscoverSectionItems` section-ID switch that delegates; keep substantial parsing in `parsers.ts`.

**Cleanliness**

- Strip ALL explanatory/boilerplate comments and commented-out/dead code — the #1 AI tell reviewers flag. Keep only genuinely non-obvious platform-specific notes and real `// TODO`s.
- No single-use constants or wrapper-of-wrapper functions — inline them. Use native array methods. Use `cheerio`, not hand-rolled HTML parsing. If several files need `DOMAIN`/`API_URL`, define once in `models.ts`. Delete uncalled code.

**Correctness**

- Throw failures the user must see — never `console.log`/`console.error` to swallow them; preserve cause (`new Error(msg, { cause })`). Keep parsing try/catch tight. (Request-level retry/fallback and non-fatal logs are fine — don't hide fatal errors.)
- Cloudflare _challenge detection_ once, in the response interceptor (`CloudflareError`) — not per-call. Unique interceptor class names. Register in `initialise()`; requests in registration order, responses reverse — place the rate limiter deliberately.
- Pagination `hasMore` from the **unfiltered** server response; for local filters, filter first then slice/page. No request-specific state on the instance (races). `Promise.all` independent fetches.
- Per-title `mangaInfo.contentRating` from that title's data at the app-return boundary. Source-level `pbconfig.contentRating`: MATURE even for a small mature subset; ADULT when explicit adult content is normal. Prefer `en`-style `langCode`, not flag emoji. Normalize chapter IDs (stray leading slash wipes progress). Never surface paid/locked chapters in update cards.

**APIs & types** — current only: `ExtensionImpl`, non-deprecated `SourceIntents`, `URL` for dynamic paths and encoded query params, Paperback types directly. Plain interpolation OK for already-delimited literal endpoints. No `FormState` class pattern.

**Metadata & naming** — `pbconfig.name` = site branding exactly; PascalCase dirs/classes; ALL_CAPS option constants; kebab-case intent dir names; real `developers` block (only in-app support contact).

## Before opening a PR (self-review gate)

Run `references/review-checklist.md` top to bottom, then:

- `npm run conformance` and `npm test` must pass. Generate tests via `npx paperback-cli test --generate <Name>` — don't hand-write fixtures. Default tests cover initialise→search→manga→chapters only; **manually verify Discover sections and settings forms in-app.**
- Version: **every modified existing standalone source needs a version bump** in `pbconfig.ts`. Brand-new standalone → `alpha.1`; revived source → bump old version, not reset. Madara versioning → `references/madara.md`.
- New source (or removal / branding / domain change) → root README “Available Extensions” list.
- Conventional Commits, scope = source name, type = highest semver impact (`feat`/`refactor` > `fix` > `chore`). If AI-assisted, trailer `Assisted-by: AGENT:MODEL` at end of commit message.
- SPDX on every extension implementation file (`/* SPDX-License-Identifier: GPL-3.0-or-later */` + copyright); generated tests exempt. Square PNG `static/icon.png` from the site. Don't edit the PR template. Green PR still needs ≥1 maintainer approval.
