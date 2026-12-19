  /* ---------- The Prophecy (Dec 18, 2026): straight-up picks on the fantasy playoffs, saved on the server ---------- */
  st.ph = { data: null, forMe: undefined, loading: false, err: null, wk: null, draft: {}, msg: null, code: null, boss: false, as: null };
  try { st.ph.code = sessionStorage.getItem("gb-ph-code"); st.ph.boss = !!st.ph.code; } catch (e) {}
  const phWho = () => (st.ph.boss && st.ph.as) || st.me;
  function phLoad() {
    const me = phWho() || "";
    st.ph.loading = true; st.ph.forMe = me;
    fetch("/api/prophecy?me=" + encodeURIComponent(me), { cache: "no-store" }).then(r => r.json()).then(d => {
      st.ph.loading = false; st.ph.data = d; st.ph.err = d && d.error ? d.error : null;
      if (location.hash === "#prophecy") render();
    }).catch(e => { st.ph.loading = false; st.ph.err = e.message; if (location.hash === "#prophecy") render(); });
  }
  const phWhen = iso => new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }) + " CT";
  const PH_NAME = { crown: "Championship Prophecy", lid: "Toilet Bowl Prophecy" };
  const PH_TITLE = { crown: "Prophet of the Crown", lid: "Prophet of the Lid" };
  function prophecyView() {
    const P = st.ph;
    if (P.forMe !== (phWho() || "") && !P.loading) setTimeout(phLoad, 0);
    let h = `<h2>The Prophecy</h2><p class="kick">Two pick contests on our playoffs, straight up. The toilet bowl teams pick the playoff games, and the playoff teams pick the toilet bowl. Wild Card picks are worth 1 point, Semis 2, Finals 3.</p>`;
    const D = P.data;
    if (!D) return h + `<p class="empty">${P.err ? "The Prophecy did not load (" + esc(P.err) + "). Refresh to try again." : "Loading the Prophecy…"}</p>`;
    if (!D.ready) return h + `<p class="empty">${esc(D.why || D.error || "The Prophecy is not ready yet.")}</p>`;
    const S = st.model.seasons.find(s => String(s.year) === String(D.season)) || season();
    const uidR = rid => D.rosters[rid];
    const tName = rid => { const u = uidR(rid); return u ? teamIn(u, S) : "TBD"; };
    const oName = rid => { const u = uidR(rid); return u ? ownerName(u) : ""; };
    const me = phWho(), mine = D.myContest;
    const pickers = [...D.sides.crown, ...D.sides.lid];
    // Who are you
    if (!me || !pickers.includes(me)) {
      h += `<section class="me-pick"><b>Who are you?</b><span class="muted sm">${me ? "You are not in the playoffs or the toilet bowl, so you watch this one. Or pick another name." : "Pick your name to make your picks. It is remembered on this phone only."}</span><div class="chips wrap">${pickers.map(u => `<button data-me="${esc(u)}"${u === me ? ' aria-pressed="true"' : ""}>${esc(ownerName(u))}</button>`).join("")}</div></section>`;
    } else {
      h += `<section class="ph-role ${mine}"><span class="sl">${mine === "lid" ? "Major Prophet" : "Minor Prophet"}</span><b>${esc(ownerName(me))}, you pick the ${PH_NAME[mine]}.</b><span>${mine === "lid" ? "Pick who sinks in each toilet bowl game: the lower score moves on toward the lid." : "Pick who wins each playoff game."} The winner is ${PH_TITLE[mine]}.</span>${P.boss ? "" : `<button class="linkish" data-me="">Not you?</button>`}</section>`;
    }
    // Week chips: default to the first week still taking picks, else the latest locked week
    const W = D.weeks;
    if (!P.wk) { const live = W.find(x => x.isOpen && !x.locked); P.wk = live ? live.w : (W.filter(x => x.locked).pop() || W[0]).w; }
    const wk = W.find(x => x.w === P.wk) || W[0];
    h += `<div class="chips ph-weeks">${W.map(x => `<button data-phwk="${x.w}" aria-pressed="${x.w === wk.w}">${esc(x.round)} · ${x.pts} pt${x.pts > 1 ? "s" : ""}</button>`).join("")}</div>`;
    // My picks
    if (me && mine) {
      const C = wk.contests[mine], saved = D.mine && D.mine[wk.w];
      const dr = P.draft[wk.w] = P.draft[wk.w] || { picks: saved ? { ...saved.picks } : {}, tb: saved ? saved.tb.slice() : ["", ""] };
      h += `<h3>Your ${esc(wk.round)} picks</h3>`;
      if (!wk.isOpen) h += `<p class="fine top">${esc(wk.round)} picks open ${esc(phWhen(wk.open))}.</p>`;
      else if (!C.games.length || C.games.some(g => !g.t1 || !g.t2)) h += `<p class="fine top">The ${esc(wk.round)} matchups are set once the week before ends.</p>`;
      else {
        const locked = wk.locked && !P.boss;
        h += `<p class="fine top">${wk.locked ? "Locked " : "Locks "}${esc(phWhen(wk.lock))}.${saved ? ` Saved ${esc(phWhen(saved.at))}.` : wk.locked ? "" : " Not saved yet."}${wk.locked && P.boss ? " Commissioner: you can still change these." : ""}</p><div class="ph-games">`;
        C.games.forEach(g => {
          const isTb = g.m === C.tb;
          h += `<div class="ph-game${isTb ? " tbg" : ""}">${isTb ? `<span class="tag gold">Tiebreaker</span>` : ""}${mine === "lid" ? `<span class="ph-hint">Who sinks?</span>` : ""}<div class="ph-pair">${[g.t1, g.t2].map(t => `<button type="button" data-php="${g.m}|${t}" aria-pressed="${dr.picks[g.m] === t}"${locked ? " disabled" : ""}><b>${esc(tName(t))}</b><span>${esc(oName(t))}</span></button>`).join(`<span class="vs">vs</span>`)}</div>`;
          if (isTb) h += `<div class="ph-tb"><span class="muted sm">Tiebreaker: guess each team's score.</span><label><span>${esc(tName(g.t1))}</span><input type="number" inputmode="decimal" min="0" max="400" step="0.01" id="phtb0" value="${esc(String(dr.tb[0] ?? ""))}"${locked ? " disabled" : ""}></label><label><span>${esc(tName(g.t2))}</span><input type="number" inputmode="decimal" min="0" max="400" step="0.01" id="phtb1" value="${esc(String(dr.tb[1] ?? ""))}"${locked ? " disabled" : ""}></label></div>`;
          h += `</div>`;
        });
        h += `</div>`;
        if (!locked) h += `<button type="button" class="ph-save" data-phsave="1">${saved ? "Update my picks" : "Save my picks"}</button>`;
        if (P.msg) h += `<p class="ph-msg ${P.msg.ok ? "ok" : "bad"}">${esc(P.msg.text)}</p>`;
      }
    }
    // Who is in, or everyone's picks after the lock
    ["crown", "lid"].forEach(c => {
      const C = wk.contests[c], who = D.sides[c];
      h += `<h3>${PH_NAME[c]} · ${esc(wk.round)}</h3>`;
      if (!wk.locked) {
        const inn = who.filter(u => wk.in.includes(u));
        h += `<p class="fine top">${inn.length} of ${who.length} in${inn.length ? ": " + inn.map(u => esc(ownerName(u))).join(", ") : ""}. Picks show here after the lock.</p>`;
        return;
      }
      h += `<div class="ph-games">`;
      C.games.forEach(g => {
        const E = wk.entries || {}, done = !!g.w;
        const side = t => who.filter(u => E[u] && E[u].picks[g.m] === t);
        const a = wk.proj[g.t1], b = wk.proj[g.t2];
        const upset = t => done && g.w === t && a != null && b != null && (c === "crown" ? (t === g.t1 ? a < b : b < a) : (t === g.t1 ? a > b : b > a));
        h += `<div class="ph-game read">${g.m === C.tb ? `<span class="tag gold">Tiebreaker</span>` : ""}<div class="ph-res">${[g.t1, g.t2].map(t => `<div class="${done ? (g.w === t ? "won" : "lost") : ""}"><b>${esc(tName(t))}</b><span class="muted sm">${esc(oName(t))}</span><span class="ph-pts">${wk.scores[t] != null ? f1(wk.scores[t]) : "–"}</span>${done && g.w === t ? `<span class="tag">${c === "lid" ? "Sinks" : "Moves on"}</span>` : ""}${upset(t) ? `<span class="tag t-up">Basiled</span>` : ""}<div class="ph-who">${side(t).map(u => `<span>${esc(ownerName(u))}</span>`).join("") || `<span class="muted">Nobody</span>`}</div></div>`).join("")}</div></div>`;
      });
      h += `</div>`;
    });
    // Standings
    h += `<h2>Standings</h2><p class="kick">Points by round. Ties go to the smallest total tiebreaker miss. A Basiled pick is a right call that went against Sleeper's projection.</p>`;
    ["crown", "lid"].forEach(c => {
      const R = D.standings[c];
      h += `<h3>${PH_TITLE[c]} race · ${PH_NAME[c]}</h3><div class="scroll"><table class="data"><thead><tr><th>Picker</th>${W.map(x => `<th>${esc(x.round)}</th>`).join("")}<th>Total</th><th>TB miss</th><th>Basiled</th></tr></thead><tbody>${R.map((r, i) => `<tr${r.uid === me ? ' class="me"' : ""}><td><span class="rank">${i + 1}</span>${esc(ownerName(r.uid))}</td>${W.map(x => `<td>${x.locked && r.byWeek[x.w] != null ? r.byWeek[x.w] : "–"}</td>`).join("")}<td><b>${r.total}</b></td><td>${r.miss ? f1(r.miss) : "–"}</td><td>${r.basiled || "–"}</td></tr>`).join("")}</tbody></table></div>`;
    });
    // Commissioner
    h += `<details class="explain ph-boss"${P.boss ? " open" : ""}><summary>Commissioner</summary>`;
    if (!P.boss) h += `<div class="ph-tb"><label><span>Code</span><input type="password" id="phcode" autocomplete="off"></label><button type="button" class="ph-save" data-phunlock="1">Unlock</button></div>${P.msg && P.msg.boss ? `<p class="ph-msg bad">${esc(P.msg.text)}</p>` : ""}`;
    else {
      h += `<p>Pick the tiebreaker game for ${esc(wk.round)}:</p>`;
      ["crown", "lid"].forEach(c => { const C = wk.contests[c]; h += `<div class="chips wrap"><span class="muted sm">${PH_NAME[c]}:</span>${C.games.map(g => `<button data-phtbset="${c}|${g.m}" aria-pressed="${g.m === C.tb}">${esc(tName(g.t1))} vs ${esc(tName(g.t2))}</button>`).join("")}</div>`; });
      h += `<p>Make or fix picks as:</p><div class="chips wrap">${pickers.map(u => `<button data-phas="${esc(u)}" aria-pressed="${u === me}">${esc(ownerName(u))}</button>`).join("")}</div><button class="linkish" data-phlock="1">Lock the commissioner tools</button>`;
    }
    h += `</details>`;
    return h;
  }
  document.addEventListener("input", e => {
    const t = e.target; if (!t || !/^phtb[01]$/.test(t.id)) return;
    const d = st.ph.draft[st.ph.wk]; if (d) d.tb[+t.id.slice(4)] = t.value;
  });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button"); if (!b) return;
    const P = st.ph, ds = b.dataset;
    if (ds.phwk) { P.wk = +ds.phwk; P.msg = null; render(); return; }
    if (ds.php) { const [m, t] = ds.php.split("|").map(Number); const d = P.draft[P.wk]; if (d) { d.picks[m] = t; P.msg = null; render(); } return; }
    if (ds.phsave) {
      const d = P.draft[P.wk]; if (!d) return;
      b.disabled = true; b.textContent = "Saving…";
      fetch("/api/prophecy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ me: phWho(), week: P.wk, picks: d.picks, tb: d.tb.map(v => v === "" ? NaN : Number(v)), code: P.boss ? P.code : undefined, asCommish: P.boss && P.as && P.as !== st.me }) })
        .then(r => r.json()).then(j => { P.msg = j.ok ? { ok: true, text: "Saved. You can change your picks until the lock." } : { ok: false, text: j.error || "That did not save. Try again." }; if (j.ok) phLoad(); else render(); })
        .catch(() => { P.msg = { ok: false, text: "That did not save. Check your connection and try again." }; render(); });
      return;
    }
    if (ds.phunlock) {
      const code = ($("phcode") || {}).value || "";
      fetch("/api/prophecy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check", week: 15, code }) }).then(r => r.json()).then(j => {
        if (j.ok) { P.boss = true; P.code = code; try { sessionStorage.setItem("gb-ph-code", code); } catch (e) {} P.msg = null; } else P.msg = { ok: false, boss: true, text: "That code is not right." };
        render();
      });
      return;
    }
    if (ds.phlock) { P.boss = false; P.code = null; P.as = null; try { sessionStorage.removeItem("gb-ph-code"); } catch (e) {} P.draft = {}; phLoad(); return; }
    if (ds.phas) { P.as = ds.phas; P.draft = {}; P.msg = null; phLoad(); return; }
    if (ds.phtbset) {
      const [c, m] = ds.phtbset.split("|");
      fetch("/api/prophecy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "tb", week: P.wk, contest: c, m: +m, code: P.code }) }).then(() => phLoad());
      return;
    }
  });
