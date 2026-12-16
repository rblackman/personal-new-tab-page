# Architecture

How the new tab extension and its API fit together: where match data comes from, how it is cached
and validated, and how it reaches the page.

Core principle:

> One response shape, defined once in Zod. The API produces it, the extension checks it, and every
> layer keeps the last good data when the one above it fails.

---

## Repository layout

```text
.
├── apps/
│   ├── api/                    Next.js proxy in front of API-Football, deployed on Vercel
│   │   ├── app/api/fixtures/   GET: fixtures, last results and the short table in one response
│   │   ├── app/api/health/     GET: last reported quota and a day of upstream calls, cache only
│   │   ├── app/api/match/[id]/ GET: one match's details (result) or preview (upcoming), on demand
│   │   ├── lib/                server code: upstream requests, cache, schedule, parsing
│   │   ├── helpers/            API key check and small utilities
│   │   ├── sampleData/         saved upstream responses for local work and CI
│   │   └── testData/           real upstream responses the parsing tests run against
│   └── extension/              Chrome/Edge extension built with WXT
│       ├── wxt.config.ts       the manifest (permissions, CSP, API host) and build settings
│       └── src/
│           ├── entrypoints/    newtab, options and the background service worker
│           ├── api/            fetches to the API, validated with Zod
│           ├── storage/        storage keys, Zod schemas and safe fallbacks
│           ├── state/          Jotai atoms that mirror chrome.storage
│           ├── pages/          newTab and options page components
│           └── components/     cards, skeletons, link lists, fixtures, league table
└── packages/
    └── api-types/              Zod schemas and inferred types for the API response
```

---

## Match data flow

```text
API-Football ──► apps/api (Runtime Cache) ──► background worker ──► storage.local ──► new tab
   upstream        /api/fixtures              alarm, 5 to 60 min      matchData      Jotai atoms
```

1. **Upstream.** API-Football's free plan allows 100 requests a day. One refresh costs two:
   every fixture of the season, and the league table.
2. **API cache.** Every upstream call goes through `cachedLoad` in `apps/api/lib/cache.ts`, backed
   by Vercel's Runtime Cache so all function instances share it. `lib/schedule.ts` decides how long
   data stays fresh from the match schedule: every 5 minutes during a match, every 30 for a few
   hours after, otherwise until the next kick-off (capped by `REVALIDATE`). When data goes stale,
   one instance claims a lease in the cache and refreshes it; the others wait briefly for its
   result. When upstream fails, stale data is served and upstream is retried after 15 minutes.
   Every upstream call is logged and kept in a short call log that `/api/health` summarizes.
3. **Response.** `/api/fixtures` checks the `X-ApiKey` header and returns `ApiResponse`, including
   `refreshAfter`, the time the API expects newer data.
4. **Background worker.** The only extension code that polls the API (`src/api/api.ts`). It
   validates the response against `apiResponseSchema`, saves it to `storage.local`, and sets an
   alarm for one minute after `refreshAfter`, kept between 5 and 60 minutes, plus up to 2 minutes
   at random so several browsers don't reach the API at the same moment. A failure saves the
   error message and retries after 15 minutes, leaving the last good data in place.
5. **Pages.** The new tab page never fetches match data; only match details, below. It reads storage through Jotai atoms
   (`src/state/storageAtom.ts`), which suspend until storage answers and then follow
   `storage.onChanged`, so an update from the worker re-renders in place. A tab that opens with
   missing or stale data, or a press of Try again, sends a `refresh` message to the worker.

## Match details flow

Each fixture card with an upstream match id has a Match details (result) or Match preview
(upcoming) button. Nothing is fetched until it's pressed, so the page itself costs no extra calls.

```text
API-Football ──► apps/api (Runtime Cache) ──► new tab page ──► storage.local (settled only)
                  /api/match/[id]              on open           settledMatchDetails
```

1. **API.** `/api/match/[id]` checks the key and only answers for ids in the cached team fixtures,
   so a made-up id can't spend quota. A match that has kicked off gets `fixtures?id=` (events,
   stats, lineups and ratings): one call, refreshed every 5 minutes while live, every 30 for six
   hours after full time, then kept for a year. A match to come gets `fixtures/headtohead` (kept
   until kickoff, at most 7 days) and `injuries?fixture=` (at most 12 hours). The league positions
   come from the table the page already has.
