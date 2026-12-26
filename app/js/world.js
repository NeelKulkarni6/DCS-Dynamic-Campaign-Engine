// The war itself: one plain object W that can be saved as text, and the class War that lets it live.
// ground.js, air.js, sam.js, eco.js, hq.js, news.js and sim.js add their parts to this class.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG;

  // BLUE has the better jets and tanks. RED gets more of them and a small bonus, so that the war without you is a draw
  G.edge = function (red) {
    const sum = (n) => { let c = 0, f = 0, fn = 0; for (const [ty, k, , d] of G.OOB[n]) { const a = G.AIR[ty]; if (d > 0 || !(a.aam || a.ag || a.ir)) continue; c += k; if (a.can.includes("CAP")) { f += a.f * k; fn += k; } } return { c, f: f / fn }; }, b = sum("BLUE"), r = sum(red), pw = (n) => { const A = G.ARMY[n]; return Math.sqrt(G.VEH[A.tank].a * G.VEH[A.tank].d) + Math.sqrt(G.VEH[A.ifv].a * G.VEH[A.ifv].d); };
    const T = C.edge[red] || [1, 1, 1]; return { n: b.c / r.c, a: Math.pow(b.f / r.f, 0.8) * T[0], g: (pw("BLUE") / pw(red)) * T[1], s: T[2], c: T[3] ?? 1 };
  };

  class War {
    constructor(T, W) {
      this.T = T; this.W = W; this.M = G.MAPS[W.map]; this.r = U.rng(W.rs); this.F = new G.Front(T, W); if (W.front) this.F.load(W.front); this.F.now = () => this.t; this.F.men = () => this.W.cos.filter((c) => c.n > 1 && G.DIRECT[c.kind] && c.st !== "refit");
      this.fx = []; // things for the eye only: shots, hits, smoke. The map reads and empties this list
      this.live = false; // true while a map is watching
      this.index();
    }
    // quick lookups, rebuilt after loading
    index() { this.id = new Map(); for (const k of ["bases", "sites", "sams", "cos", "sqs", "fl", "pil", "ships"]) for (const o of this.W[k]) this.id.set(o.id, o); }
    nid() { return ++this.W.nid; }
    get(id) { return this.id.get(id); }
    add(list, o) { this.W[list].push(o); this.id.set(o.id, o); return o; }
    drop(list, o) { const a = this.W[list], i = a.indexOf(o); if (i >= 0) a.splice(i, 1); this.id.delete(o.id); }
    get t() { return this.W.t; }
    side(s) { return this.W.side[s]; }
    skill(s) { const k = s === "B" ? this.W.opt.skB : this.W.opt.skR; return C.skill[k]; }
    red() { return this.W.red; }

    // health helpers
    siteHp(o) { const d = G.SITE[o.k].b; let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += d[i][6] * o.b[i]; b += d[i][6]; } return a / b; }
    siteUp(o) { return o.st !== "dead" && o.st !== "build" && this.siteHp(o) > 0.3; }
    baseHp(b) { return U.sum(b.b) / b.b.length; }
    // the runway: craters are places along it in metres from the middle. Jets need one free piece that is long enough
    rwFree(b, cr = b.cr) { const h = b.len / 2, L = [-h, ...(cr || []).slice().sort((x, y) => x - y), h]; let m = 0; for (let i = 1; i < L.length; i++) m = Math.max(m, L[i] - L[i - 1] - (L.length > 2 ? 45 : 0)); return m; }
    rwNeed(b) { return Math.min(1500, b.len * 0.62); }
    rwOpen(b, cr) { return this.rwFree(b, cr) >= this.rwNeed(b); }
    // where to hit it: as few cuts as possible, evenly spread
    rwAims(b) { const n = Math.max(1, Math.ceil((b.len + 1) / (this.rwNeed(b) + 45)) - 1), o = []; for (let i = 1; i <= n; i++) o.push(Math.round(-b.len / 2 + (b.len * i) / (n + 1))); return o; }
    rwSet(b) { const n = (b.cr || []).length; b.b[0] = this.rwOpen(b) ? Math.max(0.6, 1 - 0.1 * n) : U.clamp((0.42 * this.rwFree(b)) / this.rwNeed(b), 0.05, 0.42); }
    // hours the engineers need for one crater
    rwRate(s) { const L = this.W.side[s]; return C.eco.crater[s] / ((0.55 + 0.45 * L.sup) * Math.max(0.65, this.drag(s)) * U.clamp(L.mob || 1, 0.8, 1.25) * (this.W.cheat["fix" + s] ? 60 : 1)); }
    rwBest(b, cr) { let k = 0, m = -1; for (let i = 0; i < cr.length; i++) { const f = this.rwFree(b, cr.filter((_, j) => j !== i)); if (f > m) { m = f; k = i; } } return k; }
    rwHours(b) { const cr = (b.cr || []).slice(); let n = 0; while (cr.length && !this.rwOpen(b, cr)) { cr.splice(this.rwBest(b, cr), 1); n++; } return n ? Math.max(0.5, n * this.rwRate(b.s) - (b.fx || 0)) : 0; }
    baseUp(b) { return this.rwOpen(b) && this.baseHp(b) > 0.35; } // jets can use it
    baseOut(b) { return this.baseHp(b) <= 0.35 || (!this.rwOpen(b) && this.baseHp(b) < 0.62); } // counts as knocked out
    homeOf(sq) { return sq.b === "CV" ? this.W.cv : this.get(sq.b); }
    basePos(id) { return id === "CV" ? this.W.cv : this.get(id); }
    canFly(sq) { return sq.b === "CV" || this.baseUp(this.get(sq.b)); }
    // where a flight starts. Mission flights of BLUE can wait at a base closer to the front, then f.from is that base
    baseOf(f) { const b = f.from && this.get(f.from); if (b) return b; const q = this.get(f.sq); return q ? this.homeOf(q) : this.W.bases.find((o) => o.s === f.s && o.hq); }

    toJSON() { const W = { ...this.W, rs: this.r.s, front: this.F.save(), sec: this.F.sec.map((s) => [s.supB ?? 80, s.supR ?? 80, s.trB || 0, s.trR || 0].map(Math.round)) }; return W; }

    // miles the front moved since the first morning, plus is good for BLUE
    moved() { return this.F.mean() - (this.W.fm || 0); }
    // ---------- creating a new war
    static async create(o) {
      const M = G.MAPS[o.map], T = await G.loadTerrain(o.map), seed = o.seed ?? (Math.random() * 1e9) | 0, r = U.rng(seed), red = o.red || M.red;
      const W = {
        v: 1, id: o.id || "w" + seed.toString(36), name: o.name || M.front, map: o.map, red, seed, rs: seed, t: C.start, nid: 0, made: Date.now(),
        opt: { skB: o.skB ?? 1, skR: o.skR ?? 2, samB: o.samB ?? 1, samR: o.samR ?? 1, airB: o.airB ?? 1, airR: o.airR ?? 1, gndB: o.gndB ?? 1, gndR: o.gndR ?? 1, days: o.days ?? C.days, hqAir: true, hqGnd: true, fog: o.fog ?? true, off: o.off || [], mlen: o.mlen ?? 30 },
        side: {}, bases: [], sites: [], sams: [], cos: [], sqs: [], fl: [], pil: [], ships: [], ms: [], news: [], hist: [], marks: [], rsv: [], tsk: { B: {}, R: {} }, cheat: {}, used: {}, wx: { c: 0.35, w: 8, wd: 240, vis: 1, rain: 0, pre: 3, next: 0 }, over: null, played: 0, edge: G.edge(red),
        tl: { B: { ak: 0, gk: 0, sk: 0, jl: 0, vl: 0, st: 0, so: 0 }, R: { ak: 0, gk: 0, sk: 0, jl: 0, vl: 0, st: 0, so: 0 } },
      };
      for (const s of "BR") W.side[s] = { fuel: 0.8, ammo: 0.8, sup: 0.8, veh: 40, jets: 6, mor: 60, lift: 0, op: null, cap: 26, net: 1, pow: 1, lastVeh: 0 };
      W.side.B.lift = 0;
      const w = new War(T, W); w.r = r;
      for (const s of "BR") {
        M[s].b.forEach((b, i) => w.add("bases", { id: w.nid(), s, i, n: b[0], full: M.full[b[0]], x: b[1], y: b[2], rh: b[3], len: b[4], spots: b[5] || 20, uhf: b[6] || 0, vhf: b[7] || 0, tcn: b[8] || "", hq: i === 0 ? 1 : 0, b: [1, 1, 1, 1, 1, 1], cr: [], fx: 0, rt: 0 }));
        for (const q of M[s].o) if (G.SITE[q[0]]) w.addSite(s, q[0], G.nameOk(q[1]) ? q[1] : (T.town(q[2], q[3], 0) || { n: "Site" }).n, q[2], q[3]);
      }
      for (const q of G.RIGS[o.map] || []) w.addSite(q[0], "rig", q[1], q[2], q[3]);
      // RED has two special sites from the first day, that is what the news talks about
      for (const k of ["chem", "scud"]) { const p = w.freeSpot("R", r); if (p) w.addSite("R", k, p[0], p[1], p[2]); }
      { const p = w.freeSpot("B", r); if (p) w.addSite("B", "ref", p[0], p[1], p[2]); const q = w.freeSpot("B", r); if (q) w.addSite("B", "camp", q[0], q[1], q[2]); }
      for (const s of "BR") {
        const den = C.density[s === "B" ? W.opt.samB : W.opt.samR], cnt = { L: 0, M: 0, S: 0 }, kit = G.SAMKIT[s === "B" ? "BLUE" : red];
        for (const q of M[s].s) { const tier = q[0]; if (cnt[tier] >= den[tier]) continue; const sys = red !== M.red && s === "R" ? kit[tier][cnt[tier] % kit[tier].length] : q[1]; cnt[tier]++; w.addSam(s, tier, sys, q[3], q[4]); }
      }
      W.cv = { id: "CV", s: "B", n: M.cvname || M.cvn, hull: M.cvn, x: M.c[0], y: M.c[1], h: 1.2, sp: 18, hp: 1, path: [], home: { x: M.c[0], y: M.c[1] }, rt: 0, tcn: M.cvn.replace(/\D/g, "") + "X" };
      if (M.sea && r.chance(0.9)) w.addShip(M.sea[0], M.sea[1]);
      for (const s of "BR") { const list = G.OOB[s === "B" ? "BLUE" : red]; for (const q of list) if (q[3] === 0) w.addSquadron(s, q[0], q[1], q[2]); else W.rsv.push([s, q[0], q[1], q[2], q[3]]); }
      // the player's own pilot
      const me = w.add("pil", { id: w.nid(), s: "B", n: o.pilot || "Viper One", me: 1, k: 0, g: 0, so: 0, st: "ok", sq: 0, dt: 0 }); W.me = me.id;
      for (const s of "BR") if (w.noHub(s)) { const o = W.sites.filter((q) => q.s === s && q.k === "sup").sort((a, b) => U.dist(b, w.F.f) - U.dist(a, w.F.f))[0], p = w.hubSpot(s, r); if (p) { if (o) w.drop("sites", o); w.addSite(s, "sup", p[0], p[1], p[2]); } }
      W.fm = w.F.mean(); w.deploy(); w.weather(true); w.economy(0); w.record(); w.film();
      w.ev("war", {}); return w;
    }
    static async load(W) { const T = await G.loadTerrain(W.map), w = new War(T, W); w.F.sec.forEach((s, i) => { const q = (W.sec || [])[i] || [80, 80, 0, 0]; s.supB = q[0]; s.supR = q[1]; s.trB = q[2]; s.trR = q[3]; }); delete W.sec; return w; }

    addSite(s, k, n, x, y, st = "ok") { const d = G.SITE[k]; const [X, Y] = d.sea ? [x, y] : this.T.open(x, y, 0.8, this.r, (a, b) => { const n = this.T.snap(a, b, 0.2); return !(n && n.d < 0.09) && [[-0.07, -0.05], [0.07, -0.05], [-0.07, 0.05], [0.07, 0.05]].every((c) => { const g = this.T.cover(a + c[0], b + c[1]); return g === 1 || g === 2; }) && !this.W.sites.some((q) => U.dxy(q.x, q.y, a, b) < 0.7); }); return this.add("sites", { id: this.nid(), s, k, n, x: X, y: Y, rot: d.sea ? 0 : Math.round(this.r() * 8) * 45, b: d.b.map(() => (st === "ok" ? 1 : 0)), st, t0: this.t, seen: s === "B" ? 1 : st === "ok" ? 1 : 0, hit: 0 }); }
    addSam(s, tier, sys, x, y, st = "on") { const q = G.SAMS[sys], [X, Y] = this.T.open(x, y, 1, this.r); return this.add("sams", { id: this.nid(), s, tier, sys, x: X, y: Y, r: q.r, u: q.u, max: q.u, st, cd: 0, off: 0, am: tier === "S" ? 8 : 12, tm: 0, seen: 1, t0: this.t, h: this.r() * 6.28 }); }
    addShip(x, y) { const n = 3; return this.add("ships", { id: this.nid(), s: "R", n: "Missile boats", u: n, max: n, x, y, cx: x, cy: y, h: this.r() * 6.28, sp: 14, seen: 1, sam: 5, cd: 0, hp: 1 }); }
    // a free place for something new, with a name that is not used yet
    spots(s) { return this.T.D.spare[s].filter((p) => !this.W.sites.some((q) => U.dxy(q.x, q.y, p[1], p[2]) < 4 || (q.n === p[0] && q.s === s)) && Math.sign(this.F.at(p[1], p[2])) === (s === "B" ? 1 : -1) && Math.abs(this.F.at(p[1], p[2])) > 0.12); }
    freeSpot(s, r, near) { const L = this.spots(s); if (!L.length) return null; return near ? L.sort((a, b) => U.dxy(a[1], a[2], near.x, near.y) - U.dxy(b[1], b[2], near.x, near.y))[r.int(0, Math.min(3, L.length - 1))] : r.pick(L); }
    // a supply hub belongs behind the front, not at the other end of the country: about 55 miles, with a road
    hubSpot(s, r) { const F = this.F.f, L = this.spots(s).map((p) => [Math.abs(U.dxy(p[1], p[2], F.x, F.y) - 55), p]).sort((a, b) => a[0] - b[0]).slice(0, 9).filter((q) => this.roadTo({ x: q[1][1], y: q[1][2] })); return L.length ? L[r.int(0, Math.min(2, L.length - 1))][1] : null; }
    noHub(s) { return !this.W.sites.some((o) => o.s === s && o.k === "sup" && o.st !== "dead" && U.dist(o, this.F.f) < 92 && this.roadTo(o)); }

    // squadrons go where their jets can land
    fitBase(s, ty, want) { const a = G.AIR[ty], L = this.W.bases.filter((b) => b.s === s), need = a.helo ? 0 : a.big ? 2300 : ty === "AV-8B" || ty === "Su-25" || ty === "A-10C" ? 1300 : 1750; return L[want] && L[want].len >= need ? L[want] : L[0]; }
    addSquadron(s, ty, n, base) {
      const cv = base === "CV", r = this.r, red = this.W.red, sizes = this.W.opt["air" + s]; if (this.W.opt.off.includes(ty)) return null;
      n = G.AIR[ty].aam || G.AIR[ty].ag ? Math.max(4, Math.round(n * [0.7, 1, 1.35][sizes] * (s === "R" ? this.W.edge.n : 1))) : n;
      const L = s === "B" && G.NAMES.sqn[ty], used = this.W.used; let nm; if (L) { const i = (used[ty] = (used[ty] || 0) + 1) - 1; nm = L[i % L.length]; } else { const a = G.AIR[ty], w = a.helo ? "Helicopter Regiment" : a.big ? "Air Wing" : a.can.includes("CAP") ? "Fighter Regiment" : "Attack Regiment"; let k; do k = r.int(3, 190); while (used["r" + k]); used["r" + k] = 1; nm = k + (k % 10 === 1 && k % 100 !== 11 ? "st " : k % 10 === 2 && k % 100 !== 12 ? "nd " : k % 10 === 3 && k % 100 !== 13 ? "rd " : "th ") + w; }
      const q = this.add("sqs", { id: this.nid(), s, ty, nm, b: cv ? "CV" : this.fitBase(s, ty, base).id, n, max: n, out: 0, rep: [], pl: [], k: 0, g: 0, l: 0, so: 0, ci: r.int(0, 11), t0: this.t });
      const p = Math.min(14, Math.ceil(n * 1.15)); for (let i = 0; i < p; i++) q.pl.push(this.newPilot(s, q).id); return q;
    }
    newPilot(s, q) { const red = this.W.red; return this.add("pil", { id: this.nid(), s, n: G.pilotName(this.r, s, red), k: 0, g: 0, so: 0, st: "ok", sq: q.id, dt: 0, xp: U.clamp(1 + this.r.gauss() * 0.12, 0.8, 1.2) }); }

    addCompany(s, kind, x, y, n = C.ground.size[kind]) {
      const A = G.ARMY[s === "B" ? "BLUE" : this.W.red], u = this.W.used, L = G.NAMES.unit[s][kind], k = (u["c" + s + kind] = (u["c" + s + kind] || 0) + 1) - 1, bn = L[Math.floor(k / 4) % L.length], round = Math.floor(k / 4 / L.length), per = 4;
      const nm = s === "B" ? G.NAMES.letter[(k % per) + round * per > 11 ? k % 12 : (k % per) + round * per] + " Company, " + bn : G.NAMES.ord[((k % per) + round * per) % 12] + " " + { tank: "Tank", ifv: "Mech", arty: "Artillery", aa: "Air Defense", sup: "Supply" }[kind] + " Company, " + bn;
      const veh = s === "B" && this.W.map !== "Iraq" && kind === "tank" && Math.floor(k / 4) % 3 === 2 ? "LEO" : A[kind], cap = C.ground.size[kind];
      return this.add("cos", { id: this.nid(), s, kind, v: veh, nm, max: cap, n: Math.min(n, cap), al: (1 << Math.min(n, cap)) - 1, x, y, h: s === "B" ? Math.atan2(this.F.ax, -this.F.ay) : Math.atan2(-this.F.ax, this.F.ay), sp: 0, st: "hold", ord: null, by: 0, byT: 0, path: null, pi: 0, dst: null, mode: "", near: 99, hot: 0, fm: null, go: "", load: 0, tm: 0, seen: 0, onRoad: 0, stuck: 0, mor: 80, sup: 85, dig: 0, k: 0, l: 0, tgt: 0, sec: -1, dmg: 0, t0: this.t, fo: "line", roe: 1, road: 1 });
    }
  }
  G.War = War;
})(globalThis.DCG);
