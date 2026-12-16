# Personal New Tab Page

The new tab extension for Chrome and Edge, built with [WXT](https://wxt.dev), React 19 and Jotai.
See the [root README](../../README.md) for setup.

| Command (from the repo root) | Does |
| --- | --- |
| `pnpm dev:extension` | Opens Chrome with the extension loaded and live reload |
| `pnpm build:extension` | Builds to `apps/extension/.output/chrome-mv3`, ready to load unpacked |
| `pnpm --filter extension zip` | Store zips for Chrome (`zip:edge` for Edge) in `.output/`, without the manifest `key` |
| `pnpm --filter extension store-assets` | Store screenshots and art; see [STORE.md](STORE.md) for the setup it needs |
| `pnpm test:browser` | Browser checks in Chromium (see below); same setup as `store-assets` |

Publishing to the Chrome Web Store and Edge Add-ons: [STORE.md](STORE.md) has the listing text,
permission justifications, privacy answers and asset checklist.

## Browser checks

`browser/*.test.ts` open the built extension in Playwright's Chromium and check what unit tests
can't: the new tab page fits common laptop windows without scrolling, nothing scrolls sideways at
200% or 400% zoom, Tab reaches every control with a visible focus ring, the skip link, "/" and the
match dialogs work from the keyboard, the theme setting and every background show in light and dark,
text keeps WCAG AA contrast, and no page logs an error. `scripts/extensionHarness.ts` loads the
extension and fills its storage; the store screenshots use it too.

They run in the Store assets workflow on PRs that touch the apps, and save a picture of each layout
they check to `.output/browser-checks` (the `browser-checks-<sha>` artifact). On a PR from this
repository, a summary of the results and the store screenshots also show on the PR's Artifacts tab.
To run them locally,
set up as for the screenshots in [STORE.md](STORE.md), then
`SAMPLE_API_KEY=local pnpm test:browser`.

## API host

The extension calls `https://coys-api.com` unless the build sets `WXT_API_ORIGIN`. To
build against another host, copy `.env.example` to `.env.local` (git ignores it), set the origin and
rebuild. The build puts that origin in both the fetch URL and the manifest's `host_permissions`.
Store packages (`zip`, `zip:edge`) ignore the override and always use the default.

The build also reads `WXT_API_KEY`, the `X-ApiKey` value the API expects, the same way. A build
without it works against a local API but the production API refuses it, and store packages
(`zip`, `zip:edge`) won't build without it. CI's packages use the repo's `EXTENSION_API_KEY`
secret, and skip packaging when it isn't there (fork and Dependabot PRs).

## Layout

- `wxt.config.ts`: the manifest (permissions, optional site access, CSP, logo) and build settings.
- `src/entrypoints`: `newtab`, `options`, the toolbar button's `popup` and the `background` service
  worker.
- `src/state`: Jotai atoms that mirror `chrome.storage` and suspend until it answers.
- `src/storage`: Zod schemas for settings, link icons and stored match data, with safe fallbacks.
- `src/icons`: finds a site's icon, redraws it as a 64 px PNG and plans what's shared through sync.
- `src/pages/options`: the settings form; `editorState.ts` holds its draft logic.
- `src/pages/popup`: the quick-add popup; `quickAdd.ts` holds its settings logic.
- `public/`: the extension logo and backgrounds, copied as is.

## How data flows

The background service worker fetches from the API on an alarm (5 to 60 minutes, from the API's
`refreshAfter`), validates the response and saves it to `storage.local`. Pages never fetch: they
read storage and update when it changes. A new tab that finds missing or stale data asks the
background to refresh, and a failed update leaves the last good data on screen with a retry button.

The same updates set the toolbar button's badge to the next kickoff: the time on match day, the
weekday within a week, the date further out. Hover over the button for the fixture.

Match details are the one exception. A fixture card's Match details or Match preview button opens
a dialog, and only then does the page call `/api/match/[id]`. Details of a settled match are kept in
`storage.local`, so opening it again costs nothing.

## Links, icons and backgrounds

Right-click the extension's icon and choose Options, or use the button on an empty new tab page.
Each column has a title and a list of links. Drag a link by its handle to reorder it or move it to
the other column; with a keyboard, focus the handle, press Enter, then use the arrow keys. Edit a
link to change its name, address, sub-links and icon. Nothing is stored until you press Save.

For an icon, Find on the site asks the browser for access to that one site (and its subdomains), reads its web app
manifest and icon tags, and keeps the best match as a small PNG. Upload uses an image you pick
instead. Links without one show their first letter. Saved icons are shared with your other
computers through browser sync as small WebP copies, so a browser signed in to the same account
gets the icons along with the links, and changing or removing an icon on one computer does the same
on the others. Sync space is limited, so once about 80 KB of icons are shared, newer ones stay on
the computer where you saved them; Options says how many. Find icons for links without one does the
lookup for every link at once.

To add the page you're on, press the extension's toolbar button. Its popup takes the tab's title
and address (through `activeTab`, only when clicked), lets you pick a column and adds the link at
the end. It looks for the icon too, but most sites need the access Options asks for, so the link
usually shows its letter until Find icons for links without one picks it up.

Under Search, switch the new tab page's search box on or off. It hands what you type to the
browser's default search engine with `chrome.search`, so the extension never sees the results. On
the page, press `/` to put the cursor in it. A new tab starts with the cursor in the address bar,
so click the page first.

Under Backgrounds, untick any you don't want. Each new tab picks one of the ones left on; with none
on, it's plain. This choice syncs too, but isn't part of the JSON backup.

Under Theme, pick Light or Dark to override your device's setting, or Match system to follow it.
The options page previews the choice straight away; Save applies it to new tabs too. In dark mode
each background uses a dark version with its own palette, set in `src/components/bg/darken.ts`.
After changing a background in `public/bg` or a palette, run `pnpm bg:dark` to remake the dark
files.

The JSON section copies the settings out as a backup and loads one back in. They look like this.
An `icon` there comes from older versions and isn't used: each browser shows its own icon for the
link's address.

```json
[
  {
    "title": "Left",
    "links": [
      { "href": "https://facebook.com/", "icon": "3f9a1c07", "text": "Facebook" },
      {
        "href": "https://www.reddit.com/",
        "icon": "b41e66d2",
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
    "links": [{ "href": "https://www.tottenhamhotspur.com/", "text": "Spurs" }]
  }
]
```