2. **Extension.** `src/api/matchDetails.ts` keeps one promise per match while the page is open, so
   reopening a dialog asks once, until the response's `refreshAfter`. A result the API won't
   refresh for a week counts as settled and is saved in `storage.local` under
   `settledMatchDetails` (the newest 20), so opening it again never calls the API.
3. **Dialog.** `components/matchDetails` is a native `<dialog>` opened with `showModal()`: focus
   stays inside, Escape and a click on the backdrop close it, and focus goes back to the button.

The worker is built as a classic service worker: one self-contained `background.js` with no
imports. The module build failed to register in Edge (status code 10).

## Settings flow

Links live in `storage.sync` under the key `jsonData`, as compact JSON text, so they follow the
user between browsers signed in to the same account. A sync item is capped at 8 KB (key plus
value), so the options page shows how much of that the links use and refuses to save past it. Storage belongs to the extension ID, which the
manifest's public `key` keeps stable for unpacked installs. Store zips leave the key out, but the key
derives the Chrome Web Store item's ID, so a Chrome store install shares the unpacked install's
settings. Edge gives its listing its own ID, so an Edge store install has its own settings.

The options page is a form built with react-aria-components: a title and a list of links per column,
drag (or keyboard drag) to reorder or move links between columns, and a dialog to edit a link's
name, address, icon and sub-links. Edits stay in a draft (`pages/options/editorState.ts`) until
Save, which validates with `settingsSchema`; Discard goes back to what's stored. A collapsed JSON
section copies the settings out and loads a backup into the form. The new tab page parses the same
way and shows a notice, never a blank page, when the JSON is missing or invalid.

### Backgrounds

The new tab page picks one of the eight backgrounds in `public/bg` at random, from those switched
on in the options page. `storage.sync` holds the ones switched off, under `hiddenBackgrounds`, so a
background added later starts out on. The page reads that list before its first render, so it never
shows a background that's off; with all of them off it's plain. The list sits apart from
`jsonData`, so it isn't in the JSON backup and doesn't count toward the links' 8 KB.

Each background has a dark version in `public/bg/dark`: the same drawing with its own dark palette
from `src/components/bg/darken.ts` (a dark ground with light dots for Dots, for example), written
by `scripts/darkBackgrounds.ts`. CSS can't recolor an SVG loaded as an image, so `bg.module.css`
names both files and shows the one that matches the theme.

### Theme

Colors are `light-dark()` pairs in `src/global.css`, so `color-scheme` on the root decides which
half applies. The build keeps `light-dark()` as is (`cssTarget` is Chrome 130) rather than turning
it into media-query fallbacks, which a manual override couldn't reach. `storage.sync` holds the
choice under `theme`; both pages apply it before rendering (with a localStorage copy so there's no
flash) and follow it when it changes in another tab.

### Link icons

Each browser keeps the link icons it shows in `storage.local` under `linkIcons`, a map of id to a
64 px image data URL: a PNG it drew, or the WebP copy of one another computer shared.

The id comes from the link's address (`src/icons/iconIds.ts`, an 8 digit hash), and a link shows
this browser's icon for its address and nothing else. The synced settings have no say: finding,
uploading or removing an icon never writes the settings.

#### Shared icons

Icons are also shared through `storage.sync`, one item per address id (`icon.<id>`), so a new
computer shows them without Find icons. The PNGs measured 3.5 to 5 KB each (some over the 8 KB item
cap), so only about 20 would fit the 100 KB sync quota. The same 64 px image as WebP at quality 0.85
takes about 1 to 2 KB, so the copy shared is WebP, redrawn with `OffscreenCanvas`
(`src/icons/encodeForSync.ts`). Shared icons get an 80 KB budget (`src/icons/syncedIcons.ts`),
which leaves room for the links' item (at most 8 KB) and the small theme, background and search
items.

