# yt-detox

A detox extension for YouTube. No settings, no off switch — the behavior is fixed so it cannot be accidentally disabled.

## Features

| Before | After |
| --- | --- |
| Home feed | Redirected to `/feed/subscriptions` |
| Sidebar recommendations | Hidden |
| Watch page width | Player and comments take the full page width |
| Secondary column on watch pages | Dynamic: hidden when empty, restored when a playlist, stream chat or an open panel (chapters/transcript) appears |
| Shorts (shelves, menu, URLs) | Hidden / redirected to the normal watch page |
| "Home" and "Shorts" | Removed from the guide menu |
| Playlist panel | **Works** (including music playlists) |
| Stream chat and comments | **Works** |
| Comments under videos | **Works** |

## How it works

- `content/hide.css` — hides algorithmic blocks (home feed, related-videos sidebar, Shorts shelves). The playlist panel and live chat are separate DOM neighbors and are not affected.
- `content/main.js` — YouTube is a SPA: pages change without a reload. The script listens to `yt-navigate-start/finish` events and watches for URL changes, bouncing navigation back from the home page and `/shorts/*`.
- On watch pages the script also manages the secondary column: it toggles `yt-detox-collapse` based on whether there is anything to show in it, and pins the flexy width to `100%` with an inline `!important` style (YouTube holds this width inline itself, which beats any stylesheet rule).
- `music.youtube.com` is excluded — YouTube Music is left untouched.

## Install (Firefox)

1. Open `about:debugging#/runtime/this-firefox`
2. "Load Temporary Add-on…" → select `manifest.json`

Firefox notes:
- A temporary add-on is removed when the browser restarts.
- A persistent install requires Firefox Developer Edition / Nightly: `about:config` → `xpinstall.signatures.required = false`, or a signed xpi from AMO.
- Minimum version is Firefox 121: that is where CSS `:has()` (used in `hide.css`) became supported.
- Chrome ignores the `browser_specific_settings` key, so a single manifest works for both browsers.

## Install (Chrome / Chromium / Brave / Edge)

1. Open `chrome://extensions`
2. Enable "Developer mode"
3. "Load unpacked" → select the `yt-detox` folder

## Structure

```
yt-detox/
├── manifest.json     # MV3, content script on *.youtube.com
└── content/
    ├── hide.css      # hides recommendations and Shorts
    └── main.js       # redirects for home page and /shorts
```
