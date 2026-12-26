// The player changes flight plans: move, add and remove waypoints, change heights. Works for every BLUE flight that has not taken off.
(function (G) {
  "use strict";
  const U = G.U;
  Object.assign(G.War.prototype, {
    canEdit(f) { return !!f && f.s === "B" && f.wp && (f.st === "plan" || f.st === "prep") && !G.SUPPORT[f.tk]; },
    canAdd(f, as) { return this.canEdit(f) && f.wp.filter((p) => !p.tmp && p.k !== "LAND").length < G.wpMax(as || f.as || f.ty); },
    // the target itself stays where it is
    canMove(f, p) { return p.k !== "LAND" && !p.tmp && !(p.k === "TGT" && f.tg && f.tg.id); },
    keepRoute(f) { if (!f.wp0) f.wp0 = f.wp.map((p) => ({ ...p })); f.man = 1; },
    // times follow the new distances. A package still meets at its join point
    retime(f, sync = true) {
      const L = f.pk ? this.W.fl.filter((q) => q.pk === f.pk && (q.st === "plan" || q.st === "prep")) : [f]; if (sync && L.length > 1 && L.some((q) => q.wp.some((p) => p.k === "IP"))) this.sync(L, Math.max(this.t + 240, Math.min(...L.map((q) => q.t0)))); else { this.timing(f, f.t0); const g = f.wp.find((p) => p.k === "TGT") || f.wp[0]; if (g) f.tot = g.t; }
    },
    // escorts that fly the same points come along
    movePoint(f, p, x, y) {
      if (!this.canEdit(f) || !this.canMove(f, p)) return false; this.keepRoute(f); const ox = p.x, oy = p.y; x = U.clamp(x, 1, this.T.w - 1); y = U.clamp(y, 1, this.T.h - 1);
      if (f.pk === f.id) for (const g of this.W.fl) if (g !== f && g.pk === f.pk && g.tk === "ESC" && !g.man && (g.st === "plan" || g.st === "prep")) { const q = g.wp.find((z) => z.k === p.k && Math.abs(z.x - ox) < 0.4 && Math.abs(z.y - oy) < 0.4); if (q) { q.x = x; q.y = y; } }
      p.x = x; p.y = y; this.timing(f, f.t0); return true;
    },
    // a new point in front of number i of the visible plan
    addPoint(f, i, x, y) { if (!this.canAdd(f)) return null; this.keepRoute(f); const P = f.wp.filter((p) => !p.tmp && p.k !== "LAND"), at = i < P.length ? f.wp.indexOf(P[i]) : f.wp.length, n = P[Math.min(i, P.length - 1)], q = { k: "NAV", x, y, alt: (n && n.alt) || G.AIR[f.ty].alt }; f.wp.splice(at, 0, q); this.timing(f, f.t0); return q; },
    // turning points and the hold can go. Target and station have to stay
    dropPoint(f, p) { if (!this.canEdit(f) || !["NAV", "HOLD", "SPLIT", "JOIN", "IP", "EG"].includes(p.k) || f.wp.length < 2) return false; this.keepRoute(f); f.wp.splice(f.wp.indexOf(p), 1); this.retime(f); return true; },
    setAlt(f, p, ft) { if (!this.canEdit(f)) return false; this.keepRoute(f); p.alt = U.clamp(U.ft(ft), 200, 48000); return true; },
    resetRoute(f) { if (!f.wp0 || !this.canEdit(f)) return false; f.wp = f.wp0.map((p) => ({ ...p })); delete f.wp0; f.man = 0; if (f.as) f.wp = G.wpTrim(f.wp, G.wpMax(f.as)); this.retime(f); return true; },
    // the player takes another aircraft: the F-14 needs a shorter plan
    flyAs(f, as) { if (!as || as === f.as) return; f.as = as; const max = G.wpMax(as); if (f.wp.filter((p) => !p.tmp && p.k !== "LAND").length > max) { this.keepRoute(f); f.wp = G.wpTrim(f.wp, max); this.retime(f); } else if (max > 6 && f.wp0 && f.man && f.cutAs) { f.wp = f.wp0.map((p) => ({ ...p })); delete f.wp0; f.man = 0; this.retime(f); } f.cutAs = max < 6 && f.wp0 ? 1 : 0; },
  });
})(globalThis.DCG);
