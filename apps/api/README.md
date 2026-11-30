# Tottenham API

A Next.js proxy in front of API-Football that returns Tottenham's next fixtures, last result and a
shortened league table in one response, cached so the new tab page stays inside the free plan's
daily request limit.

Production: <https://tottenham-api.vercel.app>

## Local development

```bash
cp .env.example .env.local   # USE_SAMPLE_DATA=true serves the files in sampleData/
pnpm dev                      # or `pnpm dev:api` from the repo root
```

Every variable the app reads is listed in [`.env.example`](./.env.example). Set
`USE_SAMPLE_DATA=false` and add a real key only when you need live data, since each cache miss
spends requests from the daily quota.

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

If API-Football fails or the quota runs out, the last good data is served and upstream is retried
after 15 minutes. The response's `refreshAfter` tells the extension when to poll next (between 5
and 60 minutes). `GET /api/health` returns the daily quota from the last upstream response.
