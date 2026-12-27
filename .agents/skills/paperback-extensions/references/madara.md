# Madara theme extensions

Load this reference only when the target website uses the Madara WordPress theme or when changing `inkdex/madara-extensions`. The core skill remains the source of truth for Paperback APIs and the general review gate; this file replaces the standalone architecture and versioning assumptions where Madara differs.

## Route the work

1. Confirm the site is actually Madara from its markup, routes, and WordPress endpoints. Do not route by name alone.
2. Work in `inkdex/madara-extensions` on `0.9/stable`, not `general-extensions`.
3. Read the live `src/generic/` implementation and at least one recently merged thin source with similar behavior before editing.
4. Extend `MadaraGeneric`; do not copy the generic implementation into the source directory.

## Thin-source pattern

`src/generic/` owns the reusable `MadaraGeneric`, `MadaraParser`, `MadaraInterceptor`, forms, models, and version configuration. A normal source should contain only `main.ts`, `pbconfig.ts`, and `static/icon.png`:

```ts
const DOMAIN = "https://toonily.com";

class ToonilyExtension extends MadaraGeneric {
  constructor() {
    super({
      domain: DOMAIN,
      name: pbconfig.name,
      contentRating: pbconfig.contentRating,
      language: pbconfig.language,
      usePostIds: true,
      searchMangaSelector: "div.page-item-detail.manga",
      searchRatingSelector: "span#averagerate",
    });
  }
}

export const Toonily = new ToonilyExtension();
```

Use the current `GenericParams` declaration rather than relying on a memorized list. Common knobs include selectors, `usePostIds`, `chapterEndpoint`, protected-chapter behavior, directory paths, a custom parser, a custom interceptor, and a user agent.

## Override boundary

Use the smallest override that explains the site's difference:

- Pass a constructor parameter when the generic base already exposes the behavior.
- Subclass `MadaraParser` when the request flow is standard but markup, localized dates, embedded chapter data, or identifiers differ.
- Override one request or capability method when only its URL, parameters, or response flow differs.
- Supply a custom interceptor only for site-specific network behavior.
- Change `src/generic/` only when the behavior is truly shared and safe for every source using the base.

Do not force a heavily customized site through many fragile overrides. If the shared base no longer supplies most behavior, re-check whether the site still belongs in the Madara repository and raise the architectural choice with maintainers.

## Madara-specific edge cases

- `usePostIds` changes identifier and URL behavior. Verify search, details, chapters, and saved reading progress with the chosen mode.
- `chapterEndpoint` selects among WordPress admin AJAX, per-title AJAX, POST-to-title, and GET-to-title flows. Match the live site's request, including body and Content-Type.
- Directory-path discovery can fail on customized themes. Set `directoryPath` only when the generic detection is wrong, and verify Discover URLs.
- Some installations use different search, rating, chapter-page, or protected-chapter selectors. Prefer constructor knobs before parser overrides.
- Localized relative dates belong in a parser subclass; keep the generic date parser language-neutral.
- Custom markup may require a parser subclass for search, Discover, title details, or embedded chapter lists. Override only affected parser methods and call `super` for a safe fallback when appropriate.
- A source-specific Cloudflare page or user agent belongs in that source's parameters or interceptor. Do not weaken bypass behavior globally for one site.

## Metadata and versioning

Madara sources derive metadata from `src/generic/config.ts`:

- For a source-specific change, update that source's `customVersion(...)` offset in `pbconfig.ts`.
- For a generic-wide change, bump `BASE_VERSION`; do not also bump every source offset unless the live helper and PR convention require it.
- Preserve the current stable-versus-prerelease increment shape accepted by `customVersion`; it rejects incompatible increment options.
- New sources should follow a current neighboring `pbconfig.ts` rather than copying the standalone literal-config example from `architecture.md`.

## Validation scope

Run the core conformance and generated-test gate. Then select regression sources based on the shared behavior changed:

- Source-only constructor or override change: test that source and verify its affected capability in-app.
- Parser or network base change: test several sources covering different selectors, languages, post-ID modes, and chapter endpoint strategies.
- Generic forms, discovery, identifiers, or chapter flow change: run the broad Madara suite when practical and manually exercise the affected capability because default generated tests do not cover every form or Discover path.

Before finishing, confirm the Madara PR template's version checkbox, the root README entry for a new/renamed/removed source, and that the source remains thin rather than duplicating generic code.
