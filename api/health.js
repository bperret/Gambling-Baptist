import { neon } from "@neondatabase/serverless";
// Setup check: says whether each setting exists and the database answers. Never returns a value.
export default async function handler(req, res) {
  const out = { database_url: !!process.env.DATABASE_URL, commish_code: !!process.env.COMMISH_CODE, database_answers: false };
  if (out.database_url) {
    try { const sql = neon(process.env.DATABASE_URL); const r = await sql`select 1 as ok`; out.database_answers = r[0].ok === 1; }
    catch (e) { out.database_error = String(e.message || e).slice(0, 120); }
  }
  // Names only (never values) of settings that look like a database URL or the commissioner code.
  out.names = Object.keys(process.env).filter((k) => /DATABASE|POSTGRES|^PG|NEON|COMMISH|CODE/i.test(k)).sort();
  out.vercel_env = process.env.VERCEL_ENV || null;
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json(out);
}
