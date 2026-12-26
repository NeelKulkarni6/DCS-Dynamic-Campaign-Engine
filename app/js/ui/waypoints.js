// Drag waypoints with the mouse, on the big map and in the briefing.
(function (G) {
  "use strict";
  const X = G.UI, U = G.U; const wps = (h) => h.k === "wp" || h.k === "leg";
  // pressed on a point? Gives back what is being dragged
  X.wpDown = function (v, p, btn) { if (btn) return null; const h = v.pick(p[0], p[1], wps); if (!h) return null; const w = X.A.w, f = w.get(h.id); if (!w.canEdit(f)) return null; let q = h.p; if (h.k === "leg") { const [x, y] = v.toWorld(h.x, h.y); q = w.addPoint(f, h.i, x, y); if (!q) { if (!w.canAdd(f)) X.toast("The F-14 takes three waypoints, and the landing is one of them.", true); return null; } } v.drag = q; v.follow = 0; return { f, p: q, fresh: h.k === "leg", at: p, moved: false }; };
  X.wpMove = function (v, d, p) { if (!d.moved && U.hyp(p[0] - d.at[0], p[1] - d.at[1]) < 3) return; d.moved = true; const [x, y] = v.toWorld(p[0], p[1]); if (!X.A.w.movePoint(d.f, d.p, x, y)) d.dead = 1; };
  X.wpUp = function (v, d) { v.drag = null; const w = X.A.w; w.retime(d.f); X.routeChanged(d.f); if (!d.moved && !d.fresh) X.toast((G.WPN[d.p.k] || "Waypoint") + ": hold the mouse button and drag it. Right click removes it."); };
  // right click on a point takes it out
  X.wpRight = function (v, p) { const h = v.pick(p[0], p[1], (q) => q.k === "wp"); if (!h) return false; const w = X.A.w, f = w.get(h.id); if (!w.dropPoint(f, h.p)) X.toast("This point has to stay.", true); else X.routeChanged(f); return true; };
  X.routeChanged = function () { const A = X.A; if (A.over === "brief") { X.refresh(); const b = document.querySelector("#brr"); if (b) b.hidden = !A.briefF || !A.briefF.man; } else { X.dock(); A.cmdBar(); } };
  // the map in the briefing: drag points, pan, zoom
  X.wpCanvas = function (cv, v) {
    let d = null, pan = null; const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * v.W) / r.width, ((e.clientY - r.top) * v.H) / r.height]; }; cv.style.touchAction = "none";
    cv.addEventListener("pointerdown", (e) => { const p = at(e); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } d = X.wpDown(v, p, e.button); if (!d && e.button === 0) pan = p; }); cv.addEventListener("pointermove", (e) => { const p = at(e); if (d) X.wpMove(v, d, p); else if (pan) { v.x -= (p[0] - pan[0]) / v.k; v.y -= (p[1] - pan[1]) / v.k; v.clampView(); pan = p; } else cv.style.cursor = v.pick(p[0], p[1], wps) ? "grab" : ""; });
    const up = () => { if (d) X.wpUp(v, d); d = pan = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("contextmenu", (e) => { e.preventDefault(); X.wpRight(v, at(e)); }); cv.addEventListener("wheel", (e) => { e.preventDefault(); const p = at(e); v.zoomAt(p[0], p[1], Math.exp(-U.clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * 0.0022)); }, { passive: false });
  };
})(globalThis.DCG);
