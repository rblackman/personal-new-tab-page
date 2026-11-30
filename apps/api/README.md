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
