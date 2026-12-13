# Spurs new tab

A personal Chrome/Edge new tab page with Tottenham fixtures, results and the league table, and the
small API that feeds it.

| Path | What it is |
| --- | --- |
| [`apps/extension`](./apps/extension) | The browser extension (WXT, React 19, Jotai) |
| [`apps/api`](./apps/api) | Next.js proxy and cache in front of API-Football, deployed on Vercel |
| [`packages/api-types`](./packages/api-types) | Zod schemas and types for the API response, shared by both apps |

[`ARCHITECTURE.md`](./ARCHITECTURE.md) explains how match data flows from API-Football to the page.

## Setup

Node 26 and pnpm through Corepack. Node 25 and later no longer bundle Corepack, so install it first.

```bash
npm install --global corepack
corepack enable
pnpm install
cp apps/api/.env.example apps/api/.env.local   # sample data, no API key needed
```

## Commands

| Command | Does |
| --- | --- |
| `pnpm dev:api` | Run the API locally |
| `pnpm dev:extension` | Run the extension in a fresh Chrome profile with live reload |
| `pnpm build` | Build both apps; the extension lands in `apps/extension/.output/chrome-mv3` |
| `pnpm ci:verify` | Biome, type checks and unit tests, as CI runs them |
| `pnpm test:browser` | The extension's browser checks in Chromium; needs the setup in `apps/extension/README.md` |
| `pnpm lint:fix` | Format and apply safe lint fixes |

To try the extension, build it and load `apps/extension/.output/chrome-mv3` as an unpacked extension
from `chrome://extensions` or `edge://extensions` with developer mode on.

The extension calls `https://coys-api.com` by default. To build against another host,
copy `apps/extension/.env.example` to `apps/extension/.env.local` and set `WXT_API_ORIGIN`. Store
packages always use the default host.

## Deployment

The API deploys to Vercel from this repository. The project settings it needs:

- Root directory `apps/api`
- Node.js version 26.x
- `ENABLE_EXPERIMENTAL_COREPACK=1`, so Vercel installs the pnpm version pinned in `package.json`
- The variables listed in `apps/api/.env.example`, with real values and `USE_SAMPLE_DATA` unset

CI builds the extension on every push and keeps the Chrome and Edge zips as a workflow artifact.
The Publish extension workflow submits them to the stores when you publish a GitHub release, with
the version taken from its tag, and can be started by hand for a dry run; see `apps/extension/STORE.md`.

## Contributing

See [`AGENTS.md`](./AGENTS.md) for conventions, commit rules and the definition of done.
