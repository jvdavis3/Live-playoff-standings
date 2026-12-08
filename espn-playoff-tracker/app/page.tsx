 "use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type ESPNRecord = { wins?: number; losses?: number; ties?: number };
type ESPNTeam = {
  id: number; name?: string; location?: string; nickname?: string;
  abbrev?: string; points?: number; pointsFor?: number;
  record?: { overall?: ESPNRecord; home?: ESPNRecord; away?: ESPNRecord };
  valuesByStat?: Record<string, number>;
};
type Side = { teamId?: number; totalPoints?: number; totalProjectedPointsLive?: number; totalPointsLive?: number };
type Matchup = { id: number; matchupPeriodId?: number; home?: Side; away?: Side; winner?: string; playoffTierType?: string };
type LeaguePayload = {
  leagueId: string; season: string; fetchedAt: string;
  currentMatchupPeriod: number | null; currentScoringPeriod: number | null;
  teams: ESPNTeam[]; schedule: Matchup[]; error?: string;
};

const playoffNames = [
  "Catalina Breeze",
  "Golden Bath your (Mc)Bride",
  "Yesac",
  "Macho Man Randy Savage",
  "Dang Ol' Fantasy Team",
  "Chad Morris Sucks",
  "Somali Pirates",
  "Immaculate Concepcion"
];

