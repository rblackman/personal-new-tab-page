# Publishing to the Chrome Web Store and Edge Add-ons

What the store forms ask for, ready to paste. Keep it in step with the manifest in `wxt.config.ts`
and the privacy policy at `apps/api/app/privacy/page.tsx`.

## Packages

- Bump `version` in `package.json` first. Both stores refuse an upload whose version they've seen.
- `pnpm --filter extension zip` and `zip:edge` build in WXT's `store` mode, which leaves the manifest
  `key` out. The Chrome Web Store refuses a package that has one.
- The zips need `WXT_API_KEY`, the key the production API expects. CI takes it from the repo's
  `EXTENSION_API_KEY` secret.
- The zips use `WXT_API_ORIGIN` when it's set, including from a local `.env.local`, and warn when it
  isn't the default API. Upload the zips from CI's `extension-<sha>` artifact, or build without a
  `.env.local`.
- An unpacked install keeps its ID through the key, so its links stay. A new store install gets its
  own ID and starts with no links: copy them across with the JSON panel on the options page.

## Assets

The Store assets workflow (`.github/workflows/store-assets.yml`) gathers these on every PR that
touches the apps, and on demand from the Actions tab. Download `store-assets-<sha>` from the run.
It runs the API on its sample data and answers the extension's calls from it, so it spends no
upstream quota and never calls production.

| Asset | Chrome Web Store | Edge Add-ons | File |
| --- | --- | --- | --- |
| Screenshots | 1280x800, 1 to 5 | 1280x800, up to 10 | `01-new-tab-light.png` to `05-options.png` |
| Small promo tile | 440x280 | 440x280, optional | `store/promo-tile-440x280.png` |
| Store logo | 128 px icon from the zip | 300x300 | `store/store-logo-300.png` |

The logo, promo tile and store logo are drawn by hand in `store/` (`logo.svg`, `promo-tile.svg`), and
the workflow copies them into the artifact. After changing an SVG, render it again with any SVG tool
(the promo tile's text is set in Inter), including the `public/logo-*.png` sizes from `logo.svg`.

To run it locally, start the API on sample data (`API_KEY=local pnpm dev:api`), build with
`WXT_API_ORIGIN=https://api.screenshots.invalid pnpm --filter extension build`, install Chromium with
`pnpm --filter extension exec playwright install chromium`, then run
`SAMPLE_API_KEY=local pnpm --filter extension store-assets`. The PNGs land in `.output/store-assets`.

## Listing

**Name:** Spurs New Tab Page

**Summary** (the manifest description, 132 characters at most): Unofficial Tottenham Hotspur new
tab page: league table, results, fixtures and your own links. Not affiliated with the club.

**Description:**

```text
Spurs New Tab Page replaces your new tab with a page made for Tottenham Hotspur fans.

- Where Spurs sit in the league table
- The last result and the next two fixtures, with kickoff times in your time zone
- Match details when you want them: goals, cards, stats and line-ups after a match, and the table, past meetings and team news before one
- Your own links in two columns, with icons found on each site or uploaded by you
- A search box that uses your browser's default search engine, which you can switch off
- A toolbar button that adds the page you're on to your links, with a badge showing when Spurs next kick off
- Light, dark or system theme, and a choice of backgrounds

Your links and choices sync through your browser's own sync. There are no accounts, ads, analytics or tracking.

This is an unofficial fan project. It isn't affiliated with or endorsed by Tottenham Hotspur Football Club.
```

**Category:** Productivity, since it's a new tab page.

**Privacy policy URL:** `https://tottenham-api.vercel.app/privacy`, once this branch is deployed.

## Chrome privacy tab

**Single purpose:** Replaces the new tab page with Tottenham Hotspur match information and the
user's own links.

**Permission justifications:**

- `storage`: Saves the user's links, theme and background choices in sync storage, and the latest
  match data and link icons in local storage.
- `alarms`: Refreshes match data in the background on a schedule that follows kickoff times, so a
  new tab shows current data without a request every time it opens. Each refresh also updates the
  toolbar badge with the next kickoff.
- `activeTab`: When the user clicks the toolbar button, its popup reads that tab's title and address
  so the user can add it to their links. Nothing is read from any tab otherwise.
- `search`: The new tab page's search box passes what the user types to the browser's default search
  engine. The extension doesn't see the results or choose the engine. The box can be switched off.
- Host permission for the extension's API: Fetches the fixtures, results, league table and match
  details from the developer's own API. No user data is sent.
- Optional host permissions (`https://*/*`, `http://*/*`): Never granted at install. When the user
  asks the options page to find an icon for a link they added, the extension asks for that one site,
  reads its icon files and removes the permission straight away. Links can be on any site, so the
  pattern can't be narrower.

**Remote code:** No. Every script ships in the package, and the CSP allows only `'self'`.

**Data usage:** Collects none of the listed kinds of data. Tick the three certifications only if
they still hold when you submit.

## Edge certification notes

```text
No account or sign-in is needed. Open a new tab to see the page; the match cards fill in from the developer's API within a few seconds. Press "Add them in Options" (or open the extension's options from the extensions page) to add links, or open any website and press the extension's toolbar button to add that page. In a link's dialog, "Find on the site" asks for permission for that one site and removes it afterward. The toolbar badge shows when the next match kicks off; hover over the button for the fixture.
```

## What could slow review

- **The club's name and marks.** "Spurs" and "Tottenham Hotspur" are the club's trademarks, and the
  page and screenshots show crests from the data service. The summary, description and privacy
  policy say it's unofficial. If a reviewer still objects, the fix is a name without the club's.
- **Optional access to every site.** Chrome can send extensions with broad host patterns to in-depth
  review, which can add days, even when the access is optional.
