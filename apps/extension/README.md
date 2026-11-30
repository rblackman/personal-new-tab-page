# Personal New Tab Page

The new tab extension for Chrome and Edge, built with [WXT](https://wxt.dev), React 19 and Jotai.
See the [root README](../../README.md) for setup.

| Command (from the repo root) | Does |
| --- | --- |
| `pnpm dev:extension` | Opens Chrome with the extension loaded and live reload |
| `pnpm build:extension` | Builds to `apps/extension/.output/chrome-mv3`, ready to load unpacked |
| `pnpm --filter extension zip` | Store zips for Chrome (`zip:edge` for Edge) in `.output/` |

## Layout

- `wxt.config.ts`: the manifest (permissions, CSP, icons) and build settings.
- `src/entrypoints`: `newtab`, `options` and the `background` service worker.
- `src/state`: Jotai atoms that mirror `chrome.storage` and suspend until it answers.
- `src/storage`: Zod schemas for settings and stored match data, with safe fallbacks.
- `public/`: icons and backgrounds, copied as is.

## How data flows

The background service worker fetches from the API on an alarm (5 to 60 minutes, from the API's
`refreshAfter`), validates the response and saves it to `storage.local`. Pages never fetch: they
read storage and update when it changes. A new tab that finds missing or stale data asks the
background to refresh, and a failed update leaves the last good data on screen with a retry button.

## Options format

The options page edits two columns of links as JSON for now. Saving checks the format and says what
is wrong. `icon` names a file in `public/icon` without the extension.

```json
[
  {
    "title": "Left",
    "links": [
      { "href": "https://facebook.com/", "icon": "fb", "text": "Facebook" },
      {
        "href": "https://www.reddit.com/",
        "icon": "reddit",
        "text": "Reddit",
        "subLinks": [
          { "href": "https://www.reddit.com/r/coys/", "text": "COYS" },
          { "href": "https://www.reddit.com/r/soccer/", "text": "soccer" }
        ]
      }
    ]
  },
  {
    "title": "Right",
    "links": [{ "href": "https://www.tottenhamhotspur.com/", "icon": "spurs", "text": "Spurs" }]
  }
]
```