function teamName(t: ESPNTeam) {
  return t.name || [t.location, t.nickname].filter(Boolean).join(" ") || t.abbrev || `Team ${t.id}`;
}
function record(t: ESPNTeam) {
  const r = t.record?.overall || {};
  return { wins: Number(r.wins || 0), losses: Number(r.losses || 0), ties: Number(r.ties || 0) };
}
function pf(t: ESPNTeam) {
  return Number(t.pointsFor ?? t.points ?? t.valuesByStat?.["0"] ?? 0);
}
function score(s?: Side) {
  return Number(s?.totalPointsLive ?? s?.totalPoints ?? 0);
}
function fmt(n: number) { return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

export default function Home() {
  const [data, setData] = useState<LeaguePayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [manual, setManual] = useState<Record<string, [string, string]>>({});
  const [simMode, setSimMode] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/league", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
      setData(json);
      setError("");
      setLastUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load ESPN data");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [refresh]);

  const playoffTeams = useMemo(() => {
    if (!data) return [];
    const eligible = data.teams.filter(t => playoffNames.some(n => teamName(t).toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(teamName(t).toLowerCase())));
    return eligible.length === 8 ? eligible : data.teams;
  }, [data]);

  const period = data?.currentMatchupPeriod ?? data?.currentScoringPeriod;
  const weekGames = useMemo(() => {
    if (!data) return [];
    const candidates = data.schedule.filter(m => period == null || m.matchupPeriodId === period);
    return candidates.length ? candidates : data.schedule.slice(-6);
  }, [data, period]);

  const standings = useMemo(() => {
    if (!data) return [];
    const teamsById = new Map(data.teams.map(t => [t.id, t]));
    const adjustments = new Map<number, { deltaWins: number; deltaLosses: number; points: number }>();
    const get = (id: number) => adjustments.get(id) || { deltaWins: 0, deltaLosses: 0, points: 0 };
    if (simMode) {
      weekGames.forEach(m => {
        if (!m.home?.teamId || !m.away?.teamId) return;
        const home = teamsById.get(m.home.teamId), away = teamsById.get(m.away.teamId);
        if (!home || !away) return;
        const key = String(m.id);
        const override = manual[key];
        const hs = override ? Number(override[0]) : score(m.home);
        const as = override ? Number(override[1]) : score(m.away);
        [home.id, away.id].forEach(id => {
          const prev = get(id); adjustments.set(id, { ...prev, points: 0 });
        });
        if (hs > as) {
          const h = get(home.id); adjustments.set(home.id, { ...h, deltaWins: h.deltaWins + 1 });
          const a = get(away.id); adjustments.set(away.id, { ...a, deltaLosses: a.deltaLosses + 1 });
        } else if (as > hs) {
          const a = get(away.id); adjustments.set(away.id, { ...a, deltaWins: a.deltaWins + 1 });
          const h = get(home.id); adjustments.set(home.id, { ...h, deltaLosses: h.deltaLosses + 1 });
        }
      });
    }
    const currentWeekPoints = new Map<number, number>();
    weekGames.forEach(m => {
      if (m.home?.teamId) currentWeekPoints.set(m.home.teamId, score(m.home));
      if (m.away?.teamId) currentWeekPoints.set(m.away.teamId, score(m.away));
    });
    return playoffTeams.map(t => {
      const r = record(t), a = get(t.id);
      const weekly = currentWeekPoints.get(t.id) || 0;
      return { id: t.id, name: teamName(t), wins: r.wins + a.deltaWins, losses: r.losses + a.deltaLosses,
        pf: pf(t) + weekly, totalWins: r.wins + a.deltaWins };
    }).sort((a,b) => b.wins-a.wins || b.pf-a.pf || a.name.localeCompare(b.name));
  }, [data, playoffTeams, simMode, weekGames, manual]);

  const games = useMemo(() => {
    if (!data) return [];
    const byId = new Map(data.teams.map(t => [t.id, t]));
    return weekGames.map(m => {
      const key = String(m.id), override = manual[key];
      return {
        id: m.id, period: m.matchupPeriodId,
        home: byId.get(m.home?.teamId || -1), away: byId.get(m.away?.teamId || -1),
        homeScore: override ? Number(override[0]) : score(m.home),
        awayScore: override ? Number(override[1]) : score(m.away),
        homeLiveProjection: m.home?.totalProjectedPointsLive,
        awayLiveProjection: m.away?.totalProjectedPointsLive,
        winner: m.winner
      };
    });
  }, [data, weekGames, manual]);

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><div className="brand-mark">🏈</div><div><div className="eyebrow">FANTASY FOOTBALL · 2026</div><h1>Playoff Race</h1></div></div>
        <div className="top-actions"><span className={`status ${error ? "bad" : data ? "good" : ""}`}><i />{error ? "Connection issue" : data ? "ESPN connected" : "Connecting"}</span><button className="refresh" onClick={refresh}>↻ Refresh</button></div>
      </header>

      {error && <div className="alert"><strong>ESPN connection error:</strong> {error}<p>Confirm league 272480 is public and the 2026 season is correct. The app retries every 60 seconds.</p></div>}
      {loading && !data ? <div className="loading">Connecting to ESPN league 272480…</div> : data && <>
        <section className="hero">
          <div><div className="eyebrow">LEAGUE {data.leagueId}</div><h2>Eight teams. Four playoff spots.</h2><p>Ranked by overall record, then points for (PF).</p></div>
          <div className="hero-meta"><span className="live-dot" /> AUTO-REFRESH · 60 SEC</div>
        </section>

        <section className="stats">
          <div className="stat-card"><span>PLAYOFF SPOTS</span><strong>4</strong><small>Top four qualify</small></div>
          <div className="stat-card"><span>TEAMS IN RACE</span><strong>{standings.length}</strong><small>Eligible teams</small></div>
          <div className="stat-card"><span>CURRENT WEEK</span><strong>{period ?? "—"}</strong><small>ESPN matchup period</small></div>
          <div className="stat-card"><span>LAST UPDATED</span><strong>{lastUpdated ? lastUpdated.toLocaleTimeString([], {hour:"numeric",minute:"2-digit",second:"2-digit"}) : "—"}</strong><small>{lastUpdated ? "Your local time" : "Waiting for data"}</small></div>
        </section>

        <section className="panel">
          <div className="section-head"><div><div className="eyebrow">THE RACE</div><h3>Playoff standings</h3></div><span className="pill">TOP 4 IN</span></div>
          <div className="table-wrap"><table><thead><tr><th>#</th><th>TEAM</th><th>RECORD</th><th>PF</th><th>STATUS</th></tr></thead>
            <tbody>{standings.map((t,i)=><tr key={t.id} className={i===3?"cutline":""}><td className="rank">{i+1}</td><td className="team-cell">{t.name}</td><td className="record">{t.wins}-{t.losses}</td><td className="points">{fmt(t.pf)}</td><td><span className={`tag ${i<4?"in":"out"}`}>{i<4?"IN":"OUT"}</span></td></tr>)}</tbody>
          </table></div>
          <div className="cutline-note"><span /> PLAYOFF CUTLINE — 4TH PLACE</div>
          <p className="fineprint">ESPN regular-season record and PF. Ties in record are ordered by PF.</p>
        </section>

        <section className="panel">
          <div className="section-head"><div><div className="eyebrow">WEEK {period ?? ""}</div><h3>Matchups</h3></div><button className={`sim-toggle ${simMode?"active":""}`} onClick={()=>setSimMode(v=>!v)}>{simMode?"Exit simulator":"What-if simulator"}</button></div>
          {simMode && <div className="sim-note">Edit matchup scores below. Standings update immediately. Simulation changes are local and do not alter ESPN.</div>}
          <div className="matchups">{games.map(g=><article className="matchup" key={g.id}>
            <div className="matchup-team"><div className="team-name">{g.away ? teamName(g.away) : "Unknown team"}</div>{simMode?<input type="number" step="0.01" value={manual[String(g.id)]?.[1] ?? String(g.awayScore)} onChange={e=>setManual(v=>({...v,[String(g.id)]:[v[String(g.id)]?.[0] ?? String(g.homeScore),e.target.value]}))}/>:<strong>{fmt(g.awayScore)}</strong>}</div>
            <div className="versus">AT</div>
            <div className="matchup-team home"><div className="team-name">{g.home ? teamName(g.home) : "Unknown team"}</div>{simMode?<input type="number" step="0.01" value={manual[String(g.id)]?.[0] ?? String(g.homeScore)} onChange={e=>setManual(v=>({...v,[String(g.id)]:[e.target.value,v[String(g.id)]?.[1] ?? String(g.awayScore)]}))}/>:<strong>{fmt(g.homeScore)}</strong>}</div>
          </article>)}</div>
          {!games.length && <div className="empty">No matchups found for the current ESPN matchup period.</div>}
        </section>

        <footer><span>Data source: ESPN Fantasy Football public league API</span><span>Updated {lastUpdated?.toLocaleString() ?? "—"}</span></footer>
      </>}
    </main>
  );
}