- A shared icon wins over a browser's own. The background worker copies each shared icon into
  `linkIcons` as it arrives (`storage.onChanged`) and drops a browser's icon when the shared one is
  removed, so changing or removing an icon on one computer does the same everywhere. It skips a
  change that sync storage no longer holds once it gets the icons lock, since a save on this
  computer replaced it meanwhile. On startup and update it copies in any it missed.
- Only a save that changed an icon writes the shared items (`writeAndShare` in
  `src/storage/icons.ts`): new icons go in and icons removed on purpose come out. A save shares only
  the icons it meant to set (found, uploaded or moved on that page, compared with the icons as the
  page loaded them; see `settleSavedIcons`). The rest of an options page's copy may be older than
  what another computer shared since it loaded, so an icon gone here since then follows sync instead
  of coming back. Shared icons no link uses come out only when links are saved, because the links
  and the icon items sync separately and an icon can arrive before its link. The
  browser that saves keeps the WebP copy too, so every computer shows the same image. Nothing that
  runs on its own writes them, because with no record of removals, a computer that was off would
  put back an icon another computer removed.
- The one exception is the first catch-up on each browser, which shares the icons it had before
  icons synced, for addresses nobody has shared yet, then sets `linkIconsShared` in
  `storage.local` once sharing worked, so it doesn't run again. It waits until the links have synced
  in, so it knows which icons they use. It only fills gaps and takes nothing out: sync storage is
  read again after the icons are redrawn, and where another computer shared an icon for the address
  first, that one wins. The popup's single icon save works the same way.
- Pruning skips empty or unreadable links, so a computer the links haven't reached yet can't remove
  every shared icon.
- New icons go in while they fit; nothing shared is pushed out to make room. A new icon that
  doesn't fit (or is over 4 KB) stays on its computer, and its address's old shared icon comes out
  so it doesn't replace the new one. A removed shared icon drops a browser's icon only when that
  icon is the removed copy or another shared (WebP) copy, so a new PNG drawn here stays. If sync storage can't be read or
  written, the icon is still saved on this computer. If sharing fails, the icon is already saved locally, so the page falls back
  to this browser's icon or the letter.
- Builds before shared icons ignore the `icon.` items and keep their own icons. A link's `icon` in the settings is a leftover from older
versions. It isn't read, because it can name another computer's icon, or another site's once the
link's address was edited, and it's left as it is for older builds still running elsewhere.
Editing a link's address clears it.

Versions before 1.0.1 stored icons under random ids that the settings' `icon` named. They aren't
moved to the address ids, because a synced `icon` that looks like one may be another address's id
left behind by an edit, and copying it would put the wrong icon on the link. A browser coming from
those versions shows letters until Find icons for links without one runs there once, and its next
save drops the old entries. Every change to `linkIcons` runs under a Web Lock that every extension
page shares. A save writes its icons, the settings and the prune as one step under it
(`saveSettingsWithIcons`), so no other page's save lands in between and drops icons. The options
page writes the settings only when its links differ from what it loaded, compared in the form a
save would write them (`normalizeSettings`). A save that only changed icons uses `saveIconsOnly`,
which prunes against the links stored now, so an options page left open while another computer
added or edited links never writes the old ones back.

Saving keeps every icon for an address some link still has, so only removing the icon in the link
dialog, or removing every link to that address, drops it. `linkIcons` is read entry by entry, so
one unreadable entry can't make the rest read as empty.

The options page finds an icon on the link's own site (`src/icons`): it reads the page's
`<link rel="manifest">` and icon tags (read as text, never built into a document, so nothing in
the page runs or trips the security policy), ranks the manifest's and the page's icons by size, falls back to `/favicon.ico`, and redraws the
best one as a 64 px PNG. Requests omit cookies. The user can upload an image instead, which goes
through the same redraw. Saving keeps only the icons for addresses some link still has.

Site access is optional (`optional_host_permissions`). The options page asks for the one site, with
its subdomains and both http and https so the usual `www` and https redirects work, in the click that starts a lookup, asks again if the icon lives on another host, and gives the access
back when the lookup ends or the page closes.

---

## Loading and failure states

