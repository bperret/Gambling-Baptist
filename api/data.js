import { getKV } from "../lib/db.js";
import { maxAgeMinutes } from "../lib/fresh.js";

// The league data the page reads. Headers say how old it is and whether the page should ask for a refresh.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const cur = await getKV("export");
    if (!cur) { res.setHeader("x-gb-stale", "1"); return res.status(404).json({ error: "No data saved yet" }); }
    const ageMin = (Date.now() - cur.at.getTime()) / 60000;
    res.setHeader("x-gb-saved", cur.at.toISOString());
    res.setHeader("x-gb-stale", ageMin > maxAgeMinutes() ? "1" : "0");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(200).send(cur.v);
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e).slice(0, 200) });
  }
}
