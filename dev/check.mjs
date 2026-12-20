// Checks for Gambling Baptist. Run: npm run check. Exit 1 on any failure.
// Vercel runs this before every deploy. A failure stops the deploy and the old version stays live.
// It opens the app in jsdom, not a real browser: it catches crashes and bad text, not layout.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import { JSDOM, VirtualConsole } from "jsdom";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = f => fs.readFileSync(path.join(dir, f), "utf8");
const fails = [], fail = m => fails.push(m);

// 1. Every script parses, and no function name is used twice in one scope.
//    (On Dec 18 a new tab reused a name and broke Home for anyone with a name picked.)
function scan(name, code, sourceType) {
  let tree;
  try { tree = acorn.parse(code, { ecmaVersion: "latest", sourceType, locations: true }); }
  catch (e) { fail(`${name}: ${e.message}`); return; }
  const walk = n => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) {
      const seen = {};
      for (const x of n) if (x && x.type === "FunctionDeclaration") { if (seen[x.id.name]) fail(`${name}: function ${x.id.name} is defined twice (script lines ${seen[x.id.name]} and ${x.loc.start.line})`); seen[x.id.name] = x.loc.start.line; }
      n.forEach(walk); return;
    }
    for (const k in n) if (k !== "loc") walk(n[k]);
  };
  walk(tree.body);
}
const html = read("index.html"), code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n");
[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m, i) => scan(`index.html script ${i + 1}`, m[1], "script"));
for (const d of ["api", "lib"]) for (const f of fs.readdirSync(path.join(dir, d))) if (f.endsWith(".js")) scan(`${d}/${f}`, read(`${d}/${f}`), "module");

// 2. The data files read, and the saved league export has the shape the app needs.
const J = {};
for (const f of ["data.json", "values.json", "notes.json", "hurt.json", "vercel.json"]) try { J[f] = JSON.parse(read(f)); } catch (e) { fail(`${f}: ${e.message}`); }
if (J["data.json"] && (!/^ffbc-sleeper-v\d+$/.test(J["data.json"].format || "") || !(J["data.json"].seasons || []).length || !J["data.json"].players)) fail("data.json is not a league export");

// 3. Every page opens with no name picked, as Benton, and as one other member.
const pages = (code.match(/const views = \[([^\]]+)\];/) || ["", ""])[1].match(/[a-z]+/g) || [];
if (pages.length < 10) fail("could not read the list of pages");
const wait = ms => new Promise(r => setTimeout(r, ms));
async function visit(label, me) {
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => { if (!/Not implemented|Could not load|Could not parse CSS/.test(e.message)) fail(`${label}: ${(e.detail && e.detail.message) || e.message}`); });
  const dom = new JSDOM(html, {
    url: "https://check.local/", runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      if (me) w.localStorage.setItem("gb-me", me);
      w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
      w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
      w.fetch = async u => { const f = String(u).split("?")[0]; if (J[f]) return { ok: true, status: 200, headers: new Map(), json: async () => structuredClone(J[f]) }; return { ok: false, status: 503, headers: new Map(), json: async () => ({ error: "offline check" }) }; };
    },
  });
  const w = dom.window;
  for (let i = 0; i < 100 && /Loading the league/.test(w.document.getElementById("view").textContent); i++) await wait(50);
  for (const p of pages) {
    w.location.hash = "#" + p; await wait(20);
    const t = w.document.getElementById("view").textContent.replace(/\s+/g, " ");
    const err = t.match(/(This page did not load|The league data did not load).{0,120}/);
    if (err) fail(`${label}, ${p}: ${err[0]}`);
    else if (t.length < 60) fail(`${label}, ${p}: the page is nearly empty`);
    const b = !err && t.match(/.{0,40}(\bundefined\b|\bNaN\b|\[object Object\]|Infinity).{0,20}/); if (b) fail(`${label}, ${p}: bad text "${b[0].trim()}"`);
  }
  w.close();
}
if (!fails.length) {
  const users = J["data.json"].seasons.flatMap(s => s.users || []), id = n => (users.find(u => u.display_name === n) || {}).user_id;
  await visit("no name", null);
  for (const n of ["BentonPerret", "DictatorWest"]) { if (id(n)) await visit(n, id(n)); else fail(`member ${n} is not in data.json`); }
}
fails.forEach(f => console.log("FAIL", f));
console.log(fails.length ? `${fails.length} failed` : `all checks pass: ${pages.length} pages, 3 ways each`);
process.exit(fails.length ? 1 : 0);
