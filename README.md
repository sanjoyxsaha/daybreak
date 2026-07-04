# Daybreak

A beautiful, configurable new-tab page — everything Tabliss did, plus your own
quote sources, and it will never stop working because it has **no build step and
no dependencies**: plain HTML/CSS/JS you fully own.

## Features

- **Quotes** — three sources, switchable in settings:
  - *Built-in APIs* with an automatic fallback chain (DummyJSON → ZenQuotes →
    offline bundle), so a dead API never leaves you quoteless
  - *My quote list* — paste your own quotes in settings (`quote | author`, one per line)
  - *Offline collection* — 50 bundled quotes, works with no internet
  - **Daily mode**: one quote per day, with a ↻ button (hover over the quote) for a fresh one
- **Backgrounds** — your own uploaded wallpapers (stored in the browser, rotate
  randomly), Unsplash (with your free key), or curated gradients; adjustable
  darkness overlay
- **Clock** — 12/24 h, optional seconds and date
- **Greeting** — time-of-day greeting with your name
- **Weather** — Open-Meteo (free, no key); auto-detects location with a manual
  city override; °C/°F; cached 30 min; click to refresh
- **Quick links** — favicon shortcuts, editable in settings
- **Search bar** — Google / Bing / DuckDuckGo
- **Settings panel** — gear icon bottom-left; every widget toggleable; settings
  export/import as JSON

## Install as your Chrome new tab (recommended)

1. Open `chrome://extensions` in Chrome
2. Turn on **Developer mode** (toggle, top right)
3. Click **Load unpacked** and select this folder (`daybreak`)
4. Open a new tab — done

The extension loads straight from this folder: edit a file, press the refresh
icon on `chrome://extensions`, and open a new tab to see the change.

> Note: on the first new tab, Chrome asks whether to keep the new-tab change —
> click **Keep it**.

## Use as a regular web page (optional)

The same folder is a static site. Host it anywhere (Netlify, GitHub Pages) or
serve it locally:

```
python -m http.server 8080
```

then open `http://localhost:8080`. Settings are stored per-browser
(localStorage/IndexedDB), so the extension and a hosted copy keep separate
settings. Note: opening `index.html` directly from the file system won't work
(browsers block JS modules on `file://`) — it must be loaded as an extension or
served over HTTP.

## Unsplash setup (optional, ~2 minutes)

1. Go to <https://unsplash.com/developers> → **Register as a developer**
2. **New Application** → accept terms → name it anything (e.g. "Daybreak")
3. Copy the **Access Key** into Settings → Background → Unsplash Access Key
4. Set a topic (e.g. `nature`, `minimal`, `mountains`)

Demo keys allow 50 photos/hour — far more than new-tab usage needs. Each new
tab shows the pre-fetched photo instantly and quietly fetches the next one.

## File map

| File | What it does |
|---|---|
| `manifest.json` | Chrome extension manifest (new-tab override, API permissions) |
| `index.html` | Page structure incl. the settings panel |
| `css/style.css` | All styling |
| `js/main.js` | Boots every widget |
| `js/store.js` | Settings (localStorage) + uploaded images (IndexedDB) |
| `js/background.js` | Gradient / uploads / Unsplash background logic |
| `js/widgets.js` | Clock, greeting, weather, quick links, search |
| `js/quotes.js` | Quote sources, fallback chain, daily caching |
| `js/quotes-data.js` | Offline quote collection (edit freely) |
| `js/settings.js` | Settings panel wiring |
