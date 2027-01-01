# Paperback Extension

Custom extensions for [Paperback](https://paperback.moe) 0.9.

## Available Extensions

- [IMHentai](https://imhentai.xxx) (18+): adult manga, doujinshi, and comics in several languages. Galleries with tags that sexualize children, such as "lolicon" and "shotacon", are hidden by default. You can allow them in the extension settings.
- [Kiryuu](https://v8.kiryuu.to): manga, manhwa, manhua, and some novels in Indonesian.
- [We Tried TLs](https://wetriedtls.com): translated web novels and comics in English and Vietnamese.
- [WTR-LAB](https://wtr-lab.com): AI-translated web novels in English. Guests can read the first 10 chapters of a novel. For the other chapters, sign in with a free account in the extension settings.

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
