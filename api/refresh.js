import { buildExport, fetchPlayers } from "../lib/export.js";
import { getKV, setKV, takeLock, freeLock } from "../lib/db.js";
import { createHash } from "node:crypto";

// Pulls the league from Sleeper and saves it. Called by a visit when the data is stale, and once a day by Vercel's cron.
// Safe to call by anyone: it never runs twice at once and at most once every 5 minutes (the commissioner code skips the wait).
const sameData = (a, b) => {
  const strip = o => { const c = { ...o, exported: null, dykBump: null }; if (c.live) c.live = { ...c.live, at: null }; return JSON.stringify(c); };
  return createHash("sha256").update(strip(a)).digest("hex") === createHash("sha256").update(strip(b)).digest("hex");
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const q = req.query || {};
  const force = q.force === "1" && !!process.env.COMMISH_CODE && q.code === process.env.COMMISH_CODE;
  try {
    const cur = await getKV("export");
    const ageMin = cur ? (Date.now() - cur.at.getTime()) / 60000 : Infinity;
    if (!force && ageMin < 5) return res.status(200).json({ ran: false, why: "fresh", ageMin: Math.round(ageMin) });
    if (!(await takeLock("lock:refresh", 120))) return res.status(200).json({ ran: false, why: "running" });
    const t0 = Date.now(), lines = [];
    try {
      // Sleeper asks that its player file be pulled sparingly: keep a trimmed copy and repull it every 12 hours.
      const players = async () => {
        const p = await getKV("players");
        if (p && Date.now() - p.at.getTime() < 12 * 3600e3) return JSON.parse(p.v);
        const fresh = await fetchPlayers();
        await setKV("players", JSON.stringify(fresh));
        return fresh;
      };
      const out = await buildExport(players, m => lines.push(m));
      const old = cur ? JSON.parse(cur.v) : null;
      const changed = !old || !sameData(old, out);
      // The Did You Know fact rotates whenever the data changes (house rule).
      out.dykBump = ((old && old.dykBump) || 40) + (changed ? 1 : 0);
      await setKV("export", JSON.stringify(out));
      return res.status(200).json({ ran: true, changed, secs: Math.round((Date.now() - t0) / 100) / 10, week: out.state.week, log: lines });
    } finally { await freeLock("lock:refresh"); }
  } catch (e) {
    return res.status(500).json({ ran: false, error: String(e && e.message || e).slice(0, 200) });
  }
}
