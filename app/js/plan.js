// Flight plans: base > INGRESS > TARGET > EGRESS > base. Seen from above that is a diamond, and only three points to remember.
// The package flies in on one side of the target and out on the other. One extra point goes around a SAM ring when it must.
(function (G) {
  "use strict";
  const U = G.U;
  Object.assign(G.War.prototype, {
    // o: { home: {x, y}, t: {x, y}, s: side, alt, r: distance of the ingress from the target }
    diamond(o) {
      const { home: H, t: T, s, alt } = o, e = U.other(s), d = U.dxy(H.x, H.y, T.x, T.y), back = U.head(T.x, T.y, H.x, H.y), at = (h, r) => { const p = U.move(T.x, T.y, h, r); return { x: p[0], y: p[1] }; };
      const ri = U.clamp(d * 0.4, 8, (o.r || 21) + 4), half = (d > 50 ? 36 : 30) * (Math.PI / 180), L = this.F;
      let best = null;
      // the whole diamond may lean to one side, away from SAM rings and toward our own ground
      for (const lean of [0, 14, -14, 28, -28, 44, -44]) for (const side of [1, -1]) {
        const b = back + (lean * Math.PI) / 180, I = at(b + half * side, ri), E = at(b - half * side, ri);
        const danger = this.risk(e, I.x, I.y, T.x, T.y, alt) + this.risk(e, T.x, T.y, E.x, E.y, alt) + 0.7 * (this.risk(e, H.x, H.y, I.x, I.y, alt) + this.risk(e, E.x, E.y, H.x, H.y, alt));
        const foe = (p) => (this.sideDir(s) * L.at(U.clamp(p.x, 1, this.T.w - 2), U.clamp(p.y, 1, this.T.h - 2)) < 0 ? 1 : 0), off = [I, E].filter((p) => p.x < 2 || p.y < 2 || p.x > this.T.w - 2 || p.y > this.T.h - 2).length;
        const c = danger + foe(I) * 8 + foe(E) * 6 + Math.abs(lean) * 0.16 + off * 60; if (!best || c < best.c) best = { c, I, E, danger };
      }
      const { I, E } = best, w = [{ k: "IP", x: I.x, y: I.y, alt }, { k: "TGT", x: T.x, y: T.y, alt: o.ta || alt }, { k: "EG", x: E.x, y: E.y, alt }]; w.risk = best.danger; return w;
    },
    // bend a straight leg around SAM rings we know about. Gives back the extra points, none when the way is free
    around(s, alt, big, ax, ay, bx, by) {
      const e = U.other(s), C = G.CFG; let hit = null, hc = 8, R = 0; for (const m of this.W.sams) { if (m.s !== e || m.st === "dead" || !m.u || (s === "B" && !m.seen) || m.tier === "S") continue; const c = C.sam[m.tier]; if (alt < c.min) continue; const r = m.r * (big ? 1 : this.fear(m, { ty: "F-16C" })); if (U.hyp(m.x - ax, m.y - ay) < r * 1.02 || U.hyp(m.x - bx, m.y - by) < r * 1.02) continue; const ch = U.chord(ax, ay, bx, by, m.x, m.y, r); if (ch > hc) { hc = ch; hit = m; R = r; } }
      if (!hit) return []; const h = U.head(ax, ay, bx, by), D = U.dxy(ax, ay, bx, by), S = [1, -1].map((g) => { const q = U.move(hit.x, hit.y, h + (g * Math.PI) / 2, R * 1.12), out = q[0] < 3 || q[1] < 3 || q[0] > this.T.w - 3 || q[1] > this.T.h - 3; return [U.dxy(ax, ay, q[0], q[1]) + U.dxy(q[0], q[1], bx, by) + (out ? 400 : 0) + 0.8 * this.risk(e, ax, ay, q[0], q[1], alt), q]; }).sort((a, b) => a[0] - b[0])[0]; if (S[0] > D * 2.1 + 60) return []; const q = S[1];
      return [{ k: "NAV", x: q[0], y: q[1], alt }];
    },
    // the same for a whole flight plan: at most one point more on the way in and one on the way home
    weave(f) {
      const a = G.AIR[f.ty], max = G.wpMax(f.ty); if (!a.helo && max > 6 && f.wp.length) { const H = this.baseOf(f), p = f.wp[0], z = f.wp[f.wp.length - 1], big = a.big; if (p.k !== "TGT") f.wp.unshift(...this.around(f.s, p.alt || a.alt, big, f.x0, f.y0, p.x, p.y)); if (z.k === "EG") f.wp.push(...this.around(f.s, a.alt, big, z.x, z.y, H.x, H.y)); }
      f.wp = G.wpTrim(f.wp, max); return f;
    },
    // race track. h is the direction of the long side
    track(x, y, h, len, alt, k = "CAP") { const a = U.move(x, y, h, len / 2), b = U.move(x, y, h, -len / 2); return [{ k, x: a[0], y: a[1], alt }, { k: k + "2", x: b[0], y: b[1], alt }]; },
    // fill in lengths and times. v in knots
    timing(f, from) { let t = from, x = f.x0, y = f.y0; const v = G.AIR[f.ty].v; t += 150; for (const p of f.wp) { const d = U.dxy(x, y, p.x, p.y); t += (d / v) * 3600; if (p.k === "HOLD") t += 120; p.t = Math.round(t); x = p.x; y = p.y; } return t; },
    pathLen(f, upto) { let x = f.x0, y = f.y0, d = 0; for (const p of f.wp) { d += U.dxy(x, y, p.x, p.y); x = p.x; y = p.y; if (p.k === upto) break; } return d; },
  });
  // the F-14 has room for three waypoints, and the landing is one of them. All others take as many as you like
  G.wpMax = (ty) => (/F-14/.test(ty || "") ? 2 : 20);
  G.wpTrim = function (wp, max) {
    const P = wp.filter((p) => p.k !== "LAND" && !p.tmp); if (P.length <= max) return wp; const val = { TGT: 9, CAP: 8, ORB: 8, LZ: 8, CAP2: 7, ORB2: 7, IP: 6, NAV: 4, EG: 3, JOIN: 2, SPLIT: 1, HOLD: 0 }, keep = new Set(P.map((p, i) => [val[p.k] ?? 4, -i, p]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, max).map((q) => q[2]));
    return wp.filter((p) => p.tmp || p.k === "LAND" || keep.has(p));
  };
  G.WPN = { TO: "Takeoff", HOLD: "Hold", JOIN: "Join", IP: "Ingress", TGT: "Target", EG: "Egress", SPLIT: "Split", LAND: "Landing", CAP: "Station", CAP2: "Station end", ORB: "Orbit", ORB2: "Orbit end", REF: "Refuel", NAV: "Waypoint", LZ: "Landing zone" };
})(globalThis.DCG);