- Each match card sits in `CardBoundary`: a Suspense skeleton while storage loads, and an error
  boundary with Try again if rendering fails.
- Until the first successful fetch, each card keeps its skeleton and a status card above them says
  why the update failed.
- The page has a fixed width (`min(100%, 72rem)` in `layout.module.css`) at most, so skeletons and loaded
  cards take the same space.
- Skeleton animation stops under `prefers-reduced-motion`.

---

## Styles and accessibility

- `src/global.css` holds the shared tokens for both pages, in the RyanBakes style: spacing
  (`--space-1` to `--space-7`), type sizes, radius, focus ring and motion. Colors use
  `light-dark()`, so both pages follow the system's light or dark setting. The build turns that
  into a `prefers-color-scheme` fallback.
- Cards sit on busy backgrounds, so `--surface` is nearly opaque. Text colors keep at least 4.5:1
  against it over any background; `--teal` is for backgrounds only and `--teal-text` is the
  readable one.
- The root font size is 125% of the browser's, not a fixed 20px, so a larger browser font makes
  the page larger. The page scrolls rather than clipping, the links drop to one column below
  50rem, and the Tottenham cards lay out by a container query on their own section.
- The new tab page has a skip link to the Tottenham section, a hidden `h1`, and hidden headings
  for each card. League table headings have full names for screen readers, and league zones
  differ in line style as well as color, with a legend under the table.
- `.visually-hidden` and `.skip-link` are global classes in `global.css`.

---

## Configuration

| Setting | Where | Purpose |
| --- | --- | --- |
| `apps/api/.env.example` | API | Every variable the API reads, with placeholders. `USE_SAMPLE_DATA=true` serves `sampleData/` and spends no quota |
| `WXT_API_ORIGIN` | Extension build | The API's https origin. Unset builds use `https://coys-api.com`. Set it in `apps/extension/.env.local` (see `.env.example`) |

`wxt.config.ts` reads `WXT_API_ORIGIN` once and uses it for both the fetch URL and the manifest's
`host_permissions`, so the two never disagree.

## Security notes

- The extension's permissions are `alarms`, `storage` and the one API URL. Site access for icon
  lookups is optional, asked for one site at a time and given back afterward. Extension pages allow
  only their own scripts (`script-src 'self'`).
- Link addresses must be http or https, so a setting can't put a `javascript:` link on the page.
- Icons are stored only as PNG or WebP data URLs that the extension drew itself, never as remote
  URLs. Shared icons read from sync storage must be image data URLs under 4 KB or they're ignored.
- The `X-ApiKey` value ships inside the extension, so anyone with the package can read it. It keeps
  casual traffic off the API; it does not protect anything secret. It comes from `WXT_API_KEY` at
  build time, not the source, and the API accepts more than one key so it can be rotated (see the
  API README). The API-Football key stays on the server.
- Everything read from the network or storage passes a Zod schema before use.

---

## Build and CI

- `pnpm build` builds both apps. The extension lands in `apps/extension/.output/chrome-mv3`, and
  `pnpm --filter extension zip` makes the Chrome and Edge store zips. Zips build in WXT's `store`
  mode, which leaves the manifest `key` out because the Chrome Web Store refuses it.
- `.github/workflows/store-assets.yml` runs the extension's browser checks (`apps/extension/browser`)
  and takes the store screenshots and art on PRs that touch the apps, from the API's sample data (see
  `apps/extension/README.md` and `apps/extension/STORE.md`). On a PR from this repository its publish
  job posts "Store screenshots" and "Browser checks" reports to the PR's Artifacts tab (GitHub's pull
  request artifacts preview, via the `gh pr-artifact` extension); `.github/scripts/pr-artifacts.mjs`
  writes them from the results `.github/scripts/test-results-reporter.mjs` records.
- CI (`.github/workflows/ci.yml`) runs Verify (Biome, type checks, unit tests), then Build with
  sample data, packages the extension and keeps the zips as a workflow artifact. Dependency review,
  actionlint, PR title checks and CodeQL run alongside.
- The API deploys to Vercel from `main`, with previews for pull requests. The extension is not
  published automatically yet.
