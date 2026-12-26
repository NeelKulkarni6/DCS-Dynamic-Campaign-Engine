// Draws the ground when you zoom in: small square tiles made from the terrain data (cover, roads, rivers, towns), kept in memory.
// Two styles like in DCS: "f10" (map) and "sat" (satellite). Far out the ready made picture is used instead.
(function (G) {
  "use strict";
  const U = G.U, N = 256;
  // The slow part of a tile, pixel by pixel. It also runs in helper threads, so it uses nothing from outside
  function kernel() {
    const N = 256, U = { clamp: (v, a, b) => (v < a ? a : v > b ? b : v) }, hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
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
    // smooth noise that repeats every 256 points
    const noise = (() => { const r = U.rng(7), a = new Float32Array(N * N), b = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = r(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += a[((y + j) & 255) * N + ((x + i) & 255)] * (i && j ? 1 : i || j ? 2 : 4); b[y * N + x] = s / 16; } let lo = 1, hi = 0; for (const v of b) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < b.length; i++) b[i] = (b[i] - lo) / (hi - lo); return b; })();
    const no = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), k = (j & 255) * N, l = ((j + 1) & 255) * N, p = i & 255, q = (i + 1) & 255; return (noise[k + p] * (1 - u) + noise[k + q] * u) * (1 - v) + (noise[l + p] * (1 - u) + noise[l + q] * u) * v; };
    // fields and streets of one area share a direction
    const turn = (x, y) => { const a = Math.floor((x + (no(x * 1.3 + 5, y * 1.3) - 0.5) * 0.7) / 0.85), b = Math.floor((y + (no(x * 1.3, y * 1.3 + 44) - 0.5) * 0.7) / 0.85); return hash(a, b) * 3.1; };

    // colors per class: water open field forest town steep river. Tan only for the desert maps, green for Caucasus and Germany, cold green for Kola
    const COL = {
      f10: { dry: [[62, 140, 150], [224, 200, 138], [206, 199, 128], [166, 176, 112], [214, 172, 142], [186, 152, 98], [92, 150, 160]], green: [[58, 134, 142], [194, 209, 147], [205, 216, 150], [142, 172, 108], [207, 187, 163], [160, 162, 120], [84, 146, 160]], cold: [[58, 125, 147], [176, 195, 153], [190, 205, 153], [135, 163, 118], [200, 187, 170], [168, 173, 160], [78, 137, 161]] },
      sat: { dry: [[30, 62, 82], [172, 148, 112], [116, 116, 70], [82, 90, 54], [142, 130, 114], [134, 114, 88], [50, 84, 92]], green: [[28, 58, 72], [102, 117, 67], [120, 133, 74], [46, 66, 40], [134, 128, 116], [98, 99, 76], [44, 74, 80]], cold: [[26, 55, 75], [102, 109, 80], [112, 121, 75], [42, 62, 42], [128, 126, 118], [111, 112, 100], [40, 72, 88]] },
    };


    let E = null; const cover = (x, y) => { const i = Math.floor(x * E.mpx), j = Math.floor(y * E.mpx); return i < 0 || j < 0 || i >= E.mw || j >= E.mh ? 0 : E.mask[j * E.mw + i]; };
    return { hash, turn, init(e) { E = e; }, pixels(style, k, ti, tj) {
      const S = Math.pow(2, k), d = new Uint8ClampedArray(N * N * 4), P = COL[style][E.look], B = E.px[style], ppn = N / S, X0 = ti * S, Y0 = tj * S, st = S / N, sat = style === "sat", bx = B.w / E.w, by = B.h / E.h, far = ppn < 40;
      const w1 = 2.1, amp = 0.16, f2 = 9, amp2 = 0.05, f3 = 60, amp3 = 0.012, mix = sat ? U.clamp(0.25 + (ppn - 16) / 160, 0.25, 0.62) : U.clamp(0.35 + (ppn - 16) / 120, 0.35, 0.8), g1 = ppn * 0.42, det = U.clamp((ppn - 90) / 500, 0, 1); let towns = 0, woods = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const wx = X0 + (x + 0.5) * st, wy = Y0 + (y + 0.5) * st; let nx = no(wx * w1, wy * w1) - 0.5, ny = no(wx * w1 + 91, wy * w1 + 37) - 0.5, ax = nx * amp, ay = ny * amp; const n2 = no(wx * f2 + 13, wy * f2) - 0.5; ax += n2 * amp2 * 2; ay += (no(wx * f2, wy * f2 + 71) - 0.5) * amp2 * 2; if (!far) { ax += (no(wx * f3, wy * f3 + 5) - 0.5) * amp3 * 2; ay += (no(wx * f3 + 50, wy * f3) - 0.5) * amp3 * 2; }
        const cl = cover(wx + ax, wy + ay), q = P[cl];
        // color of the ready made picture, smooth
        const u = U.clamp(wx * bx - 0.5, 0, B.w - 1.01), v = U.clamp(wy * by - 0.5, 0, B.h - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, o = (j * B.w + i) * 4, o2 = o + B.w * 4; let r = (B.d[o] * (1 - a) + B.d[o + 4] * a) * (1 - b) + (B.d[o2] * (1 - a) + B.d[o2 + 4] * a) * b, g = (B.d[o + 1] * (1 - a) + B.d[o + 5] * a) * (1 - b) + (B.d[o2 + 1] * (1 - a) + B.d[o2 + 5] * a) * b, z = (B.d[o + 2] * (1 - a) + B.d[o + 6] * a) * (1 - b) + (B.d[o2 + 2] * (1 - a) + B.d[o2 + 6] * a) * b;
        let m = cl === 0 ? Math.max(mix, 0.75) : cl === 6 ? 0.25 : mix, s = 1; const fine = no(x * 0.9 + ti * 31, y * 0.9 + tj * 17) - 0.5, mid = no(wx * 26, wy * 26) - 0.5;
        if (cl === 0) s = 1 + n2 * 0.06; else if (cl === 1) { s = 1 + mid * (sat ? 0.2 : 0.07) + fine * (sat ? 0.1 : 0.04) + n2 * (sat ? 0.2 : 0.05); const pt = no(wx * 5.3 + 17, wy * 5.3) - 0.5; if (sat) { r *= 1 + pt * 0.1; z *= 1 - pt * 0.12; }
          if (E.desert) { const wa = Math.abs(no(wx * 1.7 + 60 + n2 * 0.5, wy * 1.7) - 0.5); if (wa < 0.035) s *= 0.8 + wa * 5.7; s += Math.sin((wx + n2 * 0.06) * 46 + (wy + ny * 0.4) * 30) * 0.018; }
          else { const f0 = no(wx * 0.85 + 40, wy * 0.85 + 80), fw = U.clamp((f0 - 0.4) / 0.12, 0, 1); if (fw > 0) { const rt = turn(wx, wy), ca = Math.cos(rt), sa = Math.sin(rt), fu = (wx * ca + wy * sa) / 0.1, fv = (-wx * sa + wy * ca) / 0.045, pu = Math.floor(fu), f1 = fv + 0.5 * hash(pu, 9), pv = Math.floor(f1), h = hash(pu + 31, pv); s += fw * (h - 0.5) * (sat ? 0.3 : 0.07); if (sat && h > 0.66) { r *= 1 - 0.14 * fw; z *= 1 - 0.2 * fw; } if (ppn > 60) { const e = Math.min(fu - pu, 1 - fu + pu) * 0.1 * ppn, e2 = Math.min(f1 - pv, 1 - f1 + pv) * 0.045 * ppn; if (Math.min(e, e2) < 0.8) s *= 1 - 0.14 * fw; } } } }
        else if (cl === 2) { // fields: long plots with their own shade
          const rt = turn(wx, wy), ca = Math.cos(rt), sa = Math.sin(rt), fu = (wx * ca + wy * sa) / 0.13, fv = (-wx * sa + wy * ca) / 0.052, pu = Math.floor(fu), pv = Math.floor(fv + 0.4 * hash(pu, 5)), h = hash(pu, pv); s = 1 + (h - 0.5) * (sat ? 0.42 : 0.13) + fine * 0.05; if (sat && h > 0.72) { r = r * 0.8 + 20; g = g * 0.86 + 26; z *= 0.7; } if (ppn > 60) { const e = Math.min(fu - pu, 1 - (fu - pu)) * 0.13 * ppn, f = fv + 0.4 * hash(pu, 5) - pv, e2 = Math.min(f, 1 - f) * 0.052 * ppn; if (Math.min(e, e2) < 0.8) s *= 0.86; if (det > 0.2 && sat) s += Math.sin(fv * 160) * 0.035 * det; } }
        else if (cl === 3) { woods++; s = 1 + mid * 0.18 + fine * (sat ? 0.34 : 0.13); } else if (cl === 4) { towns++; const rt = turn(wx, wy), ca = Math.cos(rt), sa = Math.sin(rt), fu = (wx * ca + wy * sa) / 0.09, fv = (-wx * sa + wy * ca) / 0.05, pu = Math.floor(fu), pv = Math.floor(fv), h = hash(pu, pv); s = 1 + (h - 0.5) * (far ? (sat ? 0.34 : 0.13) : 0.13) + fine * 0.06; if (ppn > 50 && (fu - pu < 0.075 || fv - pv < 0.13)) { s *= sat ? 0.86 : 1.12; if (sat) { r = r * 0.6 + 44; g = g * 0.6 + 43; z = z * 0.6 + 42; } } else if (!far && h > 0.8 && sat) { r *= 0.86; z *= 0.8; } } else if (cl === 5) s = 1 + mid * 0.34 + n2 * 0.3 + fine * 0.1;
        if (g1 && det && cl && cl !== 4) s += (no(wx * 420, wy * 420) - 0.5) * 0.16 * det * (sat ? 1 : 0.4);
        const e = (y * N + x) * 4; d[e] = (r * (1 - m) + q[0] * m) * s; d[e + 1] = (g * (1 - m) + q[1] * m) * s; d[e + 2] = (z * (1 - m) + q[2] * m) * s; d[e + 3] = 255;
      }
      return { d, towns, woods };
    } };
  }
  const K0 = kernel(), hash = K0.hash, turn = K0.turn;

  class Ground {
    constructor(T, base) { // base: { f10: Image, sat: Image }
      this.T = T; this.look = /Kola/.test(T.name) ? "cold" : /Germany|Caucasus/.test(T.name) ? "green" : "dry"; this.desert = /Iraq|Sinai|Persian/.test(T.name); this.cache = new Map(); this.px = {}; this.base = base; this.max = 320; this.got = []; this.fly = new Map(); this.fresh = 0; this.nw = 0;
      for (const k in base) { const c = document.createElement("canvas"), i = base[k]; c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); this.px[k] = { w: i.width, h: i.height, d: x.getImageData(0, 0, i.width, i.height).data }; }
      this.rivers(); const env = { mask: T.mask, mw: T.mw, mh: T.mh, mpx: T.px, w: T.w, h: T.h, look: this.look, desert: this.desert, px: this.px }; K0.init(env); this.helpers(env);
    }
    // two or three helper threads paint the pixels, so the map stays smooth while you zoom. Without them it works too, only slower
    helpers(env) {
      try {
        const src = "const K=(" + kernel.toString() + ")();onmessage=(m)=>{const d=m.data;if(d.env){K.init(d.env);return;}const r=K.pixels(d.s,d.k,d.i,d.j);postMessage({key:d.key,d:r.d,towns:r.towns,woods:r.woods},[r.d.buffer]);};", url = URL.createObjectURL(new Blob([src], { type: "text/javascript" })), n = U.clamp((navigator.hardwareConcurrency || 4) - 2, 1, 3);
        const L = []; for (let i = 0; i < n; i++) { const w = new Worker(url); w.onmessage = (m) => { const q = this.fly.get(m.data.key); this.fly.delete(m.data.key); if (q) this.got.push([m.data.key, q[1], m.data]); }; w.onerror = () => this.alone(); w.postMessage({ env }); L.push(w); } this.help = L;
      } catch (e) { this.help = null; }
    }
    alone() { for (const w of this.help || []) w.terminate(); this.help = null; this.fly.clear(); }
    close() { this.alone(); this.cache.clear(); }
    rivers() { const T = this.T, K = 1 / 200, B = (this.rb = new Map()); for (const c of T.D.rv) { let x = c[0], y = c[1]; for (let i = 2; i < c.length; i += 2) { const X = x + c[i], Y = y + c[i + 1], a = [x * K, y * K, X * K, Y * K]; const x0 = Math.floor(Math.min(a[0], a[2]) / 2), x1 = Math.floor(Math.max(a[0], a[2]) / 2), y0 = Math.floor(Math.min(a[1], a[3]) / 2), y1 = Math.floor(Math.max(a[1], a[3]) / 2); for (let q = y0; q <= y1; q++) for (let p = x0; p <= x1; p++) { const h = q * T.cw + p; if (!B.has(h)) B.set(h, []); B.get(h).push(a); } x = X; y = Y; } } }

    // level k: a tile is 2^k miles wide
    draw(ctx, V, style, alpha = 1) {
      const T = this.T, sc = V.k * V.dpr, k = U.clamp(Math.round(Math.log2((N * 1.18) / sc)), -5, 4), S = Math.pow(2, k), x0 = Math.floor(V.x0 / S), x1 = Math.floor(V.x1 / S), y0 = Math.floor(V.y0 / S), y1 = Math.floor(V.y1 / S), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; ctx.globalAlpha = alpha; const want = (V.want = []); let miss = 0;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        if ((i + 1) * S < 0 || (j + 1) * S < 0 || i * S > T.w || j * S > T.h) continue; const key = style + k + ":" + i + ":" + j, t = this.cache.get(key), X = Math.round((i * S - V.x0) * V.k * V.dpr) / V.dpr, Y = Math.round((j * S - V.y0) * V.k * V.dpr) / V.dpr, X2 = Math.round(((i + 1) * S - V.x0) * V.k * V.dpr) / V.dpr, Y2 = Math.round(((j + 1) * S - V.y0) * V.k * V.dpr) / V.dpr;
        if (t) { t.u = V.frame; ctx.drawImage(t.c, X, Y, X2 - X, Y2 - Y); continue; } miss++; want.push([Math.abs(i - cx) + Math.abs(j - cy), key, style, k, i, j]);
        // until it is ready show a piece of a bigger tile
        for (let u = 1; u <= 4; u++) { const f = 1 << u, p = this.cache.get(style + (k + u) + ":" + Math.floor(i / f) + ":" + Math.floor(j / f)); if (p) { p.u = V.frame; const w = N / f, a = ((i % f) + f) % f, b = ((j % f) + f) % f; ctx.drawImage(p.c, a * w, b * w, w, w, X, Y, X2 - X, Y2 - Y); break; } }
      }
      ctx.globalAlpha = 1; return miss;
    }
    // make tiles for some milliseconds
    work(ms, V) {
      const t = performance.now(), frame = V.frame, want = V.want || []; let n = 0;
      while (this.got.length && (!n || performance.now() - t < ms)) { const [key, q, r] = this.got.shift(); if (!this.cache.has(key)) this.cache.set(key, { c: this.finish(q[0], q[1], q[2], q[3], r), u: frame }); this.fresh++; n++; }
      if (want.length) {
        want.sort((a, b) => a[0] - b[0]);
        if (this.help) { const now = performance.now(); for (const q of this.fly.values()) if (now - q[0] > 6000) { this.alone(); break; } }
        if (this.help) while (want.length && this.fly.size < this.help.length * 2) { const q = want.shift(); if (this.cache.has(q[1]) || this.fly.has(q[1])) continue; this.fly.set(q[1], [performance.now(), q.slice(2)]); this.help[this.nw++ % this.help.length].postMessage({ key: q[1], s: q[2], k: q[3], i: q[4], j: q[5] }); }
        else while (want.length && (!n || performance.now() - t < ms)) { const q = want.shift(); if (this.cache.has(q[1])) continue; this.cache.set(q[1], { c: this.finish(q[2], q[3], q[4], q[5], K0.pixels(q[2], q[3], q[4], q[5])), u: frame }); this.fresh++; n++; }
      }
      if (this.cache.size > this.max) { const L = [...this.cache].sort((a, b) => a[1].u - b[1].u); for (let i = 0; i < L.length - this.max * 0.8; i++) this.cache.delete(L[i][0]); }
    }

    // rivers, houses and roads on top of the pixels
    finish(style, k, ti, tj, r) {
      const T = this.T, S = Math.pow(2, k), c = document.createElement("canvas"); c.width = c.height = N; const ctx = c.getContext("2d"), im = new ImageData(r.d, N, N), ppn = N / S, X0 = ti * S, Y0 = tj * S, sat = style === "sat", towns = r.towns, woods = r.woods;
      ctx.putImageData(im, 0, 0); const near = (B2, f) => { const a = Math.floor((X0 - 0.1) / 2), b = Math.floor((X0 + S + 0.1) / 2), e = Math.floor((Y0 - 0.1) / 2), g = Math.floor((Y0 + S + 0.1) / 2); for (let q = e; q <= g; q++) for (let p = a; p <= b; p++) { const l = B2.get(q * T.cw + p); if (l) f(l); } };
      ctx.lineCap = "round"; ctx.lineJoin = "round"; const sx = (v) => (v - X0) * ppn, sy = (v) => (v - Y0) * ppn;
      // rivers
      { const p = new Path2D(); near(this.rb, (l) => { for (const a of l) { p.moveTo(sx(a[0]), sy(a[1])); p.lineTo(sx(a[2]), sy(a[3])); } }); const w = Math.max(1.1, 0.022 * ppn); if (sat && ppn > 60) { ctx.strokeStyle = "rgba(70,86,56,.5)"; ctx.lineWidth = w * 1.9; ctx.stroke(p); } ctx.strokeStyle = sat ? "#33545e" : "#5d9ba6"; ctx.lineWidth = w; ctx.stroke(p); }
      if (towns && ppn >= 60) this.houses(ctx, X0, Y0, S, ppn, sat);
      // roads
      { const p = new Path2D(), q = new Path2D(); let any = false; near(T.bk, (l) => { for (let i = 0; i < l.length; i += 2) { const e = T.edges[l[i]], a = e.pts[l[i + 1] - 1], b = e.pts[l[i + 1]], t = e.pts.length === 2 && e.len > 0.6 ? q : p; t.moveTo(sx(a[0]), sy(a[1])); t.lineTo(sx(b[0]), sy(b[1])); any = true; } });
        if (any) { const w = Math.max(ppn < 30 ? 1.3 : 2, 0.0075 * ppn); if (sat) { ctx.strokeStyle = this.look === "dry" ? "rgba(186,168,136,.75)" : "rgba(150,146,118,.7)"; ctx.lineWidth = w * 1.8; ctx.stroke(p); ctx.strokeStyle = this.look === "dry" ? "rgba(170,150,116,.6)" : "rgba(140,130,104,.6)"; ctx.lineWidth = w * 0.8; ctx.stroke(q); ctx.strokeStyle = "#6a6862"; ctx.lineWidth = w; ctx.stroke(p); } else { ctx.strokeStyle = "rgba(90,40,30,.5)"; ctx.lineWidth = w * 1.5; ctx.stroke(p); ctx.strokeStyle = "#c4634a"; ctx.lineWidth = w; ctx.stroke(p); ctx.strokeStyle = "rgba(150,80,60,.55)"; ctx.lineWidth = Math.max(1, w * 0.55); ctx.stroke(q); } if (ppn > 1400) { ctx.setLineDash([0.0035 * ppn, 0.0045 * ppn]); ctx.strokeStyle = "rgba(240,236,220,.65)"; ctx.lineWidth = 0.0005 * ppn; ctx.stroke(p); ctx.setLineDash([]); } } }
      if (ppn >= 700) this.trees(ctx, X0, Y0, S, ppn, sat, woods); return c;
    }
    // rows of houses along the streets
    houses(ctx, X0, Y0, S, ppn, sat) {
      const T = this.T, su = 0.0225, sv = 0.025, g = 0.0185, i0 = Math.floor(X0 / g) - 2, i1 = Math.floor((X0 + S) / g) + 2, j0 = Math.floor(Y0 / g) - 2, j1 = Math.floor((Y0 + S) / g) + 2, sh = Math.max(0.6, 0.0028 * ppn), roof = sat ? ["#b9aea0", "#a59b8f", "#c7bcab", "#9a8272", "#8f9094", "#d2c9ba", "#a8745c"] : ["#b98f76", "#c19a80", "#ad8570", "#c4a289"], done = new Set();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const cx = (i + 0.5) * g, cy = (j + 0.5) * g; if (T.cover(cx, cy) !== 4) continue; const a = turn(cx, cy), ca = Math.cos(a), sa = Math.sin(a), iu = Math.floor((cx * ca + cy * sa) / su), iv = Math.floor((-cx * sa + cy * ca) / sv), key = Math.round(a * 1e4) + ":" + iu + ":" + iv; if (done.has(key)) continue; done.add(key);
        const h = hash(iu, iv + Math.round(a * 97)), pu = ((iu % 4) + 4) % 4, pv = ((iv % 2) + 2) % 2; if (h > 0.84) continue; // garden
        const u = (iu + 0.5 + (1.5 - pu) * 0.07 + 0.12) * su, v = (iv + 0.5 + (pv ? -0.05 : 0.17)) * sv, x = u * ca - v * sa, y = u * sa + v * ca; if (T.cover(x, y) !== 4) continue; if (ppn > 120) { const q = T.snap(x, y, 0.3); if (q && q.d < 0.011) continue; }
        const w = su * (0.42 + 0.34 * hash(iv, iu)) * ppn, l = sv * (0.4 + 0.3 * hash(iu + 5, iv + 7)) * ppn; ctx.save(); ctx.translate((x - X0) * ppn, (y - Y0) * ppn); ctx.rotate(a); if (ppn > 160) { ctx.fillStyle = "rgba(20,18,14,.36)"; ctx.fillRect(-w / 2 + sh, -l / 2 + sh, w, l); } ctx.fillStyle = roof[Math.floor(h * 31) % roof.length]; ctx.fillRect(-w / 2, -l / 2, w, l); if (ppn > 700) { ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fillRect(-w / 2, -l / 2, w, l * 0.5); ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 0.8; ctx.strokeRect(-w / 2, -l / 2, w, l); } ctx.restore(); }
    }
    trees(ctx, X0, Y0, S, ppn, sat, woods) {
      const T = this.T, g = 0.0068, i0 = Math.floor(X0 / g) - 1, i1 = Math.floor((X0 + S) / g) + 1, j0 = Math.floor(Y0 / g) - 1, j1 = Math.floor((Y0 + S) / g) + 1, tone = this.look === "dry" ? ["#55613a", "#4c5834", "#667046"] : ["#33492b", "#2c4126", "#3d5532"], sp = this.look === "dry" ? 0.985 : 0.94; void woods;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const h = hash(i + 77, j + 31), x = (i + hash(i, j + 3)) * g, y = (j + hash(i + 3, j)) * g, c = T.cover(x, y); if (c === 0 || c === 6 || c === 4 || c === 2 || (c !== 3 && h < sp) || (c === 3 && h > 0.86)) continue; if (c !== 3) { const q = T.snap(x, y, 0.1); if (q && q.d < 0.007) continue; } const r = (0.0016 + 0.0022 * hash(j, i + 8)) * ppn, X = (x - X0) * ppn, Y = (y - Y0) * ppn; ctx.fillStyle = "rgba(16,20,10,.32)"; ctx.beginPath(); ctx.arc(X + r * 0.5, Y + r * 0.5, r, 0, 6.3); ctx.fill(); ctx.fillStyle = sat ? tone[Math.floor(h * 60) % 3] : ["#8ba068", "#7f955f", "#95a873"][Math.floor(h * 60) % 3]; ctx.beginPath(); ctx.arc(X, Y, r, 0, 6.3); ctx.fill(); if (r > 3) { ctx.fillStyle = "rgba(255,255,220,.13)"; ctx.beginPath(); ctx.arc(X - r * 0.3, Y - r * 0.3, r * 0.5, 0, 6.3); ctx.fill(); } }
    }
  }
  G.Ground = Ground;
})(globalThis.DCG);
