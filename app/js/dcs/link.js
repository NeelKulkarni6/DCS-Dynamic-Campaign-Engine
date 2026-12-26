// Results of a DCS mission: read them from the DCS log and put them into the war.
// Also the connection to the small Windows program (server/), which writes missions and watches the log by itself.
(function (G) {
  "use strict";
  const U = G.U;
  // ---------- reading the log
  G.readLog = function (text, id) {
    const L = text.split(/\r?\n/).map((l) => { const i = l.indexOf("DCGLIVE|"); return i < 0 ? null : l.slice(i + 8).trim(); }).filter(Boolean); let runs = [], cur = null; for (const l of L) { const p = l.split("|"); if (p[0] === "START") runs.push((cur = { id: p[1], kills: [], dead: [], rwy: [], back: [], pos: new Map(), end: 0, last: 0, done: false })); else if (cur) { if (p[0] === "DEAD") { cur.dead.push(p[1]); cur.last = Math.max(cur.last, +p[2] || 0); } else if (p[0] === "KILL") cur.kills.push({ by: p[1], who: p[2], wpn: p[3], player: p[4] || "" }); else if (p[0] === "RWY") cur.rwy.push({ base: +p[1], by: p[2], a: p[3] === undefined || p[3] === "" ? undefined : +p[3] }); else if (p[0] === "BACK") cur.back.push(+p[1]); else if (p[0] === "STATE") { cur.last = Math.max(cur.last, +p[1] || 0); for (const s of p[2].split(";")) { const q = s.split(","); cur.pos.set(+q[0], [+q[1], +q[2], +q[3]]); } } else if (p[0] === "END") { cur.end = +p[1]; cur.done = true; } } }
    runs = runs.filter((r) => !id || r.id === id); const r = runs.filter((q) => q.last || q.end || q.dead.length).pop() || runs.pop() || null; if (r) r.time = Math.max(r.end, r.last); return r;
  };
  Object.assign(G.War.prototype, {
    // R: result of readLog. The rest of the war lives on for the same time, then what happened in DCS is applied
    applyDcs(R) {
      const W = this.W, M = W.mis; if (!M) return null; M.had = G.career(this); const f = this.get(M.fid), me = this.get(W.me), t = U.clamp(R.time || 0, 60, 6 * 3600), sum = { air: 0, gnd: 0, bld: 0, lost: 0, target: "", time: t }; const T = M.tg, before = T && this.get(T.id), up0 = before ? (T.k === "co" ? before.n : T.k === "sam" ? before.u : T.k === "base" ? this.baseHp(before) : T.k === "site" ? this.siteHp(before) : before.u) : 0;
      this.imm = new Set(M.ids); this.run(t, 10); this.imm = null; const led = M.esc && this.get(M.esc.id), killer = new Map(); for (const k of R.kills) killer.set(k.who, k); const seen = new Set();
      const src = (key) => { const k = killer.get(key), v = { s: "", by: "dcs" }; if (k) { const [g, i] = k.by.split(".").map(Number), o = this.get(g); if (o) { v.s = o.s; if (o.ac) { v.fl = o.id; const a = o.ac[i]; v.p = (k.player || (M.fid === g && i === 0) ? me.id : a ? a.p : 0) || 0; } else v.co = o.id; } v.pl = !!k.player || (k.by.split(".")[0] === String(M.fid) && k.by.split(".")[1] === "0"); } return v; };
      for (const key of new Set(R.dead.concat(R.kills.map((k) => k.who)))) {
        if (seen.has(key)) continue; seen.add(key); const [g, i] = key.split(".").map(Number), o = this.get(g); if (!o) continue; const s = src(key); if (!s.s) s.s = U.other(o.s); s.i = i; const mine = s.pl, p = s.p && this.get(s.p);
        if (o.kind) { this.killVeh(o, s); if (p) p.g++; if (mine) sum.gnd++; const more = ((M.thin || {})[o.id] || 1) - 1; if (more > 0) { M.owe = M.owe || {}; M.owe[o.id] = (M.owe[o.id] || 0) + more; while (M.owe[o.id] >= 0.75 && o.n) { M.owe[o.id]--; this.killVeh(o, { s: s.s, by: "dcs" }); } } } else if (o.ac) { if (o.ac[i] && o.ac[i].a) { if (o.id === M.fid) sum.lost++; this.hitJet(o, s); if (mine) sum.air++; } } else if (o.sys) { if (o.u > 0) { o.u--; o.off = Math.max(o.off, this.t + 2 * 3600); if (p) p.g++; if (mine) sum.gnd++; if (!o.u) this.samDead(o, s); } } else if (o.k && G.SITE[o.k]) { if (o.b[i] > 0) { o.b[i] = 0; o.hit = this.t; if (p) p.g++; if (mine) sum.bld++; if (o.st !== "dead" && this.siteHp(o) <= 0.3) { o.st = "dead"; o.t0 = this.t; W.tl[s.s].st++; this.ev("site", { s: o.s, k: o.k, n: o.n, x: o.x, y: o.y, id: o.id, src: s }); } } } else if (o.rh !== undefined) { if (i >= 100) { const q = this.get((M.pj || [])[i - 100]); if (q && q.n > 0) { q.n--; q.l++; W.tl[o.s].jl++; W.tl[s.s].gk++; this.ev("parked", { s: o.s, n: o.n, ty: q.ty, x: o.x, y: o.y, src: s }); if (p) p.g++; if (mine) sum.gnd++; } } else if (i > 0 && i < 6) { this.hitBase(o, 1.3, s, i); if (p) p.g++; if (mine) sum.bld++; } } else if (o.cx !== undefined) { this.shipLoss(o, s); if (p) p.g++; if (mine) sum.gnd++; }
      }
      for (const r of R.rwy) { const b = this.get(r.base); if (b) { const s = src(""); s.s = "B"; const g = +String(r.by).split(".")[0]; if (g) s.fl = g; if (g === M.fid) { const u = String(r.by).split(".")[1]; if (u === "0" && me) { s.p = me.id; me.g++; } sum.bld++; } this.crater(b, s, r.a); } }
      for (const id of R.back || []) { const c = this.get(id); if (c && c.kind && c.n) this.fallBack(c); }
      if (M.esc) sum.esc = { cs: M.esc.cs, n: M.esc.n, lost: Math.max(0, M.esc.n - (led ? G.alive(led) : 0)) };
      for (const [g, p] of R.pos) { const c = this.get(g); if (!c || !c.kind || !c.n) continue; const [x, y] = this.T.fromDcs(p[1], p[2]); if (x > 0 && y > 0 && x < this.T.w && y < this.T.h && this.T.passable(x, y)) { c.x = x; c.y = y; c.path = null; c.dst = null; } }
      // everybody who flew in DCS is home again
      for (const id of M.ids) { const q = this.get(id); if (q && q.ac && q.s !== undefined && (q.id === M.fid || q.pk === M.pk || !G.SUPPORT[q.tk])) { q.st = "done"; q.fuel = Math.min(q.fuel, 0.5); this.recover(q); } } for (const id of M.ids) { const q = this.get(id); if (q && q.ac && G.SUPPORT[q.tk]) q.fuel = Math.max(1, q.fuel - t / 3600); }
      const o = T && this.get(T.id), up1 = T ? (!o ? 0 : T.k === "co" ? o.n : T.k === "sam" ? o.u : T.k === "base" ? this.baseHp(o) : T.k === "site" ? this.siteHp(o) : o.u) : 0, part = up0 ? 1 - up1 / up0 : 0; sum.target = !T || !up0 ? (sum.air ? "good" : "done") : part > 0.65 || (T.k === "base" && o && !this.baseUp(o)) ? "destroyed" : part > 0.15 ? "damaged" : "missed"; if (T && T.k === "base" && M.tk === "OCA") { const n = sum.gnd + sum.bld; sum.target = n >= 5 ? "destroyed" : n >= 2 ? "damaged" : "missed"; } if (T && T.k === "base" && M.tk === "RWY" && o && !this.baseUp(o)) sum.hours = this.rwHours(o); if (sum.esc && (f && f.tk === "ESC" ? 1 : sum.target === "missed")) sum.target = sum.esc.lost === 0 ? "safe" : sum.esc.lost < sum.esc.n ? "damaged" : "missed"; this.endMission(sum, f, M); return sum;
    },
    // the same without a log: what the pilot types in. v: { target: 2|1|0, air, gnd, lost, min }
    applyByHand(v) {
      const W = this.W, M = W.mis; if (!M) return null; M.had = G.career(this); const f = this.get(M.fid), me = this.get(W.me), t = U.clamp((v.min || 60) * 60, 300, 6 * 3600); this.imm = new Set(M.ids); this.run(t, 10); this.imm = null; const T = M.tg, o = T && this.get(T.id), s = { s: "B", by: "dcs", fl: M.fid, p: me.id }; let bld = 0;
      if (o && v.target) { if (T.k === "co") { const n = v.target > 1 ? o.n : Math.ceil(o.n / 2); for (let i = 0; i < n && o.n; i++) this.killVeh(o, s); } else if (T.k === "sam") { if (v.target > 1) { o.u = 0; this.samDead(o, s); } else { o.u = Math.max(1, Math.ceil(o.u / 2)); o.off = this.t + 7200; } } else if (T.k === "site") { let g = 0; while (g++ < 30 && (v.target > 1 ? this.siteUp(o) : this.siteHp(o) > 0.62)) { this.hitSite(o, 1.2, s); bld++; } } else if (T.k === "base") { if (M.tk === "OCA") for (let i = 0; i < (v.target > 1 ? 7 : 3); i++) this.hitBase(o, 1, s, 1 + (i % 5)); else { const A = this.rwAims(o); for (let i = 0; i < (v.target > 1 ? A.length + 1 : 1); i++) this.crater(o, s, A[i % A.length] + (i >= A.length ? 90 : 0)); } } else if (T.k === "ship") { const n = v.target > 1 ? o.u : 1; for (let i = 0; i < n; i++) this.shipLoss(o, s); } }
      me.k += v.air || 0; me.g += (v.gnd || 0) + bld; W.tl.B.ak += v.air || 0; for (let i = 0, L = W.fl.filter((q) => q.s === "R" && q.st === "fly" && M.ids.includes(q.id)); i < (v.air || 0) && L.length; i++) { const e = L[i % L.length]; if (G.alive(e)) { W.tl.B.ak--; this.hitJet(e, { s: "B", by: "dcs" }); } } if (f) for (let i = 0; i < (v.lost || 0); i++) if (G.alive(f)) this.hitJet(f, { s: "R", by: "dcs" }); for (const id of M.ids) { const q = this.get(id); if (q && q.ac && (q.id === M.fid || q.pk === M.pk || !G.SUPPORT[q.tk])) { q.st = "done"; this.recover(q); } }
      const sum = { air: v.air || 0, gnd: v.gnd || 0, bld, lost: v.lost || 0, target: v.target > 1 ? "destroyed" : v.target ? "damaged" : "missed", time: t }; this.endMission(sum, f, M); return sum;
    },
    // The front feels it when the player helps: the bombed companies are shaken, ours next to them get courage and move forward
    relief(M, sum) {
      const F = this.F, o = M.tg && M.tg.k === "co" ? this.get(M.tg.id) : null, x = o ? o.x : M.x, y = o ? o.y : M.y, S = F.sec.filter((q) => q.open).sort((a, b) => U.dxy(a.x, a.y, x, y) - U.dxy(b.x, b.y, x, y))[0], n = sum.gnd + (sum.target === "destroyed" ? 3 : sum.target === "damaged" ? 1 : 0); if (!S || n < 2) return ""; const P = G.CFG.player.cas, L = this.W.side.B, k = Math.min(1, n / 6);
      for (const c of this.W.cos) { const d = U.dxy(c.x, c.y, x, y); if (d > P.reach) continue; if (c.s === "R") { c.mor = Math.max(8, c.mor - P.fear * k * (1 - d / P.reach)); c.pin = Math.max(c.pin || 0, this.t + P.pin * k * 3600); } else { c.mor = Math.min(100, c.mor + 12 * k); c.sup = Math.min(100, c.sup + 10 * k); } }
      L.ops = L.ops || []; const op = L.ops.find((q) => q.k === S.k); if (op) { op.until += P.push * 3600; op.max += 3; } else if (S.hi - S.d > 2) L.ops.push({ k: S.k, t0: this.t, until: this.t + P.push * 3600 * (0.6 + 0.4 * k), d0: S.d, max: 3 + 4 * k, big: false, push: k > 0.6, cas: 1 }); this.lineUp("B"); return "Our companies there use the moment and attack.";
    },
    endMission(sum, f, M) {
      if (M.tk === "CAS" || M.tk === "BAI") sum.front = this.relief(M, sum);
      const W = this.W, me = this.get(W.me), good = sum.target === "destroyed" ? 1 : sum.target === "damaged" ? 0.55 : sum.target === "good" ? 0.8 : sum.target === "safe" ? 0.9 : 0.15; let lift = Math.max(0, G.CFG.player.lift * (good + Math.min(0.6, sum.air * 0.15 + (sum.gnd + sum.bld) * 0.04)) - 0.02 * sum.lost); sum.call = this.callDone(M.call, good, sum); if (M.call && good >= 0.5) lift *= 1.5; if (W.call && W.call.fid === M.fid) { W.call = null; W.callT = this.t + this.r.range(...G.CFG.fun.callGap) * 3600; } me.so++; W.played++; sum.lift = lift;
      const tn = M.tn || "the area", b = M.tg && M.tg.k === "base" && this.get(M.tg.id), cut = M.tk === "RWY" && b && !this.baseUp(b) ? U.dur(this.rwHours(b)) : ""; if (cut) sum.hours = this.rwHours(b); const what = cut && sum.target !== "missed" ? me.n + " cuts the runway at " + b.n : sum.target === "safe" ? me.n + " brings " + sum.esc.cs + " home without a loss" : sum.target === "destroyed" ? me.n + " destroys " + tn : sum.air ? me.n + " returns with " + sum.air + (sum.air > 1 ? " air kills" : " air kill") : sum.target === "damaged" ? me.n + " damages " + tn : me.n + " returns from a hard mission"; if (lift > 0.03) this.praise(what, (cut ? "Nothing takes off there for " + cut + ". " : "") + "The mission took " + Math.round(sum.time / 60) + " minutes. " + (sum.gnd + sum.bld ? sum.gnd + sum.bld + " targets on the ground were hit" + (sum.air ? " and " : ". ") : "") + (sum.air ? sum.air + (sum.air > 1 ? " enemy aircraft were shot down. " : " enemy aircraft was shot down. ") : "") + (sum.call ? sum.call + " " : "") + (sum.front || "Crews along the front say the news lifts everybody."), M.pic || "f16", M.x, M.y, lift); else W.side.B.lift = Math.min(G.CFG.player.max, W.side.B.lift + lift); G.careerAdd(this, M, sum); W.mis = null; void f;
    },
  });

  // ---------- the Windows program (main.go), if the page was opened by it
  const L = (G.LINK = { on: false, info: {} });
  const post = (u, b) => fetch(u, { method: "POST", body: b, headers: { "X-DCG": "1" } }), ping = async () => { const r = await fetch("/api/ping", { cache: "no-store" }); if (r.ok) L.info = await r.json(); return r.ok; };
  L.find = async function () {
    if (!/^https?:$/.test(location.protocol) || !/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return false;
    try { L.on = (await ping()) && L.info.app === "dcg-live"; if (L.on) { await L.pull(); setInterval(() => ping().catch(() => {}), 5000); addEventListener("pagehide", () => navigator.sendBeacon("/api/bye")); } } catch (e) { L.on = false; } return L.on;
  };
  L.sendMission = async (name, bytes) => { const r = await post("/api/mission?name=" + encodeURIComponent(name), bytes); if (!r.ok) throw new Error(await r.text()); return (await r.json()).path; };
  L.log = async (id) => { const r = await fetch("/api/log?id=" + encodeURIComponent(id), { cache: "no-store" }); return r.ok ? r.text() : ""; };
  L.start = async () => { const r = await post("/api/start"); return r.ok ? (await r.json()).ok : false; };
  L.show = (what) => post("/api/show?what=" + what).catch(() => {});
  L.setFolder = async (d) => { const r = await post("/api/folder", d); if (!r.ok) throw new Error(await r.text()); L.info.dcs = (await r.json()).dcs; };
  // ---------- without the Windows program: Chrome and Edge may work in a folder that the player picks once.
  // The page then writes the mission into Missions and reads Logs/dcs.log itself.
  let dir = null, seen = {};
  L.can = () => typeof window !== "undefined" && !L.on && typeof window.showDirectoryPicker === "function" && window.isSecureContext && window.top === window.self;
  L.linked = () => L.on || !!dir; L.folder = () => (L.on ? L.info.dcs || "" : dir ? dir.name : "");
  const store = (f) => new Promise((ok) => { try { const q = indexedDB.open("dcg.folder", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onerror = () => ok(null); q.onsuccess = () => { try { const t = q.result.transaction("k", "readwrite"), r = f(t.objectStore("k")); t.oncomplete = () => { ok(r && r.result); q.result.close(); }; t.onerror = t.onabort = () => ok(null); } catch (e) { ok(null); } }; } catch (e) { ok(null); } });
  const sub = async (d, n, make) => { try { return await d.getDirectoryHandle(n, { create: !!make }); } catch (e) { return null; } }, stamp = async (d) => { try { return (await (await (await d.getDirectoryHandle("Logs")).getFileHandle("dcs.log")).getFile()).lastModified; } catch (e) { return 0; } };
  const isDcs = async (d) => !!((await sub(d, "Logs")) || (await sub(d, "Config")) || (await sub(d, "Missions")));
  L.remember = async () => { if (L.can()) dir = (await store((s) => s.get("dcs"))) || null; };
  L.forget = async () => { dir = null; await store((s) => s.delete("dcs")); };
  // pick the DCS folder, or Saved Games: then the DCS folder that was used last is taken
  L.pick = async () => {
    let d; try { d = await window.showDirectoryPicker({ id: "dcs", mode: "readwrite" }); } catch (e) { if (e.name === "AbortError") return false; throw e; }
    if (!(await isDcs(d))) { let best = null, bt = -1; for await (const [n, h] of d.entries()) if (h.kind === "directory" && /^DCS/i.test(n) && !/Campaign|SERVER/i.test(n) && (await isDcs(h))) { const t = await stamp(h); if (t > bt) { bt = t; best = h; } } if (!best) throw new Error("That is not a DCS folder. Pick the folder DCS inside Saved Games."); d = best; }
    dir = d; seen = {}; await store((s) => s.put(d, "dcs")); return true;
  };
  // browsers ask again after a restart. Call this from a click
  L.allow = async () => { if (!dir) return false; if (!dir.queryPermission) return true; const o = { mode: "readwrite" }; try { return (await dir.queryPermission(o)) === "granted" || (await dir.requestPermission(o)) === "granted"; } catch (e) { return false; } };
  const write = async (name, bytes) => { const f = await (await sub(dir, "Missions", true)).getFileHandle(name, { create: true }), w = await f.createWritable(); await w.write(bytes); await w.close(); return dir.name + "/Missions/" + name; };
  const readFs = async (id) => { const d = await sub(dir, "Logs"); let out = ""; if (!d) return out; for (const n of ["dcs.log.old", "dcs.log"]) try { const f = await (await d.getFileHandle(n)).getFile(), k = f.size + "." + f.lastModified; if (!seen[n] || seen[n].k !== k) seen[n] = { k, t: (await f.text()).split("\n").filter((q) => q.includes("DCGLIVE|")).join("\n") }; if (seen[n].t.includes(id)) out += seen[n].t + "\n"; } catch (e) { /* not there yet */ } return out; };
  const send1 = L.sendMission, log1 = L.log; L.sendMission = (n, b) => (L.on ? send1(n, b) : write(n, b)); L.log = (id) => (L.on ? log1(id) : dir ? readFs(id) : Promise.resolve(""));
  // every war is also a file in Saved Games, so it survives a cleaned browser
  L.saveFile = (slot, data, info) => { post("/api/save?slot=" + slot, JSON.stringify({ info, data })).catch(() => {}); };
  L.dropFile = (slot) => { post("/api/save?del=1&slot=" + slot).catch(() => {}); };
  L.pull = async () => { try { const r = await fetch("/api/saves"), S = await r.json(), X = G.UI; if (!X) return; const have = X.saves(); for (const k in S) if (!have[k] || (S[k].info && S[k].info.at > (have[k].at || 0))) { X.LS.set("s" + k, S[k].data); have[k] = S[k].info; } X.LS.set("list", JSON.stringify(have)); } catch (e) { /* no saves yet */ } };
})(globalThis.DCG);
