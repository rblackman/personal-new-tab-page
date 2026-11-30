# Spurs new tab

A personal Chrome/Edge new tab page with Tottenham fixtures, results and the league table, and the
small API that feeds it.

| Path | What it is |
| --- | --- |
| [`apps/extension`](./apps/extension) | The browser extension (React, webpack) |
| [`apps/api`](./apps/api) | Next.js proxy and cache in front of API-Football, deployed on Vercel |
| [`packages/api-types`](./packages/api-types) | Response types shared by both apps |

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
| `pnpm dev:extension` | Run the extension pages in a dev server |
| `pnpm build` | Build both apps; the extension lands in `apps/extension/dist` |
| `pnpm ci:verify` | Biome plus type checks, as CI runs them |
| `pnpm lint:fix` | Format and apply safe lint fixes |

To try the extension, build it and load `apps/extension/dist` as an unpacked extension from
`chrome://extensions` or `edge://extensions` with developer mode on.

## Deployment

The API deploys to Vercel from this repository. The project settings it needs:

- Root directory `apps/api`
- Node.js version 26.x
- `ENABLE_EXPERIMENTAL_COREPACK=1`, so Vercel installs the pnpm version pinned in `package.json`
- The variables listed in `apps/api/.env.example`, with real values and `USE_SAMPLE_DATA` unset

CI builds the extension on every push and keeps the zip as a workflow artifact.

## Contributing

See [`AGENTS.md`](./AGENTS.md) for conventions, commit rules and the definition of done.
