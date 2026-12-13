# Saved API-Football responses

Real API-Football v3 responses for the match details tests in `lib/parseDetails.realData.test.ts`.
They were taken from responses already published, not fetched with this project's key, so they
cost no quota. Fixture responses leave out the `players` block, player photos and team colors,
which the tests don't read. Everything else is as upstream sent it.

| File | Match | What it shows |
| --- | --- | --- |
| `fixture-1035104.json` | Tottenham 2-1 Liverpool, Premier League, 30 Sep 2023 | An own goal listed under the team it counted for; a second booking sent as a yellow and a red at the same minute; subs listed player off first |
| `fixture-868224.json` | Southampton 3-3 Tottenham, Premier League, 18 Mar 2023 | A substitute who was later taken off |
| `fixture-1224148.json` | Bayern München 4-3 Holstein Kiel, Bundesliga, 1 Feb 2025 | Subs listed player on first |
| `injuries-1635656.json` | FC Porto and Napoli, Champions League, 4 Nov 2026 | `injuries?fixture=` with every row sent twice |
