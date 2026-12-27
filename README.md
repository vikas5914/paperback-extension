# Paperback Extension

Custom extensions for [Paperback](https://paperback.moe) 0.9.

## Available Extensions

- [Kiryuu](https://v8.kiryuu.to): manga, manhwa, manhua, and some novels in Indonesian.
- Content Template: the example extension from the template. It is a reference for development.

## Installation

Open [paperback.kapadiya.net](https://paperback.kapadiya.net) on your device, or add this repository URL in the extension settings of Paperback:

```
https://paperback.kapadiya.net/0.9/stable
```

## Development

Node.js 24 is required.

```bash
npm ci
npm run dev
```

`npm run dev` serves the extensions on your local network. Run `npm run conformance` and `npm test` before you push.

To add an extension, create `src/<SourceName>/` and generate its tests with `npx paperback-cli test --generate <SourceName>`. See [AGENTS.md](AGENTS.md) for the layout and the rules.

## Credits

This project started from [inkdex/template-extensions](https://github.com/inkdex/template-extensions). The files from the template keep their original copyright and license notices.
