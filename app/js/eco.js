// Depots, factories, repairs, new strategic sites, weather, statistics and the end of the war.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG, E = C.eco;
  const START = { fuel: 3, ammo: 3, fac: 2, pow: 2, sup: 2, net: 5 }; // what a healthy side has. More sites help a little more

  Object.assign(G.War.prototype, {
    // 0 = everything of this kind is gone, 1 = like on day 1
    part(s, eff) { let v = 0; for (const o of this.W.sites) if (o.s === s && G.SITE[o.k].eff === eff && this.siteUp(o)) v += this.siteHp(o); return Math.min(1.25, v / START[eff]); },
    strength(s) { // the number that decides the war, 0 to 1
      let a = 0, b = 0; for (const o of this.W.bases) if (o.s === s) { const w = o.hq ? C.score.hq : C.score.base; b += w; a += w * (this.baseOut(o) ? 0 : 0.4 + 0.6 * this.baseHp(o)); }
      for (const o of this.W.sites) if (o.s === s) { b += C.score.site; a += C.score.site * (this.siteUp(o) ? 0.4 + 0.6 * this.siteHp(o) : 0); } return b ? a / b : 0;
    },
    // your momentum slows RED down: fewer new units, slower repairs
    even(s) { const L = this.W.side[s]; if (!(this.t < (L.evT || 0))) { L.evT = this.t + 3600; L.ev = U.clamp(1 + C.eco.even * (this.strength(U.other(s)) - this.strength(s)) * (1 - Math.min(0.75, 1.5 * this.W.side.B.lift)), 0.6, 1.7); } return L.ev || 1; },
    drag(s) { return s === "R" ? 1 - Math.min(0.8, this.W.side.B.lift * C.player.drag) : 1; },
    economy(dt) {
      const W = this.W, h = dt / 3600, day = U.day(this.t), jetsOf = (s) => U.sum(W.sqs, (q) => (q.s === s ? q.n : 0)), str = { B: this.strength("B"), R: this.strength("R") }, vehOf = (s) => U.sum(W.cos, (c) => (c.s === s ? c.n : 0));
      for (const s of "BR") {
        const L = W.side[s], e = U.other(s); L.str = str[s]; L.pow = 0.35 + 0.65 * Math.min(1, this.part(s, "pow")); L.net = (0.25 + 0.75 * Math.min(1, this.part(s, "net"))) * (s === "R" && this.buff("net") ? 0.45 : 1); L.terror = W.sites.some((o) => o.s === s && o.k === "chem" && this.siteUp(o)) ? 1 : 0;
        const f = Math.sqrt(L.pow), fill = (k, eff, rate) => { L[k] = U.clamp(L[k] + rate * (0.2 + 0.8 * this.part(s, eff)) * f * h, 0, 1); }; fill("fuel", "fuel", E.fuelIn); fill("ammo", "ammo", E.ammoIn); fill("sup", "sup", E.supIn);
        // both countries call up more reserves when they fall behind. That keeps the war going until somebody (you) really decides it
        let behind = U.clamp((str[e] - str[s]) * 1.7 + (vehOf(e) - vehOf(s)) / 260 + (jetsOf(e) - jetsOf(s)) / 170 - (this.sideDir(s) * this.moved()) / 60, -0.45, 1.4); if (behind > 0 && s === "R") behind *= Math.max(0, 1 - 2.2 * W.side.B.lift); if (behind < 0 && s === "B") behind *= Math.max(0, 1 - 2.2 * L.lift); L.mob = 1 + behind;
        const fac = Math.min(1.2, this.part(s, "fac")), up = W.bases.filter((b) => b.s === s && this.baseUp(b)).length, gs = [0.75, 1, 1.3][W.opt["gnd" + s]], as = [0.75, 1, 1.3][W.opt["air" + s]];
        L.veh = Math.min(90, L.veh + E.vehSide[s] * (E.veh + E.vehFac * fac * L.pow + E.vehBase * up) * L.mob * gs * h * this.drag(s) * (s === "R" && this.buff("veh") ? 0.2 : 1)); const nj = U.sum(W.sqs, (q) => (q.s === s && (G.AIR[q.ty].aam || G.AIR[q.ty].ag) && !G.AIR[q.ty].helo ? q.n : 0)), help = U.clamp(1 + (135 - nj) / 65, 0.5, 2.2); /* friends send jets to the side that runs out of them */ L.jets = Math.min(30, L.jets + help * (E.jet + E.jetFac * fac * L.pow) * (1 + E.jetGrow * Math.min(1, this.t / 86400 / C.days)) * L.mob * as * h * this.drag(s));
        const sites = W.sites.filter((o) => o.s === s && this.siteUp(o)).length; L.cap = Math.min(E.companiesMax, Math.round((13 + 2.9 * up + 0.84 * sites + day * 0.26) * gs)); L.up = up; L.sites = sites;
        L.mor = U.clamp(L.mor + ((55 + (str[s] - str[e]) * 40 + L.lift * 30 - L.mor) * h) / 24, 10, 100);
        this.repair(s, h); this.fillSquadrons(s); if (this.every("move" + s, 3600)) this.redeploy(s);
      }
      W.side.B.lift *= Math.pow(0.5, h / C.player.fade);
      for (let i = W.rsv.length - 1; i >= 0; i--) { const q = W.rsv[i]; if (day >= q[4] + 1 || (day === q[4] && U.hour(this.t) >= 6)) { W.rsv.splice(i, 1); const sq = this.addSquadron(q[0], q[1], q[2], q[3]); if (sq) this.ev("arrive", { s: q[0], ty: q[1], n: sq.n, nm: sq.nm, x: this.homeOf(sq).x, y: this.homeOf(sq).y, at: this.homeOf(sq).n }); } }
    },
    repair(s, h) {
      const W = this.W, L = W.side[s], k = E.repair * (0.35 + 0.65 * L.pow) * (0.4 + 0.6 * L.sup) * (L.mob || 1) * h * this.drag(s) * this.even(s), r = this.r, cheat = W.cheat["fix" + s] ? 60 : 1;
      for (const b of W.bases) if (b.s === s) { if (b.cr && b.cr.length) { b.fx = (b.fx || 0) + h; if (b.fx >= this.rwRate(s)) { b.fx = 0; b.cr.splice(this.rwBest(b, b.cr), 1); } this.rwSet(b); } else b.b[0] = 1; for (let i = 1; i < b.b.length; i++) b.b[i] = Math.min(1, b.b[i] + k * cheat); const up = this.baseUp(b); if (b.was === false && up) this.ev("baseup", { s, n: b.n, x: b.x, y: b.y }); b.was = up; }
      for (const o of W.sites.slice()) {
        if (o.s !== s) continue;
        if (o.st === "ok") { if (this.t - o.hit > 7200) for (let i = 0; i < o.b.length; i++) if (o.b[i] > 0.02) o.b[i] = Math.min(1, o.b[i] + k); else if (r() < k * 0.35) o.b[i] = 0.1; }
        else if (o.st === "dead" && this.t - o.t0 > (E.rebuildAfter * (o.pl ? C.player.keep : 1) * 3600 * (cheat > 1 ? 0.02 : 1)) / (L.mob || 1) / this.drag(s)) { if (r() < 0.45 * h * cheat) { if (r() < 0.6 || (this.F.at(o.x, o.y) > 0) !== (s === "B")) { this.moveSite(o); } else { o.st = "build"; o.pl = 0; o.t0 = this.t; this.ev("rebuild", { s, k: o.k, n: o.n, x: o.x, y: o.y, id: o.id }); } } }
        else if (o.st === "build") { let done = true; for (let i = 0; i < o.b.length; i++) { o.b[i] = Math.min(1, o.b[i] + (h / 9) * L.pow * (0.6 + r() * 0.8) * cheat); if (o.b[i] < 0.95) done = false; } if (done) { o.st = "ok"; o.t0 = this.t; this.ev("open", { s, k: o.k, n: o.n, x: o.x, y: o.y, id: o.id }); } }
      }
      // SAM sites get launchers back, lost sites are replaced somewhere else after a day and a half
      for (const m of W.sams.slice()) { if (m.s !== s) continue; if (m.st === "dead") { if (this.t - m.t0 > 34 * 3600 * (cheat > 1 ? 0.02 : 1)) { this.drop("sams", m); this.newSam(s, m.tier, m.sys); } } else if (m.u < m.max && r() < 0.07 * h * (0.4 + 0.6 * L.sup) * cheat) m.u++; if (m.am < 12 && m.cd < this.t) m.am = Math.min(12, m.am + 3 * h); }
      // a side opens a new strategic site now and then
      const n = W.sites.filter((o) => o.s === s).length; if (n < E.maxSites && r() < (h / E.newSite) * (0.5 + 0.5 * L.pow) * (L.mob || 1) * this.drag(s)) this.newSite(s);
    },
    moveSite(o) { o.pl = 0; if (G.SITE[o.k].sea) { o.st = "build"; o.t0 = this.t; this.ev("rebuild", { s: o.s, k: o.k, n: o.n, x: o.x, y: o.y, id: o.id }); return; } const s = o.s, p = (o.k === "sup" && this.hubSpot(s, this.r)) || this.freeSpot(s, this.r); if (!p) { o.st = "build"; o.t0 = this.t; return; } const k = o.k; this.drop("sites", o); const q = this.addSite(s, k, p[0], p[1], p[2], "build"); q.seen = s === "B" ? 1 : 0; this.ev("newsite", { s, k, n: q.n, x: q.x, y: q.y, id: q.id, hidden: s === "R" }); },
    newSite(s) { const hub = this.noHub(s) && this.hubSpot(s, this.r), p = hub || this.freeSpot(s, this.r); if (!p) return; const L = this.W.sites.filter((o) => o.s === s), pool = (s === "R" ? ["drone", "scud", "chem", "ref", "sat", "camp", "fuel", "ammo", "sup", "fac", "ew"] : ["drone", "ref", "sat", "camp", "fuel", "ammo", "sup", "fac", "ew"]).filter((k) => L.filter((o) => o.k === k).length < (["chem", "scud"].includes(k) ? 1 : 3)); const k = hub ? "sup" : this.r.weighted(pool, (q) => 1 / (1 + L.filter((o) => o.k === q).length)), q = this.addSite(s, k, p[0], p[1], p[2], "build"); q.seen = s === "B" ? 1 : 0; this.ev("newsite", { s, k, n: q.n, x: q.x, y: q.y, id: q.id, hidden: s === "R" }); return q; },
    newSam(s, tier, sys) { const L = this.W.sites.filter((o) => o.s === s && this.siteUp(o)).concat(this.W.bases.filter((b) => b.s === s)), o = this.r.pick(L); if (!o) return; const a = this.r() * 6.28, d = tier === "L" ? this.r.range(4, 12) : tier === "M" ? this.r.range(2, 6) : this.r.range(1, 2.2), p = this.T.open(o.x + Math.sin(a) * d, o.y + Math.cos(a) * d, 2, this.r, (x, y) => (this.F.at(x, y) > 0.1 && s === "B") || (this.F.at(x, y) < -0.1 && s === "R")); const m = this.addSam(s, tier, sys, p[0], p[1]); m.seen = s === "B" ? 1 : 0; this.ev("newsam", { s, sys, x: m.x, y: m.y, id: m.id }); },
    // overrun by ground troops: strategic sites and SAM sites on the wrong side of the line are lost
    overrun() { for (const s of "BR") { const q = this.sideDir(s); for (const o of this.W.sites) if (o.s === s && o.st !== "dead" && !G.SITE[o.k].sea && this.F.at(o.x, o.y) * q < -0.22) { o.b.fill(0); o.st = "dead"; o.t0 = this.t; this.ev("siteover", { s, k: o.k, n: o.n, x: o.x, y: o.y, id: o.id }); } for (const m of this.W.sams) if (m.s === s && m.st !== "dead" && this.F.at(m.x, m.y) * q < -0.12) { const u = m.u; this.drop("sams", m); if (u) this.newSam(s, m.tier, m.sys); } } },

    // damage to buildings. Returns true when the target went down for good
    hitSite(o, power, src) {
      if (o.st === "dead" || (this.imm && this.imm.has(o.id) && src.by !== "dcs")) return false; const d = G.SITE[o.k].b, up = o.b.map((h, i) => [h, i]).filter((q) => q[0] > 0.02); if (!up.length) return false; const was = this.siteUp(o); const q = this.r.weighted(up, (z) => d[z[1]][6] * (0.4 + z[0])); const i = q[1]; o.b[i] = Math.max(0, o.b[i] - power); o.hit = this.t; if (o.b[i] <= 0.03) o.b[i] = 0;
      if (this.live) this.fx.push({ k: "bld", o: o.id, i, x: o.x, y: o.y, kill: o.b[i] === 0 }); if (this.siteHp(o) <= 0.3 && (was || o.st === "build")) { o.st = "dead"; o.t0 = this.t; this.W.tl[src.s].st++; this.ev("site", { s: o.s, k: o.k, n: o.n, x: o.x, y: o.y, id: o.id, src }); return true; } return false;
    },
    // a bomb on the runway. a: place along it in metres from the middle, or nothing for "where it hurts most"
    crater(b, src, a) {
      if (this.imm && this.imm.has(b.id) && src.by !== "dcs") return false; const was = this.baseUp(b), r = this.r; b.cr = b.cr || []; if (a === undefined) { const A = this.rwAims(b), q = A.filter((p) => !b.cr.some((c) => Math.abs(c - p) < 160)); a = r.pick(q.length ? q : A) + r.gauss() * 55; }
      if (b.cr.length < 8) b.cr.push(Math.round(U.clamp(a, -b.len / 2, b.len / 2))); this.rwSet(b); b.hit = this.t; if (this.live) this.fx.push({ k: "crater", o: b.id, x: b.x, y: b.y, a, h: (b.rh * Math.PI) / 180 });
      if (was && !this.baseUp(b)) { b.was = false; this.W.tl[src.s].st++; this.ev("runway", { s: b.s, n: b.n, hq: b.hq, x: b.x, y: b.y, id: b.id, src, hours: this.rwHours(b) }); return true; } return false;
    },
    // squadrons do not wait for days at a closed runway: one after the other they move to another base, and come back later
    redeploy(s) {
      const W = this.W; for (const q of W.sqs) {
        if (q.s !== s || q.b === "CV") continue; const b = this.get(q.b), a = G.AIR[q.ty], need = a.helo ? 0 : a.big ? 2300 : 1300; if (a.helo) continue;
        if (q.hb && q.hb !== q.b) { const h = this.get(q.hb); if (h && this.baseUp(h) && !(h.cr || []).length && this.t - (h.hit || 0) > 8 * 3600 && this.r() < 0.3) { this.ev("moved", { s, nm: q.nm, ty: q.ty, n: h.n, back: 1, x: h.x, y: h.y }); q.b = h.id; q.hb = 0; } continue; }
        if (this.baseUp(b) || this.t - (b.hit || 0) < 5 * 3600 || this.rwHours(b) < 12 || this.r() > 0.35 || q.n < 2) continue;
        const L = W.bases.filter((o) => o.s === s && o !== b && this.baseUp(o) && o.len >= need && W.sqs.filter((z) => z.b === o.id).length < 6).sort((x, y) => U.dist(x, b) - U.dist(y, b)); if (!L.length) continue; q.hb = b.id; q.b = L[0].id; for (let i = 0; i < Math.max(0, q.n - q.out - q.rep.length); i++) q.rep.push(this.t + (5 + this.r() * 4) * 3600); this.ev("moved", { s, nm: q.nm, ty: q.ty, n: L[0].n, x: L[0].x, y: L[0].y });
      }
    },
    hitBase(b, power, src, part) { if (this.imm && this.imm.has(b.id) && src.by !== "dcs") return false; const i = part ?? (this.r() < 0.45 ? 0 : 1 + Math.floor(this.r() * 5)); if (!i) return this.crater(b, src); const was = this.baseUp(b); b.b[i] = Math.max(0, b.b[i] - power * 0.8); b.hit = this.t; if (this.live) this.fx.push({ k: "bld", o: b.id, i, x: b.x, y: b.y, kill: b.b[i] === 0 });
      if (i >= 2 && i <= 4 && this.r() < 0.4) { const q = this.W.sqs.filter((z) => z.b === b.id && z.n - z.out > 0); if (q.length) { const z = this.r.pick(q); z.n--; z.l++; this.W.tl[b.s].jl++; this.W.tl[src.s].gk++; this.ev("parked", { s: b.s, n: b.n, ty: z.ty, x: b.x, y: b.y, src }); } }
      if (was && !this.baseUp(b)) { b.was = false; this.W.tl[src.s].st++; this.ev("base", { s: b.s, n: b.n, hq: b.hq, x: b.x, y: b.y, id: b.id, src }); return true; } return false; },

    fillSquadrons(s) { const L = this.W.side[s]; for (const q of this.W.sqs) { if (q.s !== s) continue; for (let i = q.rep.length - 1; i >= 0; i--) if (q.rep[i] <= this.t) q.rep.splice(i, 1); } if (L.jets >= 1) { const c = this.W.sqs.filter((q) => q.s === s && q.n < q.max && (q.ty !== "UH-60" || L.jets > 8)).sort((a, b) => a.n / a.max - b.n / b.max)[0]; if (c) { L.jets--; c.n++; while (c.pl.length < Math.min(14, c.n * 1.1)) c.pl.push(this.newPilot(s, c).id); } } },
    ready(q) { return Math.max(0, q.n - q.out - q.rep.length); }, // jets that can fly now

    // ---------- ballistic missiles
    scuds(only) { const W = this.W; for (const o of W.sites) if (o.k === "scud" && this.siteUp(o) && (only ? o === only : this.r() < 0.13) && !W.cheat["freeze" + o.s]) { const e = U.other(o.s), L = W.bases.filter((b) => b.s === e && U.dist(b, o) < 330).concat(W.sites.filter((q) => q.s === e && this.siteUp(q) && U.dist(q, o) < 330)); if (!L.length) continue; const n = only ? 3 : this.r.int(1, 3); const g = this.r.pick(L); this.ev("scud", { s: o.s, n, x: o.x, y: o.y, tn: g.n, id: g.id }); for (let i = 0; i < n; i++) W.ms.push({ k: "bal", s: o.s, x: o.x, y: o.y, alt: 0, h: U.head(o.x, o.y, g.x, g.y), v: 3100, tx: g.x + this.r.gauss() * 0.3, ty: g.y + this.r.gauss() * 0.3, ti: g.id, w: i * 25, x0: o.x, y0: o.y }); } },

    // ---------- weather changes slowly and is used by the mission files too
    weather(first) {
      const w = this.W.wx, r = this.r, cold = this.W.map === "Kola", dry = { Syria: 0.75, Caucasus: 1.25, PersianGulf: 0.45, SinaiMap: 0.4, Iraq: 0.45, Kola: 1.35, GermanyCW: 1.35 }[this.W.map];
      if (first) { w.c = U.clamp(r() * 0.7 * dry, 0.02, 0.95); w.w = 4 + r() * 10; w.wd = r() * 360; } else { w.c = U.clamp(w.c + (0.33 * dry - w.c) * 0.05 + r.gauss() * 0.17, 0, 1); w.w = U.clamp(w.w + r.gauss() * 3, 1, 30); w.wd = (w.wd + r.gauss() * 25 + 360) % 360; }
      w.rain = w.c > 0.8 ? (cold ? 2 : 1) : 0; w.vis = w.rain ? 0.45 : w.c > 0.62 ? 0.75 : 1; w.pre = Math.round(w.c * 9); w.nm = w.rain === 2 ? "Snow" : w.rain ? "Rain" : ["Clear", "Few clouds", "Scattered clouds", "Broken clouds", "Overcast"][Math.min(4, Math.floor(w.c * 5.2))];
    },

    // ---------- numbers over time, once an hour
    record() {
      const W = this.W, c = (s) => { const L = W.cos.filter((q) => q.s === s), J = W.sqs.filter((q) => q.s === s && (G.AIR[q.ty].aam || G.AIR[q.ty].ag || G.AIR[q.ty].ir)); return [L.length, U.sum(L, (q) => q.n), U.sum(J, (q) => q.n), Math.round(this.strength(s) * 100), W.sams.filter((q) => q.s === s && q.st !== "dead").length, W.fl.filter((f) => f.s === s && f.st === "fly").length]; };
      W.hist.push([Math.round(this.t / 360) / 10, ...c("B"), ...c("R"), Math.round(this.moved() * 10) / 10, W.tl.B.ak, W.tl.R.ak]);
    },
    // knocked out completely, held down for a day, or the last day is over
    checkEnd() {
      const W = this.W; if (W.over) return; const out = (s) => W.bases.every((b) => b.s !== s || this.baseOut(b)) && W.sites.every((o) => o.s !== s || !this.siteUp(o));
      for (const s of "RB") {
        if (out(s)) return this.finish(U.other(s), "all"); const lim = s === "R" ? C.score.red : C.score.collapse, q = this.strength(s), f = W.fall && W.fall.s === s ? W.fall : null, nm = s === "R" ? "RED" : "BLUE";
        if (q <= lim && !f) { W.fall = { s, t: Math.round(this.t) }; this.note(nm + " is about to give up", U.other(s), undefined, undefined, "alarm"); this.story("wire", nm + " is about to give up", "Only " + Math.round(q * 100) + " percent of its bases and sites still work. If it does not get back on its feet within a day, this war is over.", "field", undefined, undefined, 3, U.other(s), 1); }
        else if (f && q <= lim + 0.04) { if (this.t - f.t >= C.score.hold * 3600) return this.finish(U.other(s), "all"); } else if (f) { W.fall = null; this.note(nm + " is back on its feet", s, undefined, undefined, "alarm"); }
      }
      if (this.t >= W.opt.days * 86400) { const b = this.strength("B"), r = this.strength("R"), d = b - r; this.finish(Math.abs(d) < 0.035 ? "" : d > 0 ? "B" : "R", "time"); }
    },
    finish(s, why) { const W = this.W, b = this.strength("B"), r = this.strength("R"); W.over = { s, why, b: Math.round(b * 100), r: Math.round(r * 100), t: this.t }; this.ev("end", { s, why }); this.record(); },
  });
})(globalThis.DCG);
