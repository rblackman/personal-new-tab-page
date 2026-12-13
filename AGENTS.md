# AGENTS.md

How humans and AI coding agents work in this repository. This file is authoritative for
conventions, guardrails and how to verify a change. Claude Code reads it through `CLAUDE.md`;
other agents read it directly.

---

## Orientation

- **What it is:** a personal Chrome/Edge new tab page (`apps/extension`) that shows Tottenham
  fixtures, results and the league table from a small Next.js proxy (`apps/api`) in front of
  API-Football. Response types shared by both live in `packages/api-types`. pnpm monorepo, Node 26.
- **Read next, as needed:** [`README.md`](./README.md) for setup, commands and deployment;
  [`ARCHITECTURE.md`](./ARCHITECTURE.md) for how data flows, caching and loading states.

## Commands

```bash
corepack enable && pnpm install   # setup (Node 26; `npm i -g corepack` first, Node 25+ dropped it)
pnpm ci:verify                    # what CI's Verify job runs: biome ci, tsc and tests everywhere
pnpm build                        # build both apps (the API needs apps/api/.env.local)
pnpm dev:api                      # Next.js dev server for the proxy
pnpm dev:extension                # WXT dev mode: opens Chrome with the extension and live reload
pnpm typecheck:api                # fast type check while iterating
pnpm typecheck:extension
pnpm test                         # unit tests (node --test, no extra tooling)
pnpm test:browser                 # browser checks in Chromium; setup in apps/extension/README.md
pnpm -w exec biome check --write <paths>   # format and lint specific files
```

Copy `apps/api/.env.example` to `apps/api/.env.local` before `pnpm build` or `pnpm dev:api`. It
defaults to the bundled sample data, so local work never spends the API's daily request quota.

## Definition of done

1. `pnpm ci:verify` passes, and the Store assets workflow's browser checks pass on the PR when you
   touched the extension.
2. `pnpm build` passes if you touched a route, env handling, `next.config.mjs`, `wxt.config.ts`
   (which holds the extension manifest) or an extension entrypoint.
3. Docs match the code: update `README.md`, `ARCHITECTURE.md` or this file in the same change when
   you add a command, env var, data flow or convention.
