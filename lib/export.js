// Server copy of the Sleeper export tool (bperret/Gambling-Baptist-, index.html).
// Builds the same league-export.json ("ffbc-sleeper-v3") the app reads. Keep the shape stable:
// the page reads it, so a change here must change the page in the same step.
// Differences from the tool: no log panel, and the big player file is cached (see players()).

export const LEAGUE_ID = "1384696142750564352";
const API = "https://api.sleeper.app/v1";

const get = async (path) => {
  const r = await fetch(API + path);
  if (!r.ok) throw new Error(path + " returned " + r.status);
  return r.json();
};
const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

async function exportSeason(leagueId, state, log) {
  const league = await get(`/league/${leagueId}`);
  const [users, rosters, winners, losers, drafts] = await Promise.all([
    get(`/league/${leagueId}/users`),
    get(`/league/${leagueId}/rosters`),
    get(`/league/${leagueId}/winners_bracket`).catch(() => []),
    get(`/league/${leagueId}/losers_bracket`).catch(() => []),
    get(`/league/${leagueId}/drafts`).catch(() => []),
  ]);
  const isCurrent = league.season === state.season && league.status !== "complete";
  let lastWeek = 18;
  if (isCurrent) {
    const scored = league.settings && league.settings.last_scored_leg;
    lastWeek = scored ? scored : Math.max(0, (state.week || 1) - 1);
  }
  const weeks = range(1, Math.max(lastWeek, 0));
  const mRes = await Promise.all(weeks.map(w => get(`/league/${leagueId}/matchups/${w}`).catch(() => [])));
  const tRes = await Promise.all(range(1, 18).map(w => get(`/league/${leagueId}/transactions/${w}`).catch(() => [])));
  const matchups = {};
  weeks.forEach((w, i) => {
    const rows = mRes[i] || [];
    if (!rows.some(r => (r.points || 0) > 0)) return;
    matchups[w] = rows.map(r => ({
      roster_id: r.roster_id, matchup_id: r.matchup_id, points: r.points,
      starters: r.starters, starters_points: r.starters_points,
      players: r.players, players_points: r.players_points,
    }));
  });
  const schedule = {};
  if (isCurrent) {
    const pws = (league.settings && league.settings.playoff_week_start) || 15;
    const future = range(lastWeek + 1, pws - 1);
    const fRes = await Promise.all(future.map(w => get(`/league/${leagueId}/matchups/${w}`).catch(() => [])));
    future.forEach((w, i) => { const rows = (fRes[i] || []).filter(r => r.matchup_id != null); if (rows.length) schedule[w] = rows.map(r => ({ roster_id: r.roster_id, matchup_id: r.matchup_id })); });
  }
  const transactions = {};
  tRes.forEach((rows, i) => {
    const done = (rows || []).filter(t => t.status === "complete");
    if (done.length) transactions[i + 1] = done.map(t => ({
      type: t.type, leg: t.leg, created: t.created, roster_ids: t.roster_ids,
      adds: t.adds, drops: t.drops, settings: t.settings || null,
      draft_picks: t.draft_picks || [], waiver_budget: t.waiver_budget || [],
    }));
  });
  let draft = null, picks = [];
  if (drafts.length) {
    const d = drafts.sort((a, b) => (b.start_time || 0) - (a.start_time || 0))[0];
    draft = { draft_id: d.draft_id, type: d.type, rounds: d.settings && d.settings.rounds, draft_order: d.draft_order || null, slot_to_roster_id: d.slot_to_roster_id || null };
    picks = (await get(`/draft/${d.draft_id}/picks`)).map(p => ({
      round: p.round, pick_no: p.pick_no, draft_slot: p.draft_slot, roster_id: p.roster_id, picked_by: p.picked_by,
      player_id: p.player_id,
      name: p.metadata ? `${p.metadata.first_name || ""} ${p.metadata.last_name || ""}`.trim() : "",
      position: p.metadata && p.metadata.position, team: p.metadata && p.metadata.team,
    }));
  }
  log(`Season ${league.season}: ${Object.keys(matchups).length} weeks, ${picks.length} picks`);
  return {
    league: {
      league_id: league.league_id, name: league.name, season: league.season, status: league.status,
      previous_league_id: league.previous_league_id, total_rosters: league.total_rosters,
      settings: {
        playoff_week_start: league.settings && league.settings.playoff_week_start,
        playoff_teams: league.settings && league.settings.playoff_teams,
        last_scored_leg: league.settings && league.settings.last_scored_leg,
        trade_deadline: league.settings && league.settings.trade_deadline,
      },
      scoring_rec: league.scoring_settings && league.scoring_settings.rec,
      scoring_settings: league.scoring_settings || null,
    },
    users: users.map(u => ({ user_id: u.user_id, display_name: u.display_name, team_name: (u.metadata && u.metadata.team_name) || "", avatar: u.avatar || null })),
    rosters: rosters.map(r => ({ roster_id: r.roster_id, owner_id: r.owner_id, co_owners: r.co_owners || null })),
    rosterPlayers: isCurrent ? rosters.flatMap(r => r.players || []) : undefined,
    matchups, schedule, winners_bracket: winners, losers_bracket: losers, draft, picks, transactions,
  };
}

