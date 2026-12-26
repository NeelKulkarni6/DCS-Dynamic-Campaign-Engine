// Cheats, in the spirit of DCS Liberation: move the front, repair or break runways, add units, look at RED plans.
(function (G) {
  "use strict";
  const U = G.U;
  Object.assign(G.War.prototype, {
    cheatSet(k, on) { const c = this.W.cheat; c[k] = on ? 1 : 0; this.W.cheated = 1; if (k === "reveal" && on) { for (const o of this.W.sites) o.seen = 1; for (const o of this.W.sams) o.seen = 1; } },
    cheatDo(k, a) {
      const W = this.W, r = this.r; W.cheated = 1;
      if (k === "push") { const S = this.F.sec.filter((s) => s.open).sort((x, y) => U.dxy(x.x, x.y, a.x, a.y) - U.dxy(y.x, y.y, a.x, a.y))[0]; if (!S) return "No active front here."; const d0 = S.d; this.F.push(S.k, U.clamp(a.mi, S.lo - S.d, S.hi - S.d)); for (const c of W.cos) if (c.sec === S.k && c.kind !== "sup" && c.st !== "refit" && c.st !== "fall") { const [u, d] = this.F.uv(c.x, c.y), p = this.F.pos(u, d + S.d - d0), o = this.T.open(p[0], p[1], 0.8, r); c.x = o[0]; c.y = o[1]; c.path = null; c.dst = null; c.tgt = 0; } this.F.trace(); return "The front moved " + Math.abs(Math.round((S.d - d0) * 10) / 10) + " miles."; }
      if (k === "fixbase" || k === "breakbase") { const b = this.get(a.id); if (!b || b.rh === undefined) return "Pick an airfield first."; if (k === "fixbase") { b.b = b.b.map(() => 1); b.cr = []; } else { b.cr = this.rwAims(b).flatMap((p) => [p, p + 60]); this.rwSet(b); } b.was = k === "fixbase"; return b.n + (k === "fixbase" ? " is repaired." : " has a cut runway, closed for " + U.dur(this.rwHours(b)) + "."); }
      if (k === "killsite") { const o = this.get(a.id); if (!o) return "Pick a target first."; if (o.sys) { this.samDead(o, { s: U.other(o.s) }); return o.sys + " site destroyed."; } if (!o.b || o.rh !== undefined) return "Pick a strategic site or a SAM site."; while (this.siteUp(o)) this.hitSite(o, 1, { s: U.other(o.s), by: "cheat" }); return G.SITE[o.k].n + " " + o.n + " destroyed."; }
      if (k === "fixsite") { const o = this.get(a.id); if (!o) return "Pick a target first."; if (o.sys) { o.u = o.max; o.st = "on"; o.off = 0; } else { o.b = o.b.map(() => 1); if (o.st) o.st = "ok"; } return "Repaired."; }
      if (k === "company") { const c = this.spawnCo(a.s, a.kind, false); return c.nm + " is ready at " + this.near(c.x, c.y) + "."; }
      if (k === "squadron") { const q = this.addSquadron(a.s, a.ty, a.n || 12, 0); return q ? q.nm + " lands with " + q.n + " " + G.AIR[a.ty].n + "." : "That aircraft is switched off for this war."; }
      if (k === "stock") { const L = W.side[a.s]; L.fuel = L.ammo = L.sup = 1; L.veh = 90; L.jets = 24; for (const S of this.F.sec) S["sup" + a.s] = 100; return "Depots of " + U.sideName[a.s] + " are full."; }
      if (k === "refit") { for (const c of W.cos) if (c.s === a.s) { c.n = c.max; c.al = (1 << c.max) - 1; c.mor = 95; c.sup = 95; } return "All companies are at full strength."; }
      if (k === "sams") { let n = 0; for (const m of W.sams) if (m.s === a.s && m.st !== "dead") { this.samDead(m, { s: U.other(a.s) }); n++; } return n + " SAM sites destroyed."; }
      if (k === "end") { this.finish(a.s, "time"); return "The war is over."; }
      return "";
    },
  });
})(globalThis.DCG);
