# Publishing to the Chrome Web Store and Edge Add-ons

What the store forms ask for, ready to paste. Keep it in step with the manifest in `wxt.config.ts`
and the privacy policy at `apps/api/app/privacy/page.tsx`.

## Packages

- Bump `version` in `package.json` first. Both stores refuse an upload whose version they've seen.
- `pnpm --filter extension zip` and `zip:edge` build in WXT's `store` mode, which leaves the manifest
  `key` out. The Chrome Web Store refuses a package that has one.
- The zips need `WXT_API_KEY`, the key the production API expects. CI takes it from the repo's
  `EXTENSION_API_KEY` secret.
- The zips always call `https://coys-api.com` and ignore `WXT_API_ORIGIN`, so a local
  `.env.local` pointing at another host can't end up in an upload.
- The manifest key derives the Chrome Web Store item's ID, `daineogimblkodikpoginajhbaglipol`, so an
  unpacked install and the store install are the same extension. Before removing the unpacked one,
  copy your links from the JSON panel on the options page: with browser sync off, removing it deletes
  them. Link icons live in local storage and aren't in the JSON, so find or upload them again after
  installing from the store. Edge gives its listing its own ID, so an Edge store install also starts
  with no links: paste them in with the same JSON panel.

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

**Privacy policy URL:** `https://coys-api.com/privacy`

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

## Publishing from GitHub

The Publish extension workflow (`.github/workflows/publish.yml`) builds both zips and submits them
for review. Nothing ships on a merge. It runs in two ways:

- **On a published GitHub release.** The release tag sets the version (`v0.4.1` or `0.4.1`, one to
  four numbers up to 65535). Before building, the run fails if the tag is lower than `version` in
  `apps/extension/package.json` or isn't higher than every earlier release tag (`1`, `1.0` and
  `1.0.0` count as one version), so a typo stops before any store call. The tag's version is written
  into `package.json` on the runner only, so the commit is unchanged. It ships to each store whose
  secrets are all set and warns about any it skips, so it works for Chrome before Edge's first
  upload. Pre-releases don't publish.
- **By hand from the Actions tab.** Uses `package.json`'s version, can target one store, and is a dry
  run by default. A dry run uploads nothing. For Chrome it signs in with the service account and reads
  the item's status, so it tests the key, the publisher ID and the account's access to the item. It
  makes no Edge request, so a wrong Edge key first shows up on a real run.

To test the Chrome secrets without touching Edge: Actions, Publish extension, Run workflow, with
stores set to `chrome` and dry run ticked.

1. **First release, by hand, Edge only.** Neither store's API can create an extension. The Chrome
   item already exists, so Chrome needs nothing here. For Edge, follow "First Edge submission" below.
2. **Add the secrets** under Settings, Secrets and variables, Actions, with "New repository secret".
   Never paste them anywhere else.
3. **Each release:** optionally run the workflow by hand as a dry run, then publish a GitHub release
   on `main` with a tag above the last one, such as `v0.4.1`. The store has to have seen a lower
   version, so the first tag after the 0.3.18 listing can be `v0.4.0`. Bumping `package.json` is only
   needed when you want manual runs or local zips to carry the new version.

Both ways check the Chrome secrets before building, so a wrong key stops the run before either
store gets an upload. The check says what's wrong with the key (empty, or a missing BEGIN or END
line) without printing any of it.

### If a release fails partway

The "Submit to the stores" log ends with a line per store: a tick means that store has the version
and is reviewing it. Don't re-run the release: it sends the same version to that store again, which
refuses it. Fix the cause, set `version` in `package.json` to the release's version on `main`, then
run the workflow by hand for the store that failed, with dry run off.

The Chrome item's ID is set in the workflow, since it's public. The secrets:

| Secret | Where it comes from |
| --- | --- |
| `CHROME_PUBLISHER_ID` | In the Chrome Web Store developer dashboard, the ID in the address after you pick your publisher: `devconsole/<publisher-id>/...`. |
| `CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL` | `client_email` from a Google Cloud service account's JSON key. See "Chrome service account" below. |
| `CHROME_SERVICE_ACCOUNT_PRIVATE_KEY` | `private_key` from the same JSON. "Setting the Chrome secrets from the JSON" below sets it without a copy and paste. The workflow also accepts the key with `\n` escapes, the quoted value copied from the JSON, or the whole JSON file. Delete the JSON file afterwards. |
| `EDGE_PRODUCT_ID` | Partner Center, Microsoft Edge, Overview, the extension, then "Product ID" under "Extension identity". It's also the GUID in the address between `microsoftedge/` and `/packages`. |
| `EDGE_CLIENT_ID` and `EDGE_API_KEY` | Partner Center, Microsoft Edge, Publish API. See "Edge API credentials" below. |
| `EXTENSION_API_KEY` | Already set: the key the production API expects. |

