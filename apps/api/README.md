# Tottenham API

A Next.js proxy in front of API-Football that returns Tottenham's next fixtures, last result and a
shortened league table in one response, cached so the new tab page stays inside the free plan's
daily request limit.

Production: <https://coys-api.com>

The extension's privacy policy lives at `/privacy` (`app/privacy/page.tsx`), and the store listings
link to it. Update it when the extension starts storing or sending something new.

## Local development

```bash
cp .env.example .env.local   # USE_SAMPLE_DATA=true serves the files in sampleData/
pnpm dev                      # or `pnpm dev:api` from the repo root
```

Every variable the app reads is listed in [`.env.example`](./.env.example). Set
`USE_SAMPLE_DATA=false` and add a real key only when you need live data, since each cache miss
spends requests from the daily quota.

## API keys

`/api/fixtures` and `/api/match/[id]` need an `X-ApiKey` header that matches `API_KEY` (skipped
under `pnpm dev`). The extension ships that value, so anyone with the package can read it: it keeps
casual traffic off the API and nothing more. The API-Football key, `THIRD_PARTY_API_KEY`, never
leaves the server.

`API_KEY` takes several keys separated by commas, so a rotation doesn't cut off installs that
still send the old one:

1. Make a new key, for example with `openssl rand -base64 32`.
2. In Vercel, set `API_KEY` to `new,old` and redeploy.
3. Build and publish the extension with `WXT_API_KEY=new` (the repo's `EXTENSION_API_KEY` secret
   for CI packages).
4. Once the stores have updated everyone, set `API_KEY` to `new` and redeploy.

Rotating `THIRD_PARTY_API_KEY` needs only steps 1 and 2 on the API-Football side: make a new key
there, set it in Vercel, redeploy, then revoke the old one.

## Layout

Server code lives in `lib/`, not `api/`: Vercel turns every file in a root `api/` folder into its
own serverless function, and the Hobby plan allows 12 per deployment.

## Caching and the request quota

Each refresh costs two upstream requests: every fixture of the season in one call, plus the league
table. Results are kept in Vercel's Runtime Cache, shared by every function instance, for as long as
the match schedule says nothing will change:

- During a match, fixtures refresh every 5 minutes and the table every 30.
- For a few hours after full time, both refresh every 30 minutes.
- Otherwise both wait until the next kick-off, up to `REVALIDATE` seconds (6 hours by default).

When cached data goes stale, only one function instance refreshes it: it claims a short lease in
the Runtime Cache, and instances that lose the claim wait up to a few seconds for its result instead
of calling upstream themselves. The claim re-reads the data, so an instance that lost a race doesn't
refresh what another just saved. Each request has a 7 second budget for upstream calls and waits
(`lib/deadline.ts`), and each call times out after at most 6 seconds, so a hung request still leaves
time inside the function's 10 second limit to fall back to stale data and save the backoff.

If API-Football fails or the quota runs out, the last good data is served and upstream is retried
after 15 minutes. The response's `refreshAfter` tells the extension when to poll next (between 5
and 60 minutes, plus up to 2 minutes at random so browsers don't poll in step).

`GET /api/health` returns the quota from the last upstream response and the upstream calls this API
made in the last 24 hours (a count, a count by path, and the newest 20). RapidAPI's quota window
doesn't start at midnight UTC, and it counts every app on the same subscription, so if `remaining`
falls faster than `calls.last24Hours` explains, something else is using the subscription.

## Match details

`GET /api/match/[id]` (same `X-ApiKey` header) returns one match's details, and only for an id in
the cached team fixtures, so it can't be used to spend quota on other matches. The extension calls
it only when a dialog opens.

- A match that has kicked off returns `kind: "result"`: goals, cards, substitutions, key stats,
  lineups and player ratings, from one `fixtures?id=` call. It refreshes every 5 minutes while
  live and every 30 for six hours after full time, then is kept for a year, since a settled match
  never changes.
- A match to come returns `kind: "preview"`: the last five meetings (`fixtures/headtohead`, kept
  until kickoff, at most 7 days) and team news (`injuries?fixture=`, at most 12 hours).

Responses: 400 for an id that isn't a number, 404 for a match not in the team's fixtures, and 503
with `Retry-After` when upstream fails and nothing is cached.
