import { getKV, setKV, db } from "../lib/db.js";

// The Prophecy (Dec 18, 2026): a straight-up pick contest on the fantasy playoffs.
// Championship Prophecy: the toilet bowl teams (Minor Prophets) pick the playoff games. Winner: Prophet of the Crown.
// Toilet Bowl Prophecy: the playoff teams (Major Prophets) pick the toilet bowl games, picking who sinks. Winner: Prophet of the Lid.
// Results come from Sleeper's brackets: "w" is the team that moves on. In the toilet bowl that is the scoreboard loser.
// Sides are fixed when first seen. Picks lock at the first NFL kickoff of each week; the commissioner code skips a lock.

const WEEKS = {
  15: { round: "Wild Card", r: 1, pts: 1, open: null, lock: "2026-12-19T22:00:00Z" },        // Sat Dec 19, Seahawks at Eagles, 4 PM CT
  16: { round: "Semis", r: 2, pts: 2, open: "2026-12-22T06:00:00Z", lock: "2026-12-25T01:15:00Z" },  // opens Tue; Thu Dec 24 Texans at Eagles 7:15 PM CT
  17: { round: "Finals", r: 3, pts: 3, open: "2026-12-29T06:00:00Z", lock: "2027-01-01T01:15:00Z" }, // opens Tue; Thu Dec 31 Ravens at Bengals 7:15 PM CT
};
const CONTESTS = { crown: "winners_bracket", lid: "losers_bracket" };

const gamesOf = (bracket, r) => (bracket || []).filter(m => m.r === r && (m.p == null || (r === 3 && m.p === 1))).sort((a, b) => a.m - b.m);
const sideOf = bracket => {
  const s = new Set();
  (bracket || []).forEach(m => { if (m.r === 1) { if (m.t1) s.add(m.t1); if (m.t2) s.add(m.t2); } if (m.r === 2 && !m.p && m.t1 && !m.t1_from) s.add(m.t1); });
  return [...s];
};

async function load(season) {
  const ex = await getKV("export");
  if (!ex) throw new Error("League data is not loaded yet");
  const data = JSON.parse(ex.v);
  const cur = data.seasons.find(s => String(s.league.season) === String(season || data.state.season)) || data.seasons[0];
  const yr = String(cur.league.season);
  const cfgRow = await getKV(`proph:${yr}:cfg`);
  const cfg = cfgRow ? JSON.parse(cfgRow.v) : { weeks: {} };
  // Fix the sides the first time both brackets show six teams
  let sidesRow = await getKV(`proph:${yr}:sides`), sides = sidesRow ? JSON.parse(sidesRow.v) : null;
  if (!sides) {
    const po = sideOf(cur.winners_bracket), tb = sideOf(cur.losers_bracket);
    if (po.length === 6 && tb.length === 6) { sides = { playoff: po, toilet: tb }; await setKV(`proph:${yr}:sides`, JSON.stringify(sides)); }
  }
  return { data, cur, yr, cfg, sides };
}

function weekInfo(w, ctx, now) {
  const base = WEEKS[w], over = (ctx.cfg.weeks && ctx.cfg.weeks[w]) || {};
  const lock = over.lock || base.lock, open = over.open !== undefined ? over.open : base.open;
  const contests = {};
  for (const [c, key] of Object.entries(CONTESTS)) {
    const games = gamesOf(ctx.cur[key], base.r).map(m => ({ m: m.m, t1: m.t1 || null, t2: m.t2 || null, w: m.w || null }));
    const tb = over.tb && over.tb[c] && games.some(g => g.m === over.tb[c]) ? over.tb[c] : (games[0] ? games[0].m : null);
    contests[c] = { games, tb };
  }
  return { w, round: base.round, pts: base.pts, open, lock, isOpen: !open || now >= new Date(open), locked: now >= new Date(lock), contests };
}

// Points per roster for a week (final if Sleeper has scored it, else the live rows), and Sleeper's projection for the starters
function weekScores(ctx, w) {
  const rows = ctx.cur.matchups[w] || (ctx.data.live && ctx.data.live.week === w ? ctx.data.live.rows : []) || [];
  const P = (ctx.data.projections && ctx.data.projections.weeks && ctx.data.projections.weeks[w]) || {};
  const pts = {}, proj = {};
  rows.forEach(r => { pts[r.roster_id] = r.points || 0; proj[r.roster_id] = Math.round((r.starters || []).reduce((t, p) => t + (P[p] || 0), 0) * 100) / 100; });
  return { pts, proj };
}

async function entries(yr) {
  const s = await db();
  const rows = await s`select k, v from kv where k like ${"proph:" + yr + ":e:%"}`;
  const out = {};
  rows.forEach(r => { const [, , , w, uid] = r.k.split(":"); (out[w] = out[w] || {})[uid] = JSON.parse(r.v); });
  return out;
}

