// The war log: everything that happens in a war as plain text lines, for finding mistakes and for reading a war again.
// It only listens. The engine works the same without this file. A line costs about a thousandth of a millisecond,
// the screen part (ui/logfile.js) moves the lines out of memory into the storage of the browser.
(function (G) {
  "use strict";
  const U = G.U, AIR = G.AIR, P = G.War.prototype, D2 = (n) => (n < 10 ? "0" : "") + n; G.LOGV = 1;
  let ls = -1, lt = ""; const stamp = (t) => { const s = Math.floor(t); if (s !== ls) { ls = s; lt = "D" + D2(Math.floor(s / 86400) + 1) + " " + D2(Math.floor(s / 3600) % 24) + ":" + D2(Math.floor(s / 60) % 60) + ":" + D2(s % 60); } return lt; };
  const pc = (v) => Math.round(v * 100) + "%", nm = (v) => (Math.round(v * 10) / 10) + " nm", at = (o) => (o && o.x !== undefined ? ` at ${o.x.toFixed(1)},${o.y.toFixed(1)}` : ""), SD = { B: "BLUE", R: "RED" };
  const fl = (f) => (f ? `${SD[f.s]} ${f.cs} #${f.id} (${G.alive(f)} ${f.ty}, ${f.tk})` : "a flight that is gone"), tg = (g) => (g ? `${g.n || g.k}${g.id ? " #" + g.id : ""}` : "nothing");
  P.rec = function (k, tx) { const L = this._log || (this._log = []); L.push(stamp(this.t) + "  " + (k + "            ").slice(0, 13) + tx); if (L.length > 250000) L.splice(0, 50000); };
  P.recName = function (id) { const o = id === "CV" ? this.W.cv : id && this.get(id); return !o ? (id ? "something that is gone #" + id : "A launch site") : o.ac ? fl(o) : `${SD[o.s] || ""} ${o.nm || o.sys || (o.k && G.SITE[o.k] ? G.SITE[o.k].n + " " + o.n : o.n)} #${o.id}`; };
  const wrap = (n, f) => { const old = P[n]; if (old) P[n] = f(old); };

  // ---------- the start: who fights whom, with what
  const start = (w, load) => {
    const early = w._log || []; w._log = [];
    const W = w.W, o = W.opt, R = (k, t) => w.rec(k, t); R("WAR", `${load ? "Opened again" : "New war"}: ${W.name}, id ${W.id}, seed ${W.seed}, map ${W.map}, BLUE against ${W.red}, log version ${G.LOGV}`); R("WAR", "Settings " + JSON.stringify(o)); if (load) { w.recState(true); return; }
    for (const b of W.bases) R("BASE", `${SD[b.s]} ${b.n} #${b.id}${at(b)}, runway ${b.len} m${b.hq ? ", headquarters" : ""}`); for (const s of W.sites) R("SITE", `${SD[s.s]} ${G.SITE[s.k].n} ${s.n} #${s.id}${at(s)}`); for (const m of W.sams) R("SAM", `${SD[m.s]} ${m.sys} #${m.id}${at(m)}, reach ${nm(m.r)}, ${m.u} vehicles`);
    for (const q of W.sqs) R("SQUADRON", `${SD[q.s]} ${q.nm} #${q.id}, ${q.n} ${q.ty} at ${w.homeOf(q).n}`); w.recState(true); for (const l of early) w._log.push(l);
  };
  const cr = G.War.create, ld = G.War.load; G.War.create = async (o) => { const w = await cr.call(G.War, o); start(w); return w; }; G.War.load = async (W) => { const w = await ld.call(G.War, W); start(w, true); return w; };

  // ---------- every hour a picture of both sides, every three hours every company and squadron
  P.recState = function (all) {
    const W = this.W, H = Math.floor(this.t / 3600), F = this.F, R = (k, t) => this.rec(k, t);
    for (const s of "BR") { const L = W.side[s], T = W.tl[s], C = W.cos.filter((c) => c.s === s), A = W.fl.filter((f) => f.s === s && f.st === "fly"); R("STATE", `${SD[s]} strength ${pc(this.strength(s))}, fuel ${pc(L.fuel)}, ammo ${pc(L.ammo)}, supply ${pc(L.sup)}, spare vehicles ${L.veh.toFixed(1)}, spare jets ${L.jets.toFixed(1)}, morale ${Math.round(L.mor)}${s === "B" ? ", momentum " + pc(L.lift) : ""}, caution ${this.care(s).toFixed(2)} | ${C.length} companies with ${U.sum(C, (c) => c.n)} vehicles, ${C.filter((c) => c.tgt).length} in contact | flights up ${A.filter((f) => !G.SUPPORT[f.tk]).length} plus ${A.filter((f) => G.SUPPORT[f.tk]).length} support, wanted ${this.wish(s)} | so far: jets lost ${T.jl}, vehicles lost ${T.vl}, sorties ${T.so}, air kills ${T.ak}`); }
    R("STATE", `Front moved ${this.moved().toFixed(1)} miles, by sector ${F.sec.map((q) => (q.open ? (F.uv(q.x, q.y)[1]).toFixed(1) : "closed")).join(" ")} | weather ${W.wx.nm || ""}, sight ${pc(W.wx.vis)}, wind ${Math.round(W.wx.w)} | weapons in the air ${W.ms.length}${W.goal ? `, operation ${G.OPS[W.goal.k].n} ${W.goal.have} of ${W.goal.need}` : ""}`);
    if (all || H % 3 === 0) for (const c of W.cos) R("COMPANY", `${SD[c.s]} ${c.nm} #${c.id}: ${c.n}/${c.max} ${c.v}, ${c.st}, sector ${c.sec}, morale ${Math.round(c.mor)}, supply ${Math.round(c.sup)}${c.tgt ? ", fights #" + c.tgt : ""}${at(c)}`);
    if (all || H % 6 === 0) { for (const q of W.sqs) R("SQUADRON", `${SD[q.s]} ${q.nm} #${q.id}: ${this.ready(q)} ready of ${q.n} ${q.ty}, ${q.out} out, ${q.k} kills, ${q.l} lost`); for (const b of W.bases) if (!this.baseUp(b)) R("BASE", `${SD[b.s]} ${b.n} is closed, ${this.rwOpen(b) ? "too much damage" : "runway cut, " + Math.round(this.rwHours(b)) + " hours of work"}`); }
    const E = W.err || []; for (let i = this._err || 0; i < E.length; i++) if (E[i][1] === "check") R("ERROR", E[i].join(" | ").replace(/\s*\n\s*/g, " / ")); this._err = E.length;
  };
  wrap("record", (o) => function () { o.call(this); if (this.W.hist.length > 1) this.recState(); });

  // ---------- flights
  wrap("frag", (o) => function (s, tk, g, q = {}) { const L = o.call(this, s, tk, g, q); if (!L) this.rec("NO FLIGHT", `${SD[s]} ${tk} against ${tg(g)}: no squadron can reach it or no jets are ready`); else for (const f of L) this.rec("PLAN", `${fl(f)} against ${tg(f.tg)}, from ${this.baseOf(f).n}, takeoff ${U.stamp(f.t0)}, about ${this.flightMin(f)} min, package #${f.pk}. ${f.why}`); return L; });
  wrap("scramble", (o) => function (...a) { const f = o.apply(this, a); if (f) this.rec("SCRAMBLE", `${fl(f)} from ${this.baseOf(f).n} against ${this.recName(f.eng)}`); return f; });
  wrap("takeoff", (o) => function (f) { const l0 = f.late; o.call(this, f); this.rec(f.st === "fly" ? "TAKEOFF" : "NO TAKEOFF", f.st === "fly" ? `${fl(f)} from ${this.baseOf(f).n}, target ${tg(f.tg)}` : `${fl(f)}: base closed, ${f.st === "done" ? "cancelled" : "try " + (l0 + 1)}`); });
  const WHY = { done: "job done", fuel: "low on fuel", empty: "out of weapons", hurt: "damaged or too many losses", hot: "SAM fire", chased: "chased by fighters", you: "your order" };
  wrap("goHome", (o) => function (f, y) { if (!f.rtb) this.rec("GO HOME", `${fl(f)}, ${WHY[y || "done"] || y}${y === "hot" && f.hotBy ? " " + f.hotBy : ""}, fuel for ${Math.round(f.fuel * 60)} min`); return o.call(this, f, y); });
  wrap("recover", (o) => function (f) { const n = G.alive(f); this.rec(n ? "LANDED" : "FLIGHT LOST", `${SD[f.s]} ${f.cs} #${f.id} ${f.tk}: ${n} of ${f.n0} back, ${f.k} air kills, ${f.g} ground hits, target ${tg(f.tg)}${f.nofly ? ", never took off" : ", " + Math.round((this.t - f.t0) / 60) + " min"}`); return o.call(this, f); });
  wrap("command", (o) => function (f, q) { const m = o.call(this, f, q); this.rec("ORDER", `${f ? fl(f) : "gone"}: ${JSON.stringify(q)}${m ? " refused: " + m : ""}`); return m; }); wrap("order", (o) => function (c, q) { const m = o.call(this, c, q); this.rec("ORDER", `${c ? this.recName(c.id) : "gone"}: ${JSON.stringify(q)}${m ? " answer: " + m : ""}`); return m; });
  wrap("offensive", (o) => function (k) { const m = o.call(this, k); this.rec("ORDER", `Big offensive in sector ${k}${typeof m === "string" && m ? ": " + m : ""}`); return m; }); wrap("moveCarrier", (o) => function (x, y) { const m = o.call(this, x, y); this.rec("ORDER", `Carrier to ${x.toFixed(1)},${y.toFixed(1)}${m ? ": " + m : ""}`); return m; });
  wrap("hitJet", (o) => function (f, z) { const d0 = f.ac.filter((x) => x.a && x.d).length, n0 = G.alive(f); o.call(this, f, z); if (G.alive(f) === n0 && f.ac.filter((x) => x.a && x.d).length > d0) this.rec("DAMAGED", `One of ${fl(f)} is hit by ${z.sys || z.by} and turns home`); });

  // ---------- missiles: one line when it is over. how: hit, missed, no energy, target gone
  const KD = { aam: "radar missile", ir: "heat seeker", sam: "SAM", harm: "anti radar missile", cm: "cruise missile", bal: "ballistic missile" };
  wrap("launch", (o) => function (m) { const t = m.tf ? this.get(m.tf) : m.tm ? this.get(m.tm) || this.W.cv : null; if (t && m.k !== "bomb") m.d0 = Math.round(U.hyp(t.x - m.x, t.y - m.y) * 10) / 10; return o.call(this, m); });
  P.recMs = function (m, how, f, p) { if (m.k === "bomb") return; this.rec(how === "hit" ? "HIT" : "MISS", `${this.recName(m.by)} ${m.sys || KD[m.k] || m.k} at ${f ? fl(f) : this.recName(m.tf || m.tm || m.ti)}${m.d0 !== undefined ? " from " + nm(m.d0) : ""}, ${how}${p !== undefined ? `, chance ${pc(p)}` : ""}${f ? (f.ev > this.t - 5 ? `, crew did ${f.em}` : ", crew did not react") : ""}`); };
  wrap("impact", (o) => function (m, f) { if (f || m.k === "bomb") return o.call(this, m, f); const q = m.tm && this.get(m.tm), u = q && q.u; o.call(this, m, f); if (m.k === "harm") this.recMs(m, !q ? "target gone" : q.u < u ? "hit" : "missed, the site switched off"); else this.rec("HIT", `${this.recName(m.by)} ${KD[m.k] || m.k} arrives at ${this.recName(m.tm || m.ti)}`); });

  // ---------- bombs and the ground war
  const hpOf = (w, g, o) => (!o ? 0 : g.k === "co" ? o.n : g.k === "site" ? w.siteHp(o) : g.k === "sam" || g.k === "ship" ? o.u : g.k === "base" ? U.sum(o.b, (v) => v) + 10 - (o.cr || []).length : 0);
  wrap("bombHit", (o) => function (m) { const g = m.g, q = g.k === "pt" ? null : this.get(g.id), a = hpOf(this, g, q); o.call(this, m); const b = hpOf(this, g, g.k === "pt" ? null : this.get(g.id)), f = this.get(m.by); this.rec("BOMB", `${f ? fl(f) : "#" + m.by} on ${tg(g)}: ${!q ? "target gone" : a === b ? "no effect" : g.k === "co" ? `${a - b} destroyed, ${b} left` : g.k === "site" ? `${pc(a)} to ${pc(b)}` : g.k === "base" ? (m.tk === "RWY" ? "runway hit" : "buildings hit") : `${a - b} destroyed, ${b} left`}`); });
  wrap("killVeh", (o) => function (c, z) { const n = c.n, nmz = c.nm, id = c.id, s = c.s; o.call(this, c, z); if (!z || z.by === "fl") return; this.rec("VEHICLE", `${SD[s]} ${nmz} #${id} loses one to ${z.co ? this.recName(z.co) : z.by === "lost" ? "being cut off" : z.by === "dcs" ? "your DCS mission" : z.by}, ${n - 1} left`); });
  wrap("fallBack", (o) => function (c, y) { this.rec("RETREAT", `${this.recName(c.id)}: ${c.n}/${c.max}, morale ${Math.round(c.mor)}${y ? ", " + y : ""}`); return o.call(this, c, y); });

  // ---------- news of the war with all details, and the lines the player sees
  const flat = (d) => { const L = []; for (const k in d) { const v = d[k]; if (v === undefined || v === null || k === "src") continue; if (typeof v === "number") L.push(k + "=" + (Math.round(v * 100) / 100)); else if (typeof v !== "object") L.push(k + "=" + v); } const z = d.src; if (z) L.push(`src=${z.by || ""}${z.fl ? " flight #" + z.fl : ""}${z.sys ? " " + z.sys : ""}${z.i !== undefined ? " number " + z.i : ""}`); return L.join(" "); };
  wrap("ev", (o) => function (k, d) { if (k !== "back") this.rec("EVENT", k + " " + flat(d || {})); return o.call(this, k, d); }); wrap("note", (o) => function (tx, ...a) { this.rec("NEWS", tx); return o.call(this, tx, ...a); });

  // ---------- DCS missions: what went in, what stayed out and why, and what came back
  P.recMission = function (f, o, r) {
    const R = (t) => this.rec("MISSION", t), p = r.rep; R(`${fl(f)} against ${tg(f.tg)}, id ${r.id}`); R("Options " + JSON.stringify({ ...o, lo: o.lo, pics: undefined, knee: undefined, splashText: undefined })); R("Units " + JSON.stringify(r.cnt)); if (!p) return; for (const q of p.in) R(`IN   ${q.s} ${q.g}: ${q.t}, ${q.n}${q.of && q.of !== q.n ? " of " + q.of : ""} ${q.v || ""}`); for (const q of p.out) R(`OUT  ${q.s} ${q.g}: ${q.t}, ${q.n} ${q.v || ""}, ${q.why}`);
  };
  wrap("applyDcs", (o) => function (q) { this.rec("RESULT", "From dcs.log " + JSON.stringify(q)); const s = o.call(this, q); this.rec("RESULT", "Taken into the war " + flat(s || {})); return s; }); wrap("applyByHand", (o) => function (q) { this.rec("RESULT", "Typed in " + JSON.stringify(q)); const s = o.call(this, q); this.rec("RESULT", "Taken into the war " + flat(s || {})); return s; });
})(globalThis.DCG);