4. The commit message passes commitlint (see [Commits](#commits)).

CI is the arbiter. Never weaken a check to get green: fix the types or the code.

---

## Core rules

### One shape for the API response

- The proxy's response types come only from `@spurs-new-tab/api-types`. Never copy them into an app.
- Each type there is inferred from a Zod schema. The extension validates every response against
  `apiResponseSchema` before storing it, so the API and the schema must change together.
- A change to the response shape changes the package, and both apps must still typecheck.

### Protect the request quota

API-Football's free plan allows 100 requests a day. Anything that can call the upstream API
(new endpoints, cache changes, polling in the extension) must say how many upstream calls a day it
adds. Local development and CI use `USE_SAMPLE_DATA=true`.

- Every upstream call goes through `cachedLoad` in `apps/api/lib/cache.ts` (Vercel Runtime Cache,
  shared across instances, with stale data served and a 15 minute backoff when upstream fails).
- How long data stays fresh is decided in `apps/api/lib/schedule.ts` from the match schedule. Change
  it with tests in `schedule.test.ts`.
- Today's budget: about 10 calls on a day without a match and about 60 on a match day.
- Match details (`/api/match/[id]`) are fetched only when a dialog opens, never ahead of time.
  A finished match costs one call, then is kept for a year by the API and for good by the
  extension. A preview costs two calls, cached until kickoff. Keep it on demand.
  `/api/health` shows the quota upstream last reported and the upstream calls of the last day.
- Only one instance refreshes a stale key (a lease in `cache.ts`), and the extension adds random
  jitter to its polls. Keep both: every browser gets the same `refreshAfter`.

### Environment

- Server-only modules import `"server-only"`. Env values are read on the server, never shipped to the
  extension.
- New variables go in `apps/api/.env.example` with a safe placeholder, never a real value.

### The extension

- Built with WXT (`apps/extension/wxt.config.ts` holds the manifest). Entrypoints live in
  `src/entrypoints`: `newtab`, `options` and `background`. Imports are explicit (`imports: false`).
- Permissions stay at `alarms` and `storage` plus the API host. Adding one needs a reason in the PR.
  The one optional permission is site access for icon lookups: ask for it in a click handler before
  any `await`, and give it back with `releaseAccess` when done.
- The API host comes from `WXT_API_ORIGIN` at build time, defaulting to
  `https://coys-api.com`. Store packages (`--mode store`) always use the default. Never
  hard-code a host: `wxt.config.ts` feeds it to both the fetch URL and `host_permissions`.
- The background is a classic service worker (no `type: "module"`), bundled into one file with no
  imports. The module build failed to register in Edge. Keep it that way.
- The background service worker is the only code that calls the API. It writes `storage.local`;
  pages read storage through Jotai atoms (`src/state`) and follow `storage.onChanged`.
- Anything read from storage or the network goes through a Zod schema with a safe fallback, so bad
  data shows a message instead of a blank page.
- Each card on the new tab page sits in `CardBoundary`: a skeleton while it loads and a retry button
  if it fails. Skeleton animation stops under `prefers-reduced-motion`.
- Skeletons must take the same space as the card they stand in for. The page width is fixed in
  `layout.module.css`, so never let it depend on content.
- Settings live in `storage.sync` under `jsonData`. Never rename that key or change the manifest
  `key` without migrating, or every user loses their links. Keep the stored JSON compact: a sync
  item is capped at 8 KB.
- Link icons live in `storage.local` under `linkIcons` as 64 px PNG or WebP data URLs, keyed by the
  id from the link's address (`iconIdFor`). Never store a remote icon URL; draw it through
  `src/icons/normalizeIcon.ts`. Each icon is also shared in `storage.sync` as its own `icon.<id>`
  item, a WebP copy, within the budget in `src/icons/syncedIcons.ts` (80 KB, so the links' 8 KB
  item still fits under the 100 KB total). Only a save that changed an icon writes those items;
  never write them from anything that runs on its own, or one computer can undo another's change.
- Switched-off backgrounds live in `storage.sync` under `hiddenBackgrounds`. A new background needs
  its SVG in `public/bg`, a class in `bg.module.css` and an entry in `src/storage/backgrounds.ts`;
  then run `pnpm --filter extension bg:dark` to write its dark version to `public/bg/dark`. A test
  checks all of these match and that the dark files are current.
- The theme (System, Light or Dark) lives in `storage.sync` under `theme`. Pages call
  `startTheme()` before rendering, which sets `data-theme` on the root; never style with
  `@media (prefers-color-scheme)` alone, or the override won't apply.
- Use the tokens in `src/global.css` for color, spacing and focus; never hard-code a color in a
  component, or dark mode breaks. Check new text colors for 4.5:1 against `--surface` in both
  schemes, and keep tap targets at least 24 CSS px (WCAG 2.2 AA).
- Hide text for screen readers with the global `visually-hidden` class, and keep a decorative
  image's `alt` empty when its name is right beside it.
- The options page uses react-aria-components for its form, lists and dialog. Use its components
  rather than hand-rolled ARIA, and keep it out of the new tab page bundle.

---

## Code conventions

### TypeScript

- Strict mode with `exactOptionalPropertyTypes: true`. Do not loosen `tsconfig`.
  - An optional prop that may receive `undefined` explicitly is typed `prop?: T | undefined`.
  - Otherwise omit the key, e.g. with a conditional spread: `...(url ? { url } : {})`.
- No `any` and no non-null assertions (`!`). Prefer narrowing over `as` casts.

### Braces, always

Every `if`, `else if`, `else`, `for` and `while` body uses braces, even for one statement.

### Zod v4

Where Zod is used, write the current Zod 4 API: top-level formats (`z.url()`), `{ error: "..." }`
for messages, `z.strictObject()` and `z.looseObject()`, and two-argument `z.record()`.

### Formatting

Biome formats and lints everything (tabs, width 120). Do not add Prettier or ESLint config.
`.editorconfig` covers file types Biome does not.

### GitHub Actions

- Use `actions/checkout@v5` and `actions/setup-node@v6`, Node `26`, pnpm through Corepack, and
  `pnpm install --frozen-lockfile`. Reuse the `.github/actions/setup` composite action.
- Keep Verify before Build, and keep CI free of secrets so fork and Dependabot PRs run in full.
- Give every workflow `permissions: contents: read` by default, and pass untrusted values (PR
  titles, inputs) to scripts through `env:`, never `${{ }}` inside `run:`.

---

## Commits

Conventional Commits, enforced by commitlint (`commitlint.config.mjs`):

- Types: `build`, `add`, `feature`, `bug`, `chore`, `docs`, `refactor`, `revert`, `test`, `style`,
  `perf`, `package`.
- Lower-case subject, no trailing period, header and body lines at most 100 characters.
- Add a body that explains what changed and why.

The pre-commit hook runs Biome and `tsc` on staged files. Do not skip hooks with `--no-verify`.

---

## Guardrails

Do not, unless the person you are working for explicitly asks in this task:

- Commit `.env` files or write a secret or API key anywhere (code, docs, logs, PR text). Names only.
- Edit `pnpm-lock.yaml` by hand, or add, remove or upgrade dependencies as a side effect.
- Trigger a production deployment or publish the extension to a store.
- Edit the vendored agent skills in `.agents/skills` or `.claude/skills` (they are third-party and
  tracked in `skills-lock.json`).
- Disable lint rules, loosen `tsconfig`, skip CI steps or mark tests as skipped.
- Merge pull requests or enable auto-merge.

When unsure, choose the most explicit and safest option, and say what you assumed.

---

## Agent skills

Task-specific instructions for agents are vendored in `.agents/skills/` (mirrored to
`.claude/skills/` for Claude Code), pinned in `skills-lock.json`:

- `chrome-extension-wxt`: WXT, Manifest V3, storage, messaging and store publishing.
- `vercel-react-best-practices`: React and Next.js performance patterns.
- `web-design-guidelines`: UI, accessibility and UX review against Vercel's interface guidelines.
- `github-actions-hardening`: security review for `.github/workflows`.

For Next.js itself, read the docs bundled with the installed version in
`apps/api/node_modules/next/dist/docs/`; they replace the retired `next-best-practices` skill.

Read a skill when its task comes up; this file wins where they disagree. To restore the skills
after a fresh clone, run `npx skills experimental_install`; to update them, run
`npx skills update` and review the diff like any other dependency.
