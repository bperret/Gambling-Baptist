import { neon } from "@neondatabase/serverless";

let sql = null, ready = null;
export function db() {
  if (!sql) sql = neon(process.env.DATABASE_URL);
  if (!ready) ready = sql`create table if not exists kv (k text primary key, v text not null, at timestamptz not null default now())`;
  return ready.then(() => sql);
}
export async function getKV(k) {
  const s = await db();
  const r = await s`select v, at from kv where k = ${k}`;
  return r[0] ? { v: r[0].v, at: new Date(r[0].at) } : null;
}
export async function setKV(k, v) {
  const s = await db();
  await s`insert into kv (k, v, at) values (${k}, ${v}, now()) on conflict (k) do update set v = excluded.v, at = now()`;
}
// Take a lock named k unless someone took it less than `secs` seconds ago. True when taken.
export async function takeLock(k, secs) {
  const s = await db();
  const r = await s`insert into kv (k, v, at) values (${k}, '1', now())
    on conflict (k) do update set at = now() where kv.at < now() - make_interval(secs => ${secs}) returning k`;
  return r.length > 0;
}
export async function freeLock(k) {
  const s = await db();
  await s`update kv set at = to_timestamp(0) where k = ${k}`;
}
