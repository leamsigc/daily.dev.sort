# Daily.dev Squad Sorter

A browser extension that enhances your Daily.dev experience by automatically scraping and sorting articles from squad pages. Built with Vue 3, Vite, and modern web extension APIs.

**Extension Interface**
![Extension Interface](./extension/assets/Screenshot%20from%202025-08-18%2013-55-07.png)

**Article Sorting Options**
![Article Sorting Options](./extension/assets/Screenshot%20from%202025-08-18%2013-56-18.png)

**Scraped Articles Grid View**
![Scraped Articles Grid View](./extension/assets/Screenshot%20from%202025-08-18%2013-56-36.png)
**Preview**
![Scraped Articles Grid View](./extension/assets/last.png)

## Features

- 🚀 **Auto-scraping** - Automatically scrapes all articles from Daily.dev squad pages on first visit
- 📊 **Smart Sorting** - Sort articles by upvotes, comments, newest, or oldest
- 💾 **Persistent Storage** - Uses IndexedDB to store scraped data locally
- 🔄 **Manual Refresh** - Refresh squad data anytime with a single click
- 🎯 **Squad Detection** - Automatically detects when you're on a Daily.dev squad page
- 📱 **Responsive UI** - Clean, modern interface that doesn't interfere with browsing
- ⚡️ **Instant HMR** - Vite-powered development with hot module replacement
- 🥝 **Vue 3** - Built with Composition API and `<script setup>` syntax
- 🦾 **TypeScript** - Fully type-safe codebase
- 🌍 **Cross-browser** - Works on Chrome, Firefox, and other WebExtension-compatible browsers

## Pre-packed

### WebExtension Libraries

- [`webextension-polyfill`](https://github.com/mozilla/webextension-polyfill) - WebExtension browser API Polyfill with types
- [`webext-bridge`](https://github.com/antfu/webext-bridge) - effortlessly communication between contexts

### Vite Plugins

- [`unplugin-auto-import`](https://github.com/antfu/unplugin-auto-import) - Directly use `browser` and Vue Composition API without importing
- [`unplugin-vue-components`](https://github.com/antfu/vite-plugin-components) - components auto import
- [`unplugin-icons`](https://github.com/antfu/unplugin-icons) - icons as components
  - [Iconify](https://iconify.design) - use icons from any icon sets [🔍Icônes](https://icones.netlify.app/)

### Vue Plugins

- [VueUse](https://github.com/antfu/vueuse) - collection of useful composition APIs

### UI Frameworks

- [UnoCSS](https://github.com/unocss/unocss) - the instant on-demand Atomic CSS engine

### Coding Style

- Use Composition API with [`<script setup>` SFC syntax](https://github.com/vuejs/rfcs/pull/227)
- [ESLint](https://eslint.org/) with [@antfu/eslint-config](https://github.com/antfu/eslint-config), single quotes, no semi

### Dev tools

- [TypeScript](https://www.typescriptlang.org/)
- [pnpm](https://pnpm.js.org/) - fast, disk space efficient package manager
- [esno](https://github.com/antfu/esno) - TypeScript / ESNext node runtime powered by esbuild
- [npm-run-all](https://github.com/mysticatea/npm-run-all) - Run multiple npm-scripts in parallel or sequential
- [web-ext](https://github.com/mozilla/web-ext) - Streamlined experience for developing web extensions

## Installation

### From Source

Clone the repository and install dependencies:

> If you don't have pnpm installed, run: npm install -g pnpm

```bash
git clone https://github.com/your-username/daily-de-sort.git
cd daily-de-sort
pnpm i
```

## How It Works

1. **Auto-Detection**: When you visit a Daily.dev squad page for the first time, the extension automatically detects it
2. **Auto-Scraping**: It scrolls through the entire page to load all articles and extracts their data (title, upvotes, comments, links)
3. **Data Storage**: All scraped data is stored locally in IndexedDB for fast access
4. **Sorting Options**: Use the floating widget to sort articles by:
   - Most upvotes
   - Most comments
   - Newest first
   - Oldest first
5. **Grid View**: View all articles in a clean grid layout with thumbnails and metadata

### Folders

- `src` - main source code
  - `contentScripts` - injected scripts that run on Daily.dev pages
  - `background` - background service worker
  - `sidepanel` - side panel interface (future feature)
  - `services` - core services for scraping, storage, and squad detection
  - `components` - reusable Vue components
  - `manifest.ts` - extension manifest configuration
- `extension` - built extension files
  - `assets` - static assets and screenshots
  - `dist` - compiled extension files
- `scripts` - build and development scripts

### Development

Start the development server:

```bash
pnpm dev
```

Then **load the extension in your browser**:

1. Open Chrome/Edge and go to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked" and select the `extension/` folder

For Firefox developers:

```bash
pnpm dev-firefox
```

This will automatically open Firefox with the extension loaded and auto-reload on changes.

> [Extensions Reloader](https://chrome.google.com/webstore/detail/fimgfedafeadlieiabdeeaodndnlbhid) is recommended for cleaner hard reloading during development.

## Usage

1. **Install the extension** following the installation steps above
2. **Visit any Daily.dev squad page** (e.g., `https://app.daily.dev/squads/nuxtandvue`)
3. **First visit**: The extension will automatically start scraping all articles
4. **Use the floating widget** in the bottom-right corner to:
   - View scraping progress
   - Sort articles by different criteria
   - Refresh squad data
   - Clear stored data
5. **Browse sorted articles** in the grid view with direct links to read more

## Using Gitpod

Get a fully pre-configured development environment with one click:

[![Open in Gitpod](https://gitpod.io/button/open-in-gitpod.svg)](https://gitpod.io/#https://github.com/your-username/daily-de-sort)

### Build

To build the extension for production:

```bash
pnpm build
```

To create distribution packages:

```bash
pnpm pack
```

This creates:
- `extension.zip` - for Chrome Web Store
- `extension.crx` - Chrome extension package
- `extension.xpi` - Firefox add-on package

## Technical Stack

This extension is built with modern web technologies:

- **Vue 3** with Composition API and `<script setup>`
- **TypeScript** for type safety
- **Vite** for fast development and building
- **UnoCSS** for utility-first styling
- **IndexedDB** for local data persistence
- **WebExtension APIs** for cross-browser compatibility

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - see the [LICENSE](LICENSE) file for details.

## Credits

Built on top of the excellent [Vitesse WebExt](https://github.com/antfu/vitesse-webext) template by [@antfu](https://github.com/antfu)
