// Small helpers shared by everything. World coordinates are nautical miles: x to the east, y to the SOUTH (like a screen),
// measured from the top left corner of the map picture. Time is seconds since day 1, 00:00.
globalThis.window = globalThis.window || globalThis;
globalThis.DCG = globalThis.DCG || {};
(function (G) {
  "use strict";
  const U = (G.U = {});
  U.NM = 1852; // metres in one nautical mile
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.hyp = (a, b) => Math.sqrt(a * a + b * b); // much faster than Math.hypot
  U.dist = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); };
  U.dxy = (ax, ay, bx, by) => { const x = ax - bx, y = ay - by; return Math.sqrt(x * x + y * y); };
  U.sum = (a, f) => { let s = 0; for (const x of a) s += f ? f(x) : x; return s; };
  U.other = (s) => (s === "B" ? "R" : "B");
  U.sideName = { B: "BLUE", R: "RED" };
  // heading in radians, 0 = north, clockwise
  U.head = (ax, ay, bx, by) => Math.atan2(bx - ax, ay - by);
  U.ft = (h) => (h > 2000 ? Math.round(h / 1000) * 1000 : Math.round(h / 100) * 100); // heights people can remember
  U.deg = (r) => ((r * 180) / Math.PI + 360) % 360;
  U.move = (x, y, h, d) => [x + Math.sin(h) * d, y - Math.cos(h) * d];
  U.wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  U.turn = (h, want, max) => { const d = U.wrap(want - h); return h + U.clamp(d, -max, max); };
  U.cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  U.pad = (n, k = 2) => String(n).padStart(k, "0");
  U.pct = (v) => Math.round(v * 100);
  U.num = (n) => Math.round(n).toLocaleString("en-US");
  U.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // random numbers with a state that can be saved, so a war can be stored and continued
  U.rng = function (seed) {
    const r = function () {
      r.s = (r.s + 0x6d2b79f5) | 0;
      let t = Math.imul(r.s ^ (r.s >>> 15), 1 | r.s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.s = seed | 0;
    r.range = (a, b) => a + (b - a) * r();
    r.int = (a, b) => a + Math.floor((b - a + 1) * r());
    r.pick = (a) => a[Math.floor(r() * a.length)];
    r.chance = (p) => r() < p;
    r.gauss = () => (r() + r() + r() + r() - 2) * 0.866; // about normal, sigma 0.5
    r.weighted = (a, f) => { let s = 0; const w = a.map((x) => { const v = Math.max(0, f(x)); s += v; return v; }); if (s <= 0) return a[0]; let k = r() * s; for (let i = 0; i < a.length; i++) { k -= w[i]; if (k <= 0) return a[i]; } return a[a.length - 1]; };
    return r;
  };

  // the same number for the same pair every time
  G.hash2 = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // miles of the segment a-b that lie inside the circle c (x, y, r)
  U.chord = function (ax, ay, bx, by, cx, cy, r) {
    const dx = bx - ax, dy = by - ay, fx = ax - cx, fy = ay - cy;
    const A = dx * dx + dy * dy || 1e-9, B = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - r * r, q = B * B - 4 * A * C;
    if (q <= 0) return 0;
    const s = Math.sqrt(q), t0 = U.clamp((-B - s) / 2 / A, 0, 1), t1 = U.clamp((-B + s) / 2 / A, 0, 1);
    return (t1 - t0) * Math.sqrt(A);
  };

  // clock and calendar
  U.day = (t) => Math.floor(t / 86400) + 1;
  U.hour = (t) => (t % 86400) / 3600;
  U.hm = (t) => { const m = Math.floor((t % 86400) / 60); return U.pad(Math.floor(m / 60)) + ":" + U.pad(m % 60); };
  U.hms = (t) => U.hm(t) + ":" + U.pad(Math.floor(t % 60));
  U.stamp = (t) => "Day " + U.day(t) + ", " + U.hm(t);
  U.span = (s) => { s = Math.max(0, s); const m = Math.round(s / 60); return m < 60 ? m + " min" : m < 2880 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : Math.round(m / 1440) + " days"; };
  // 0 at night, 1 in full day, smooth in between
  U.daylight = (t) => { const h = U.hour(t); return U.clamp(Math.min((h - 5) / 1.6, (19.6 - h) / 1.6), 0, 1); };

  // compass words
  const DIR = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
  U.compass = (h) => DIR[Math.round(U.deg(h) / 45) % 8];

  // binary heap for path search
  U.Heap = class {
    constructor() { this.a = []; }
    get size() { return this.a.length; }
    push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (l + 1 < a.length && a[l + 1][0] < a[m][0]) m = l + 1; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
  };

  // DCS metres <-> latitude and longitude (transverse Mercator on WGS84, inverse only)
  U.latlon = function (P, east, north) {
    const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), ep = e2 / (1 - e2), M = (north - P.fn) / P.k;
    const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const p1 = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu);
    const s = Math.sin(p1), c = Math.cos(p1), t = Math.tan(p1), C = ep * c * c, T = t * t, N = a / Math.sqrt(1 - e2 * s * s), R = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5, D = (east - P.fe) / (N * P.k);
    const la = p1 - ((N * t) / R) * ((D * D) / 2 - ((5 + 3 * T + 10 * C - 4 * C * C - 9 * ep) * D ** 4) / 24 + ((61 + 90 * T + 298 * C + 45 * T * T - 252 * ep - 3 * C * C) * D ** 6) / 720);
    const lo = (D - ((1 + 2 * T + C) * D ** 3) / 6 + ((5 - 2 * C + 28 * T - 3 * C * C + 8 * ep + 24 * T * T) * D ** 5) / 120) / c;
    return [(la * 180) / Math.PI, P.lon0 + (lo * 180) / Math.PI];
  };
  U.fromLatLon = function (P, la, lo) { // the other way round: [east, north]
    const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), ep = e2 / (1 - e2), p = (la * Math.PI) / 180, s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), N = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep * c * c, A = (((lo - P.lon0) * Math.PI) / 180) * c;
    const M = a * ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 ** 3) / 256) * p - ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * p) + ((15 * e2 * e2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * p) - ((35 * e2 ** 3) / 3072) * Math.sin(6 * p));
    return [P.fe + P.k * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5) / 120), P.fn + P.k * (M + N * t * ((A * A) / 2 + ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6) / 720))];
  };
  // "about 7 hours", "about 2 and a half days"
  U.dur = (h) => { if (h < 1.5) return "about an hour"; if (h < 22) return "about " + Math.round(h) + " hours"; const d = Math.round(h / 12) / 2, w = Math.floor(d); return d <= 1 ? "about a day" : d === w ? "about " + d + " days" : "about " + w + " and a half days"; };
  U.dms = function (v, pos, neg, w) { const s = v < 0 ? neg : pos; v = Math.abs(v); const d = Math.floor(v), m = (v - d) * 60; return s + " " + U.pad(d, w) + " " + U.pad(m.toFixed(3), 6); };
})(globalThis.DCG);