// Projections and stats: not in Sleeper's documented API. Same addresses and rules as the export tool.
const POS = "&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=K&position[]=DEF";
async function getJSON(urls) {
  for (const url of urls) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch(url, { signal: ctl.signal }); clearTimeout(t);
      if (!r.ok) continue;
      const j = await r.json();
      if (j && (Array.isArray(j) ? j.length : Object.keys(j).length)) return { j, host: new URL(url).host };
    } catch (e) {}
  }
  return null;
}
const U_FIELDS = [["team", "team"], ["gp", "gp"], ["tgt", "rec_tgt"], ["rec", "rec"], ["air", "rec_air_yd"], ["att", "rush_att"], ["rz", "rush_rz_att"], ["snp", "off_snp"], ["tsnp", "tm_off_snp"], ["patt", "pass_att"], ["rectd", "rec_td"], ["rushtd", "rush_td"], ["passtd", "pass_td"], ["rzt", "rec_rz_tgt"]];
const statRows = j => Array.isArray(j) ? j.map(x => [String(x.player_id), x.stats || {}]) : Object.entries(j).map(([pid, st]) => [String(pid), st || {}]);
const scoreLine = (st, sc) => { let t = 0; for (const k in sc) { const v = st[k]; if (typeof v === "number" && typeof sc[k] === "number") t += v * sc[k]; } return Math.round(t * 100) / 100; };
async function pool(jobs, n) { const out = new Array(jobs.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; }
const projUrls = (season, w) => [`https://api.sleeper.com/projections/nfl/${season}/${w}?season_type=regular${POS}`, `https://api.sleeper.app/projections/nfl/regular/${season}/${w}`];
const statUrls = (season, w) => [`https://api.sleeper.com/stats/nfl/${season}/${w}?season_type=regular${POS}`, `https://api.sleeper.app/stats/nfl/regular/${season}/${w}`];

async function getProjections(state, cur, log) {
  if (!state || state.season_type !== "regular" || !state.week) { log("Projections skipped: not the regular season"); return null; }
  const sc = cur && cur.league.scoring_settings;
  if (!sc) { log("Projections skipped: no scoring settings"); return null; }
  const season = state.season, week = state.week;
  const rostered = {};
  Object.entries(cur.matchups).forEach(([w, rows]) => { rostered[w] = new Set(rows.flatMap(r => r.players || [])); });
  const curRost = new Set(Object.values(cur.matchups).flat().flatMap(r => r.players || []));
  (cur.rosterPlayers || []).forEach(p => curRost.add(p));
  rostered[week] = curRost;
  const weeks = range(1, week), done = Object.keys(cur.matchups).map(Number);
  const out = { season, week, source: null, scoring: "league", weeks: {}, act: {}, pts: {}, check: { n: 0, exact: 0, close: 0, worst: [] }, misses: [] };
  out.usage = { fields: U_FIELDS.map(f => f[0]), weeks: {} };
  const jobs = [];
  weeks.forEach(w => jobs.push(async () => {
    const res = await getJSON(projUrls(season, w));
    if (!res) { out.misses.push("proj w" + w); return; }
    out.source = out.source || res.host;
    const keep = rostered[w] || curRost, P = {};
    statRows(res.j).forEach(([pid, st]) => { const v = scoreLine(st, sc); if (keep.has(pid) || v !== 0) P[pid] = v; });
    out.weeks[w] = P;
  }));
  done.forEach(w => jobs.push(async () => {
    const res = await getJSON(statUrls(season, w));
    if (!res) { out.misses.push("stats w" + w); return; }
    const A = {}; statRows(res.j).forEach(([pid, st]) => { A[pid] = st; });
    const U = {};
    (Array.isArray(res.j) ? res.j : []).forEach(x => { const st = x.stats || {}; if (!(st.off_snp > 0 || st.rec_tgt > 0 || st.rush_att > 0 || st.pass_att > 0)) return; U[String(x.player_id)] = U_FIELDS.map(([k, src]) => k === "team" ? (x.team || null) : st[src] == null ? (k === "rzt" ? null : 0) : st[src]); });
    out.usage.weeks[w] = U;
    const act = {}; Object.entries(A).forEach(([pid, st]) => { const v = scoreLine(st, sc); if (v !== 0 || (rostered[w] && rostered[w].has(pid))) act[pid] = v; });
    out.act[w] = act;
    cur.matchups[w].forEach(r => Object.entries(r.players_points || {}).forEach(([pid, pts]) => {
      if (!A[pid]) return;
      const mine = scoreLine(A[pid], sc), d = Math.abs(mine - pts);
      out.check.n++; if (d < 0.01) out.check.exact++; if (d <= 0.1) out.check.close++;
      if (d >= 0.01) out.check.worst.push([+w, pid, pts, mine]);
    }));
  }));
  const pws = (cur.league.settings && cur.league.settings.playoff_week_start) || 15;
  out.future = {};
  [pws, pws + 1, pws + 2].filter(w => w > week).forEach(w => jobs.push(async () => {
    const res = await getJSON(projUrls(season, w));
    if (!res) { out.misses.push("proj w" + w + " (playoffs)"); return; }
    const F = {}; statRows(res.j).forEach(([pid, st]) => { if (!curRost.has(pid)) return; const v = scoreLine(st, sc); if (v > 0) F[pid] = v; });
    out.future[w] = F;
  }));
  jobs.push(async () => {
    const res = await getJSON(projUrls(season, week));
    if (!res || !Array.isArray(res.j)) return;
    const G = {};
    res.j.forEach(x => { if (x && x.team && x.opponent && !G[x.team]) G[x.team] = { opp: x.opponent, date: x.date || null, game: x.game_id || null }; });
    out.games = G;
  });
  await pool(jobs, 6);
  out.check.worst = out.check.worst.sort((a, b) => Math.abs(b[2] - b[3]) - Math.abs(a[2] - a[3])).slice(0, 25);
  out.pts = out.weeks[week] || {};
  log(`Projections: ${Object.keys(out.weeks).length} weeks; scoring check ${out.check.exact}/${out.check.n}`);
  return Object.keys(out.weeks).length ? out : null;
}

async function getLive(state, cur, games, log) {
  if (!state || state.season_type !== "regular" || !state.week || !cur) return null;
  const season = state.season, week = state.week;
  const rows = await get(`/league/${cur.league.league_id}/matchups/${week}`).catch(() => []);
  if (!rows.length) return null;
  const res = await getJSON(statUrls(season, week));
  const played = new Set(), pteam = {};
  if (res && Array.isArray(res.j)) res.j.forEach(x => { const s = x.stats || {}; if (x.team && (s.gp > 0 || s.off_snp > 0 || s.def_snp > 0 || s.st_snp > 0)) played.add(x.team); if (x.team) pteam[String(x.player_id)] = x.team; });
  const G = games || {}, teams = {};
  Object.entries(G).forEach(([t, g]) => { teams[t] = { opp: g.opp, date: g.date, left: res ? !played.has(t) : null }; });
  const live = {
    week, at: new Date().toISOString(), statsOk: !!res,
    rows: rows.map(r => ({ roster_id: r.roster_id, matchup_id: r.matchup_id, points: r.points, starters: r.starters, starters_points: r.starters_points, players: r.players, players_points: r.players_points })),
    teams, pteam: {},
  };
  live.rows.forEach(r => (r.players || []).forEach(p => { if (pteam[p]) live.pteam[p] = pteam[p]; }));
  log(`Live week ${week}: ${live.rows.length} lineups`);
  return live;
}

// Build the whole export. players(): returns Sleeper's player file, trimmed and cached by the caller.
export async function buildExport(players, log = () => {}) {
  const state = await get("/state/nfl");
  const seasons = [];
  let id = LEAGUE_ID; const seen = new Set();
  while (id && id !== "0" && !seen.has(id) && seasons.length < 15) {
    seen.add(id);
    const s = await exportSeason(id, state, log);
    seasons.push(s);
    id = s.league.previous_league_id;
  }
  const cur = seasons.find(s => String(s.league.season) === String(state.season));
  const projections = await getProjections(state, cur, log);
  const live = await getLive(state, cur, projections && projections.games, log).catch(() => null);
  const want = new Set();
  if (projections) [projections.weeks, projections.act, projections.usage ? projections.usage.weeks : {}].forEach(m => Object.values(m).forEach(W => Object.keys(W).forEach(p => want.add(p))));
  for (const s of seasons) {
    for (const rows of Object.values(s.matchups)) for (const r of rows) (r.players || []).forEach(p => want.add(p));
    for (const rows of Object.values(s.transactions)) for (const t of rows) { Object.keys(t.adds || {}).forEach(p => want.add(p)); Object.keys(t.drops || {}).forEach(p => want.add(p)); }
    s.picks.forEach(p => want.add(p.player_id));
    if (live && s === cur) live.rows.forEach(r => (r.players || []).forEach(p => want.add(p)));
    (s.rosterPlayers || []).forEach(p => want.add(p));
  }
  const all = await players();
  const out_players = {}, injuries = {};
  want.forEach(pid => {
    const p = all[pid];
    if (!p) return;
    out_players[pid] = [p[0], p[1], p[2]];
    if (p[3]) injuries[pid] = { s: p[3], pr: p[4] || null };
  });
  seasons.forEach(s => { delete s.rosterPlayers; });
  return { format: "ffbc-sleeper-v3", exported: new Date().toISOString(), state: { season: state.season, week: state.week, season_type: state.season_type }, seasons, players: out_players, injuries, projections, live };
}

// Sleeper's full player file, trimmed to [name, position, team, injury status, practice].
export async function fetchPlayers() {
  const all = await get("/players/nfl");
  const t = {};
  for (const [pid, p] of Object.entries(all)) {
    if (!p) continue;
    const name = p.full_name || `${p.first_name || ""} ${p.last_name || ""}`.trim() || pid;
    t[pid] = [name, p.position || (p.fantasy_positions && p.fantasy_positions[0]) || "", p.team || "", p.injury_status || null, p.practice_participation || null];
  }
  return t;
}
