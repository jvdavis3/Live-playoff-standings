import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const LEAGUE_ID = process.env.ESPN_LEAGUE_ID || "272480";
const SEASON = process.env.ESPN_SEASON || "2026";
const BASE = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${SEASON}/segments/0/leagues/${LEAGUE_ID}`;

export async function GET() {
  try {
    const url = `${BASE}?view=mTeam&view=mStandings&view=mMatchupScore&view=mStatus&view=mSettings`;
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 ESPN-Playoff-Tracker" },
      cache: "no-store"
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `ESPN returned HTTP ${response.status}. Confirm the league is public and try again.` },
        { status: response.status }
      );
    }

    const data = await response.json();
    const teams = Array.isArray(data.teams) ? data.teams : [];
    const schedule = Array.isArray(data.schedule) ? data.schedule : [];
    const status = data.status || {};
    const settings = data.settings || {};

    if (!teams.length) {
      return NextResponse.json({ error: "ESPN responded, but no team data was present. Check the league ID and season." }, { status: 502 });
    }

    const schedulePeriods = schedule.map((m: any) => Number(m.matchupPeriodId)).filter((n: number) => Number.isFinite(n));
    const detectedPeriod = status.currentMatchupPeriod ?? (schedulePeriods.length ? Math.max(...schedulePeriods) : status.currentScoringPeriod ?? null);

    return NextResponse.json({
      leagueId: LEAGUE_ID,
      season: SEASON,
      fetchedAt: new Date().toISOString(),
      currentMatchupPeriod: detectedPeriod,
      currentScoringPeriod: status.currentScoringPeriod ?? null,
      teams,
      schedule,
      status,
      settings: {
        name: settings.name || "ESPN Fantasy Football",
        playoffTeamCount: settings.playoffTeamCount ?? null,
        playoffSeeding: settings.playoffSeeding ?? null
      }
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error while contacting ESPN." },
      { status: 500 }
    );
  }
}
