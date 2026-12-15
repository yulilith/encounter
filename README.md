# Encounter

*Encounter* is a proposed new verb, built as a Chrome extension. Each person grows one plant from what they keep while
reading: highlight words on any web page and your plant grows a branch that ends in those words. Open a new tab and you
see a wall of windows, a plant in each, kept by other people. Other readers of the page you are on show up as soft
blobs; hold your pointer on one to look in through their window.

Lilith Yu, final project for VIS 2489, Harvard GSD, Fall 2026.

- **Try it in the browser:** https://yulilith.github.io/encounter/ (the garden, without the extension; highlight words
  in a plant's passage to keep them on your own plant)
- **Visual catalog:** https://yulilith.github.io/encounter/catalog.html

## Install the Chrome extension

1. Download `encounter-extension-<version>.zip` from the [latest release](https://github.com/yulilith/encounter/releases/latest)
   and unzip it.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder.
4. Open a new tab: that is the garden. On any article, highlight words and press **keep** to grow a branch.

The extension replaces Chrome's new tab page and runs a small script on every page (for keeping highlights and for
showing other readers). What you keep stays in your browser, and is shared with others only while you have your window
open in the garden.

## Build it yourself

```bash
npm install
npm run dev              # the garden at http://localhost:5173, the catalog at /catalog.html
npm run build            # the website, into dist/
npm run pack:extension   # the extension, into dist-extension/ and release/encounter-extension-<version>.zip
```

## Where things are

- `index.html`, `src/places/` — the garden (the extension's new tab page, and the website)
- `src/extension/` — the extension's scripts (keeping highlights, other readers on a page, the background worker)
- `extension/` — the manifest, icons, fonts and settings page copied into the extension as they are
- `catalog.html`, `src/catalog/` — the visual catalog
- `src/config.ts` — every tuning number in one place
- `SPEC.md` — the design spec; `field.html` and `src/engine`, `src/ui`, `src/world` are an earlier version kept as an archive