function standings(ctx, weeks, all, uidOf) {
  const res = {};
  for (const c of Object.keys(CONTESTS)) {
    const pickers = (c === "crown" ? ctx.sides.toilet : ctx.sides.playoff).map(uidOf).filter(Boolean);
    res[c] = pickers.map(uid => {
      const row = { uid, total: 0, correct: 0, miss: 0, basiled: 0, byWeek: {} };
      weeks.forEach(W => {
        if (!W.locked) return;
        const e = (all[W.w] || {})[uid], C = W.contests[c], sc = weekScores(ctx, W.w);
        let p = 0;
        C.games.forEach(g => {
          if (!g.w || !e || !e.picks) return;
          const pick = e.picks[g.m];
          if (pick === g.w) {
            p += W.pts; row.correct++;
            const other = pick === g.t1 ? g.t2 : g.t1, a = sc.proj[pick], b = sc.proj[other];
            if (a != null && b != null && (c === "crown" ? a < b : a > b)) row.basiled++;
          }
        });
        const tg = C.games.find(g => g.m === C.tb);
        if (tg && tg.w) {
          const g1 = e && e.tb ? +e.tb[0] || 0 : 0, g2 = e && e.tb ? +e.tb[1] || 0 : 0;
          row.miss += Math.round((Math.abs(g1 - (sc.pts[tg.t1] || 0)) + Math.abs(g2 - (sc.pts[tg.t2] || 0))) * 100) / 100;
        }
        row.byWeek[W.w] = p; row.total += p;
      });
      row.miss = Math.round(row.miss * 100) / 100;
      return row;
    }).sort((a, b) => b.total - a.total || a.miss - b.miss);
  }
  return res;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const now = new Date();
    const ctx = await load();
    const uidOf = rid => { const r = ctx.cur.rosters.find(x => x.roster_id === rid); return r ? r.owner_id : null; };
    const ridOf = uid => { const r = ctx.cur.rosters.find(x => x.owner_id === uid); return r ? r.roster_id : null; };
    const isCommish = code => !!process.env.COMMISH_CODE && code === process.env.COMMISH_CODE;
    if (!ctx.sides) return res.status(200).json({ ready: false, why: "The brackets are not set in Sleeper yet." });
    const contestFor = uid => { const rid = ridOf(uid); return ctx.sides.toilet.includes(rid) ? "crown" : ctx.sides.playoff.includes(rid) ? "lid" : null; };

    if (req.method === "POST") {
      const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const boss = isCommish(b.code);
      if (b.action === "check") return res.status(200).json({ ok: boss });
      const w = Number(b.week); if (!WEEKS[w]) return res.status(400).json({ error: "No such week." });
      if (b.action === "tb") {
        if (!boss) return res.status(403).json({ error: "Commissioner code needed." });
        const cfg = ctx.cfg; cfg.weeks = cfg.weeks || {}; cfg.weeks[w] = cfg.weeks[w] || {}; cfg.weeks[w].tb = { ...(cfg.weeks[w].tb || {}), [b.contest]: Number(b.m) };
        await setKV(`proph:${ctx.yr}:cfg`, JSON.stringify(cfg));
        return res.status(200).json({ ok: true });
      }
      const W = weekInfo(w, ctx, now);
      if (!boss && !W.isOpen) return res.status(423).json({ error: `${W.round} picks are not open yet.` });
      if (!boss && W.locked) return res.status(423).json({ error: `${W.round} picks are locked.` });
      const uid = String(b.me || ""), c = contestFor(uid);
      if (!c) return res.status(400).json({ error: "Pick your name first. Only league members in the playoffs or the toilet bowl make picks." });
      const C = W.contests[c], picks = {};
      for (const g of C.games) {
        if (!g.t1 || !g.t2) return res.status(400).json({ error: "This week's matchups are not set yet." });
        const p = Number((b.picks || {})[g.m]);
        if (p !== g.t1 && p !== g.t2) return res.status(400).json({ error: "Pick a team in every game." });
        picks[g.m] = p;
      }
      const tb = Array.isArray(b.tb) ? b.tb.map(Number) : null;
      if (!tb || tb.length !== 2 || tb.some(n => !Number.isFinite(n) || n < 0 || n > 400)) return res.status(400).json({ error: "Enter a score for both teams in the tiebreaker game." });
      { const g = C.games.find(x => x.m === C.tb);
        if (g) { const mine = picks[g.m] === g.t1 ? tb[0] : tb[1], other = picks[g.m] === g.t1 ? tb[1] : tb[0];
          if (mine === other) return res.status(400).json({ error: "Your tiebreaker scores are tied. Make one team score more." });
          if (c === "lid" && mine > other) return res.status(400).json({ error: "Your tiebreaker doesn't match your pick: the team you picked to sink needs the lower score." });
          if (c === "crown" && mine < other) return res.status(400).json({ error: "Your tiebreaker doesn't match your pick: the team you picked to win needs the higher score." }); } }
      await setKV(`proph:${ctx.yr}:e:${w}:${uid}`, JSON.stringify({ picks, tb, at: now.toISOString(), by: boss && b.asCommish ? "commish" : "self" }));
      return res.status(200).json({ ok: true });
    }

    const me = req.query && req.query.me ? String(req.query.me) : null;
    const weeks = Object.keys(WEEKS).map(Number).map(w => weekInfo(w, ctx, now));
    const all = await entries(ctx.yr);
    const out = {
      ready: true, season: ctx.yr, now: now.toISOString(),
      rosters: Object.fromEntries(ctx.cur.rosters.map(r => [r.roster_id, r.owner_id])),
      sides: { crown: ctx.sides.toilet.map(uidOf), lid: ctx.sides.playoff.map(uidOf) },
      weeks: weeks.map(W => {
        const E = all[W.w] || {}, sc = weekScores(ctx, W.w);
        return { ...W, scores: sc.pts, proj: sc.proj, in: Object.keys(E), entries: W.locked ? E : undefined };
      }),
      mine: me ? Object.fromEntries(weeks.map(W => [W.w, (all[W.w] || {})[me] || null])) : null,
      myContest: me ? contestFor(me) : null,
      standings: standings(ctx, weeks, all, uidOf),
    };
    return res.status(200).json(out);
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e).slice(0, 200) });
  }
}