### Chrome service account

Google's [service account guide](https://developer.chrome.com/docs/webstore/service-accounts) has the
detail. In short:

1. In the Google Cloud console, create a project (or pick one), search for "Chrome Web Store API" and
   enable it.
2. Under IAM and admin, Service accounts, create a service account. It needs no roles.
3. On the service account's Keys tab, add a key of type JSON. The file downloads once.
4. In the Chrome Web Store developer dashboard, open Account and add the service account's email.
   A publisher can have only one.
5. Set the two `CHROME_SERVICE_ACCOUNT_*` secrets from the JSON as below, then delete the file.

### Setting the Chrome secrets from the JSON

Run these where the JSON key file is, with the GitHub CLI signed in. Each reads one field and pipes it
straight into the secret, so the key never lands in the clipboard or shell history.

Bash, with `jq`:

```bash
jq -r .client_email key.json | gh secret set CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL --repo rblackman/personal-new-tab-page
jq -r .private_key key.json | gh secret set CHROME_SERVICE_ACCOUNT_PRIVATE_KEY --repo rblackman/personal-new-tab-page
```

PowerShell:

```powershell
$key = Get-Content key.json -Raw | ConvertFrom-Json
$key.client_email | gh secret set CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL --repo rblackman/personal-new-tab-page
$key.private_key | gh secret set CHROME_SERVICE_ACCOUNT_PRIVATE_KEY --repo rblackman/personal-new-tab-page
Remove-Variable key
```

Then delete `key.json`. To check them, run the workflow by hand for `chrome` as a dry run.

### Edge API credentials

Do this after the first Edge submission, since the API only updates an existing extension.

1. In Partner Center, under Microsoft Edge, open Publish API.
2. If it offers the new experience, press Enable.
3. Press Create API credentials. It can take a few minutes. Copy the Client ID and API key into the
   two `EDGE_*` secrets. The key has an expiry date shown there; renew it on that page when a run says
   it's refused.

### First Edge submission

1. Run the CI workflow on `main` (or use a run that already passed) and download `extension-<sha>`.
   Use `extension-<version>-edge-store.zip` from it.
2. In Partner Center, open Microsoft Edge, Overview, and press Create new extension. Upload the zip.
3. **Availability:** public, all markets.
4. **Properties:** category Productivity and the privacy policy URL from "Listing" above.
5. **Store listings:** add English, paste the description from "Listing" above, and upload the 300x300
   store logo, the screenshots and the promo tile from the Store assets workflow.
6. **Submit:** paste the "Edge certification notes" below into the notes for certification, then
   publish. Review takes up to seven business days.
7. Copy the Product ID into `EDGE_PRODUCT_ID`, then set up the API credentials above.

The workflow keeps the packages it submitted as the run's `publish-<sha>` artifact.

## Edge certification notes

```text
No account or sign-in is needed. Open a new tab to see the page; the match cards fill in from the developer's API within a few seconds. Press "Add them in Options" (or open the extension's options from the extensions page) to add links, or open any website and press the extension's toolbar button to add that page. In a link's dialog, "Find on the site" asks for permission for that one site and removes it afterward. The toolbar badge shows when the next match kicks off; hover over the button for the fixture.
```

## What could slow review

- **The club's name and marks.** "Spurs" and "Tottenham Hotspur" are the club's trademarks, and the
  page and screenshots show crests from the data service. The summary, description and privacy
  policy say it's unofficial. If a reviewer still objects, the fix is a name without the club's.
- **Permission changes on the existing Chrome item.** The listed version asked for `alarms`, `storage`,
  `tabs` and the old Vercel API host. This one drops `tabs`, adds `activeTab` and `search`, moves the
  API host to `coys-api.com`, and adds optional access to every site. The new host is a new
  permission warning, so Chrome disables the extension for existing users until they accept it.
- **Optional access to every site.** Chrome can send extensions with broad host patterns to in-depth
  review, which can add days, even when the access is optional.
