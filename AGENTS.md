# Paperback Extension

Personal collection of custom Paperback 0.9 extensions, by vikas5914. The project
started from `inkdex/template-extensions`, but it is not an Inkdex repository.

## Skill

Load the `paperback-extensions` skill (`.agents/skills/paperback-extensions/SKILL.md`)
before you add, change, debug, or review an extension. Its "This repository" section
lists where this project differs from the Inkdex workflow.

## Layout

- `src/<SourceName>/`: one extension. The directory name is the extension ID, so do not rename it after release.
- `src/<engine>/` (lowercase): a base class that two or more extensions share. It has no `pbconfig.ts`.
- `src/tests/<SourceName>.ts`: generated tests. `src/tests/suite.ts` is the shared harness from the template.
- `src/ContentTemplate/`: the example from the template. Use it for the API, not for style.

## Commands

- `npm run conformance`: types, lint, and format checks. The pre-push hook runs it.
- `npx paperback-cli test --generate <SourceName>`: generate the tests for an extension.
- `npm test -- <SourceName>`: run the tests for one extension against the live site.
- `npm run bundle`: build all extensions into `bundles/`.
- `npm run dev`: serve the extensions to a device and rebuild on each change.

## Rules

- Any site can go in this repository, including Madara and other theme sites.
- Bump `version` in `pbconfig.ts` for each extension that a change affects. For a change in a shared engine, that is every extension that uses it.
- Add each new extension to "Available Extensions" in `README.md`.
- The default tests do not cover Discover sections or settings forms. Check those in the app, or say that they are not checked.
- The GitHub tests ignore Cloudflare failures, so a green run does not prove that a site behind Cloudflare works (Kiryuu, for example). Run `npm test -- <SourceName>` locally before you push a change to one.
- A push to `0.9/stable` publishes the extensions. Do not push there with failing conformance checks or tests.
- Keep the copyright and license headers on code that you copy from another repository, and check that its license is compatible with AGPL-3.0-or-later.
