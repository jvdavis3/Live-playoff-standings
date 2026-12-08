# ESPN Fantasy Football Playoff Race

A Next.js app for public ESPN Fantasy Football league **272480**, season **2026**. It retrieves ESPN team records, PF and matchup scores through a server-side route and refreshes the browser every 60 seconds.

## Deploy to Vercel

1. Create a GitHub repository and upload the contents of this folder.
2. In Vercel, choose **Add New → Project** and import the repository.
3. In Project → Settings → Environment Variables, add:
   - `ESPN_LEAGUE_ID` = `272480`
   - `ESPN_SEASON` = `2026`
4. Deploy. No ESPN password, cookies or API key are needed for a public league.
5. Open the Vercel URL. The app will call `/api/league` server-side and refresh every 60 seconds.

## Run locally

Requires Node.js 18+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Notes / validation

- ESPN's fantasy API is unofficial/undocumented and may change.
- The app uses the ESPN team and matchup views through a Next.js server route to avoid browser CORS restrictions.
- The race includes the eight named playoff-eligible teams supplied for this league; if ESPN's team display names differ materially, the app falls back to all league teams rather than silently showing fewer than eight.
- Current matchup period is taken from ESPN status. If ESPN omits it, the app falls back to the latest returned schedule period.
- The what-if simulator is a local display-only simulation. It does not change ESPN scores.
- Confirm the season, league privacy setting, and actual ESPN standings after deployment. ESPN's API is community-documented and not an official supported developer API.
