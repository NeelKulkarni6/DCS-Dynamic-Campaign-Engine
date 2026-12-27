// SAM sites, short range guns and everything that flies without a pilot (missiles and bombs).
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG;
  const VEL = { L: 2300, M: 1700, S: 1300, aam: 1900, ir: 1500, harm: 1250, cm: 520, bal: 3100 }; // knots

  Object.assign(G.War.prototype, {
    // which SAM sites could shoot at this point now
    samAt(s, x, y, alt) { let p = 0; for (const m of this.W.sams) if (m.s === s && m.st === "on" && m.u > 0 && m.off < this.t && alt > C.sam[m.tier].min && (!C.sam[m.tier].top || alt < C.sam[m.tier].top) && U.hyp(m.x - x, m.y - y) < m.r * 0.9) p++; return p; },
    // danger of a straight leg, used to plan routes: miles inside rings, long range counts more
    risk(s, ax, ay, bx, by, alt) { let p = 0; for (const m of this.W.sams) { if (m.s !== s || m.st === "dead" || !m.u || !m.seen) continue; const c = C.sam[m.tier]; if (alt < c.min || (c.top && alt > c.top)) continue; p += U.chord(ax, ay, bx, by, m.x, m.y, m.r * 0.92) * (m.tier === "L" ? 1 : 1.5); } return p; },

    // the ring on the map is the most a missile can fly. Against a fighter that turns, crews wait until it is much closer
    samReach(m, f) { return G.AIR[f.ty].big ? 0.93 : m.tier === "L" ? 0.62 : m.tier === "M" ? 0.8 : 0.93; },
    samStep(dt) {
      const W = this.W, t = this.t, F = W.fl.filter((f) => f.st === "fly" && f.alt > 80), jam = { B: 0, R: 0 }; void dt;
      for (const m of W.sams) {
        if (m.st === "dead" || !m.u || m.off > t || m.cd > t || m.am < 1) continue; if (m.st === "move") { if (t > m.tm) m.st = "on"; continue; }
        const c = C.sam[m.tier], net = W.side[m.s].net; let best = null, bd = 1e9;
        for (const f of F) { if (f.s === m.s || G.SAFE[f.tk] || (this.imm && this.imm.has(f.id)) || f.alt < c.min || (c.top && f.alt > c.top)) continue; const d = U.hyp(f.x - m.x, f.y - m.y); if (d < bd && d < m.r * this.samReach(m, f) && (f.sh || 0) < 3) { bd = d; best = f; } } if (!best) { m.lk = 0; continue; }
        if (!m.lk) { m.lk = t + 14 + (1 - net) * 60 + this.r() * 12; continue; } if (t < m.lk) continue; // tracking time
        let pk = c.pk * this.skill(m.s) * (0.7 + 0.3 * net) * (G.AIR[best.ty].big ? 1.5 : 1) * (1 - 0.35 * (bd / m.r)); const sead = F.some((f) => f.s !== m.s && (f.tk === "SEAD" || f.tk === "DEAD") && U.hyp(f.x - m.x, f.y - m.y) < 42); if (sead) pk *= 0.62; if (m.s === "R") pk *= 1 - W.side.B.lift * 0.35;
        const n = m.tier === "L" ? 2 : 1; for (let i = 0; i < n; i++) this.launch({ k: "sam", s: m.s, tier: m.tier, sys: m.sys, x: m.x, y: m.y, alt: 200, h: U.head(m.x, m.y, best.x, best.y), v: VEL[m.tier], tf: best.id, pk, by: m.id, w: i * 4 }); m.am--; m.cd = t + (c.cd * (1.7 - 0.7 * net) * m.max) / Math.max(1, m.u) * (0.8 + this.r() * 0.5); best.hits = (best.hits || 0) + 1; void jam;
      }
      // guns: bases, SHORAD companies. Only a danger for those who fly low
      for (const f of F) { if (f.alt > 13500 || G.SAFE[f.tk] || this.r() > 0.5) continue; for (const c of W.cos) if (c.s !== f.s && c.kind === "aa" && c.n && U.hyp(c.x - f.x, c.y - f.y) < 2.4) { if (this.live) this.fx.push({ k: "aaa", x: c.x, y: c.y, f: f.id }); if (this.r() < 0.006 * c.n * this.skill(c.s) * (f.alt < 2000 ? 1.3 : 0.8)) this.hitJet(f, { s: c.s, by: "aaa", x: c.x, y: c.y }); break; } }
    },

    launch(m) { m.t = 0; m.run = 0; m.max = m.max || { sam: (G.SAMS[m.sys] ? G.SAMS[m.sys].r : 20) * 1.12 }[m.k] || 999; this.W.ms.push(m); if (this.live) this.fx.push({ k: "launch", w: m.k, x: m.x, y: m.y, s: m.s }); const f = m.tf && this.get(m.tf); if (f) { f.sh = (f.sh || 0) + 1; this.react(f, m); } },
    missiles(dt) {
      const W = this.W, h = dt / 3600; if (!W.ms.length) return; const keep = [];
      for (const m of W.ms) {
        if (m.w > 0) { m.w -= dt; keep.push(m); continue; } m.t += dt;
        if (m.k === "bomb") { if (m.t < m.f) keep.push(m); else this.impact(m); continue; }
        let tx = m.tx, ty = m.ty, f = null; if (m.tf) { f = this.get(m.tf); if (!f || f.st !== "fly") { if (f) f.sh = Math.max(0, (f.sh || 1) - 1); if (this.recMs) this.recMs(m, "target gone", f); continue; } tx = f.x; ty = f.y; } else if (m.tm) { const o = this.get(m.tm) || W.cv; tx = o.x; ty = o.y; }
        const d = U.hyp(tx - m.x, ty - m.y), st = m.v * h; m.h = U.head(m.x, m.y, tx, ty); m.run += st; if (m.run > m.max) { if (f) f.sh = Math.max(0, (f.sh || 1) - 1); if (this.recMs) this.recMs(m, "out of energy", f); continue; } // out of energy: whoever turns away early enough gets away
        if (d <= st + 0.05) { m.x = tx; m.y = ty; this.impact(m, f); continue; }
        m.x += Math.sin(m.h) * st; m.y -= Math.cos(m.h) * st; if (f) m.alt += (f.alt - m.alt) * Math.min(1, st / d); else if (m.k === "bal") { const D = U.hyp(tx - m.x0, ty - m.y0) || 1, q = 1 - d / D; m.alt = 4 * q * (1 - q) * 200000; } else if (m.k === "cm") m.alt = 120; if (m.t > 420 && m.k !== "bal" && m.k !== "cm") { if (f) f.sh = Math.max(0, (f.sh || 1) - 1); continue; } keep.push(m);
      }
      W.ms = keep;
    },
    impact(m, f) {
      const W = this.W, r = this.r;
      if (f) { f.sh = Math.max(0, (f.sh || 1) - 1); const n = f.ac.filter((a) => a.a).length; if (!n) return; const chance = m.pk * this.dodge(f, m), hit = r() < chance; if (this.recMs) this.recMs(m, hit ? "hit" : "missed", f, chance); if (this.live) this.fx.push({ k: "burst", x: m.x, y: m.y, hit, alt: m.alt }); if (hit) this.hitJet(f, { s: m.s, by: m.k, sam: m.k === "sam" ? m.by : 0, fl: m.k === "aam" || m.k === "ir" ? m.by : 0, p: m.p, sys: m.sys }); return; }
      if (m.k === "harm") { const o = this.get(m.tm); if (!o || o.st === "dead" || (this.imm && this.imm.has(o.id))) return; if (r() < m.pk && o.off < this.t) { o.u = Math.max(0, o.u - r.int(1, 3)); o.off = this.t + r.range(1.2, 4) * 3600; this.credit(m, "sk"); if (this.live) this.fx.push({ k: "bld", o: o.id, x: o.x, y: o.y, i: 0, kill: true }); if (!o.u) this.samDead(o, m); else this.ev("samhit", { s: o.s, sys: o.sys, x: o.x, y: o.y, src: { s: m.s, fl: m.by, p: m.p } }); } else o.off = Math.max(o.off, this.t + C.sam.suppress * (0.6 + r() * 0.8)); return; }
      if (m.k === "bal") { const o = this.get(m.ti); if (this.live) this.fx.push({ k: "boom", x: m.x, y: m.y, big: 1 }); if (!o) return; const pat = W.sams.some((q) => q.s !== m.s && q.tier === "L" && q.st === "on" && q.u && q.off < this.t && U.hyp(q.x - m.x, q.y - m.y) < 30); if (r() < (pat ? 0.72 : 0.25)) { this.ev("scudmiss", { s: m.s, tn: o.n, x: m.x, y: m.y }); return; } const src = { s: m.s, by: "scud" }; if (o.rh !== undefined) this.hitBase(o, 0.55 + r() * 0.4, src); else if (o.k) this.hitSite(o, 0.8 + r() * 0.5, src); this.ev("scudhit", { s: m.s, tn: o.n, x: o.x, y: o.y, id: o.id }); return; }
      if (m.k === "cm") return this.shipHit(m);
      if (m.k === "bomb") return this.bombHit(m);
    },
    samDead(o, src) { o.st = "dead"; o.u = 0; o.t0 = this.t; this.W.tl[src.s].sk++; this.ev("sam", { s: o.s, sys: o.sys, tier: o.tier, x: o.x, y: o.y, id: o.id, src: { s: src.s, fl: src.by || src.fl, p: src.p } }); },
    credit(m, k) { const p = m.p && this.get(m.p); if (p) p.g++; void k; },
  });
  G.VEL = VEL;
})(globalThis.DCG);
