// The front line. A grid says how much every square mile belongs to BLUE (+1) or RED (-1). Far from the front it never changes.
// In the active area companies pull it to their side. The line on the map is where the value is zero, drawn smooth, no hexagons.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG;
  class Front {
    constructor(T, W) {
      this.T = T; this.W = W; this.g = 1; this.w = Math.ceil(T.w) + 1; this.h = Math.ceil(T.h) + 1;
      this.v = new Float32Array(this.w * this.h); this.v0 = new Float32Array(this.w * this.h);
      this.build();
    }
    // starting picture: every base and site pulls the ground around it to its side
    build() {
      const { W, T, w, h, v0 } = this, M = G.MAPS[W.map], pts = [];
      for (const s of "BR") { const k = s === "B" ? 1 : -1; M[s].b.forEach((b, i) => pts.push([b[1], b[2], k * (i < 2 ? 3 : 2)])); for (const o of M[s].o) pts.push([o[2], o[3], k]); }
      const val = (x, y) => { let b = 0, r = 0; for (const p of pts) { const d = U.hyp(x - p[0], y - p[1]) + 5, q = 1 / (d * d * d); if (p[2] > 0) b += q * p[2]; else r -= q * p[2]; } return Math.log(b / r) / 2.2; };
      const f = (this.f = { x: M.f[0], y: M.f[1] }), off = val(f.x, f.y);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = U.hyp(i - f.x, j - f.y); v0[j * w + i] = U.clamp(val(i, j) - off * Math.exp(-(d * d) / 3200), -1, 1); }
      // direction of the war: from BLUE to RED, seen at the front point
      const e = 14, gx = val(f.x + e, f.y) - val(f.x - e, f.y), gy = val(f.x, f.y + e) - val(f.x, f.y - e), hb = M.B.b[1], hr = M.R.b[1];
      let ax = -gx, ay = -gy, l = U.hyp(ax, ay) || 1; ax /= l; ay /= l; let bx = hr[1] - hb[1], by = hr[2] - hb[2]; l = U.hyp(bx, by) || 1; ax = ax * 0.6 + (bx / l) * 0.4; ay = ay * 0.6 + (by / l) * 0.4; l = U.hyp(ax, ay) || 1;
      this.ax = ax / l; this.ay = ay / l; this.lx = -this.ay; this.ly = this.ax; // a = toward RED, l = along the front
      this.half = 27; this.v.set(v0);
      // slide the active area along the front until most of it is on land
      let best = null; for (let u = -45; u <= 45; u += 3) { const o = { x: f.x, y: f.y }; let d0 = null; for (let d = 0; d <= 30 && d0 === null; d++) for (const q of [d, -d]) { const p = [f.x + this.lx * u + this.ax * q, f.y + this.ly * u + this.ay * q]; if (Math.abs(this.at(p[0], p[1])) < 0.12) { d0 = q; o.x = p[0]; o.y = p[1]; break; } } if (d0 === null) continue; const keep = this.f; this.f = o; this.sectors(); const c = U.sum(this.sec, (z) => (z.open ? Math.min(1, (z.hi - z.lo) / 40) : 0)) - Math.abs(u) * 0.02 - this.bend() * 1.6 - this.high() * 7; this.f = keep; if (!best || c > best.c) best = { c, o }; }
      if (best) { f.x = best.o.x; f.y = best.o.y; }
      // the active cells with how much they may change, and the ground near bases that never flips
      const act = [], tap = [], lim = []; const bases = []; for (const s of "BR") for (const b of M[s].b) bases.push([b[1], b[2], s === "B" ? 1 : -1]);
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const dx = i - f.x, dy = j - f.y, along = Math.abs(dx * this.lx + dy * this.ly), deep = Math.abs(dx * this.ax + dy * this.ay);
        const k = U.clamp((this.half + 9 - along) / 9, 0, 1) * U.clamp((C.ground.depth + 5 - deep) / 5, 0, 1); if (k <= 0) continue;
        let q = 0; for (const b of bases) { const d = U.hyp(i - b[0], j - b[1]); if (d < C.ground.noGo + 1.5) q = b[2]; } act.push(j * w + i); tap.push(k); lim.push(q);
      }
      this.act = Int32Array.from(act); this.tap = Float32Array.from(tap); this.lim = Int8Array.from(lim); this.tmp = new Float32Array(this.act.length); this.cut = new Uint8Array(this.act.length);
      this.au = new Float32Array(act.length); this.ad = new Float32Array(act.length); this.ai = new Int32Array(w * h).fill(-1); act.forEach((q, i) => { const p = this.uv(q % w, (q / w) | 0); this.au[i] = p[0]; this.ad[i] = p[1]; this.ai[q] = i; });
      this.ground(); this.sectors(); for (const s of this.sec) s.d0 = s.d;
      // how deep the first line runs, one number per mile along the front
      const H = (this.H = Math.ceil(this.half + 10)); this.l0 = new Float32Array(H * 2 + 1); this.ref = new Float32Array(H * 2 + 1); const zero = (u, near) => { for (let e = 0; e < 40; e += 0.5) for (const g of [1, -1]) { const p = this.pos(u, near + g * e), q = this.pos(u, near + g * e + 0.5); if (this.at(p[0], p[1]) >= 0 && this.at(q[0], q[1]) < 0) return near + g * e + 0.25; } return near; };
      for (const g of [1, -1]) { let d = 0; for (let u = 0; u <= H; u++) this.l0[H + g * u] = d = zero(g * u, d); }
    }
    // how easy the ground is for tanks, for every cell of the active area: 1 open, less in forest, least in mountains
    ground() { const T = this.T, E = [0.9, 1, 1, 0.55, 0.85, 0.28, 0.8], w = this.w; this.ez = new Float32Array(this.act.length); for (let i = 0; i < this.act.length; i++) { const x = this.act[i] % w, y = (this.act[i] / w) | 0; let s = 0; for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [0, 0], [-0.3, 0.3], [0.3, 0.3]]) s += E[T.cover(x + a, y + b)]; this.ez[i] = s / 5; } }
    // the same for the next miles of a strip in one direction. Roads help a lot
    ease(s, q, len = 10) { let a = 0, n = 0; for (let u = -2.4; u <= 2.5; u += 1.2) for (let d = 0; d <= len; d += 1.25) { const p = this.pos(s.u + u, s.d + q * d), i = this.ai[Math.round(p[1]) * this.w + Math.round(p[0])]; if (i === undefined || i < 0) continue; n++; a += Math.max(this.ez[i], this.T.snap(p[0], p[1], 0.5) ? 0.8 : 0); } return n ? a / n : 0.6; }
    // how crooked the first line runs through the active area: 0 is straight, 1 is as deep as it is wide
    bend() { let s = 0; for (const g of [1, -1]) { let d = 0; for (let u = 0; u < this.half + 3; u += 3) { let b = d, bd = 99; for (let e = -30; e < 30; e++) { const p = this.pos(g * u, e), q = this.pos(g * u, e + 1); if (this.at(p[0], p[1]) >= 0 && this.at(q[0], q[1]) < 0 && Math.abs(e - d) < bd) { bd = Math.abs(e - d); b = e; } } s += bd > 90 ? 12 : Math.max(0, Math.abs(b - d) - 1.5); d = b; } } return s / (this.half * 2); }
    // share of high mountains in the active area, no place for tanks
    high() { let n = 0, m = 0; for (let u = -this.half; u <= this.half; u += 3) for (let d = -15; d <= 15; d += 5) { const p = this.pos(u, d); n++; if (this.T.elev(p[0], p[1]) > 1400) m++; } return m / n; }
    at(x, y) { const i = Math.floor(x), j = Math.floor(y), w = this.w; if (i < 0 || j < 0 || i >= w - 1 || j >= this.h - 1) return 0; const a = x - i, b = y - j, v = this.v, k = j * w + i; return (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + w] * (1 - a) + v[k + w + 1] * a) * b; }
    owner(x, y) { return this.at(x, y) >= 0 ? "B" : "R"; }
    pos(u, d) { return [this.f.x + this.lx * u + this.ax * d, this.f.y + this.ly * u + this.ay * d]; } // front coordinates: u along, d toward RED
    uv(x, y) { const dx = x - this.f.x, dy = y - this.f.y; return [dx * this.lx + dy * this.ly, dx * this.ax + dy * this.ay]; }

    // strips along the front. Each one knows how far the line may move there
    sectors() {
      const S = (this.sec = []), n = 8, wd = (this.sw = (this.half * 2) / n), T = this.T, M = G.MAPS[this.W.map], D = C.ground.depth, main = T.piece(this.f.x, this.f.y);
      for (let k = 0; k < n; k++) {
        const u = (k - (n - 1) / 2) * wd, s = { k, u, d: 0, lo: -D, hi: D, open: true, x: 0, y: 0 };
        const free = (d) => { const [x, y] = this.pos(u, d); if (!T.passable(x, y) || (main && T.piece(x, y) !== main)) return 0; for (const q of "BR") for (const b of M[q].b) if (U.dxy(x, y, b[1], b[2]) < C.ground.noGo) return -1; return 1; };
        let d0 = 0, best = 1e9; for (let d = -D + 4; d <= D - 4; d += 1) { const [x, y] = this.pos(u, d), a = Math.abs(this.at(x, y)); if (Math.abs(d) < 26 && a < 0.3 && free(d) > 0 && a * 60 + Math.abs(d) < best) { best = a * 60 + Math.abs(d); d0 = d; } }
        if (best > 1e8) s.open = false;
        else { s.d = d0; let gap = 0; for (let d = d0; d <= D; d++) { const q = free(d); if (q < 0) { s.hi = d - 1; break; } gap = q ? 0 : gap + 1; if (gap > 4) { s.hi = d - 5; break; } s.hi = d; } gap = 0; for (let d = d0; d >= -D; d--) { const q = free(d); if (q < 0) { s.lo = d + 1; break; } gap = q ? 0 : gap + 1; if (gap > 4) { s.lo = d + 5; break; } s.lo = d; } if (s.hi - s.lo < 7) s.open = false; }
        S.push(s);
      }
      this.trace();
    }
    // where is the line in each strip now
    trace() { this.ver = (this.ver || 0) + 1; for (const s of this.sec) { if (!s.open) continue; let b = s.d, bd = 1e9; for (let d = s.lo - 2; d < s.hi + 2; d += 0.5) { const p = this.pos(s.u, d), q = this.pos(s.u, d + 0.5), a = this.at(p[0], p[1]), c = this.at(q[0], q[1]); if (a >= 0 && c < 0) { const e = Math.abs(d + 0.25 - s.d); if (e < bd) { bd = e; b = d + (0.5 * a) / (a - c || 1); } } } s.d = U.clamp(b, s.lo, s.hi); [s.x, s.y] = this.pos(s.u, s.d); } this.flanks(); }
    // how far each strip has moved, compared with its neighbours. s.ld > 0: BLUE sticks out there and can be hit from the sides
    flanks() {
      const O = this.sec.filter((s) => s.open), mv = (s) => s.d - (s.d0 ?? s.d); for (const s of O) { let a = 0, n = 0; for (const o of O) { const k = Math.abs(o.k - s.k); if (k && k < 3) { const q = k === 1 ? 1 : 0.5; a += mv(o) * q; n += q; } } s.ld = n ? mv(s) - a / n : 0; } const all = O.length ? U.sum(O, mv) / O.length : 0; for (const s of O) s.lg = mv(s) - all;
      if (!this.l0 || !O.length) return; const e = O.map((s, i) => { const l = O[i - 1], r = O[i + 1]; return (mv(s) * 2 + (l ? mv(l) : mv(s)) + (r ? mv(r) : mv(s))) / 4; }), H = this.H; let j = 0;
      for (let i = 0; i <= H * 2; i++) { const u = i - H; while (j < O.length - 1 && O[j + 1].u < u) j++; const a = O[j], b = O[Math.min(O.length - 1, j + 1)], t = b === a ? 0 : U.clamp((u - a.u) / (b.u - a.u), 0, 1); this.ref[i] = this.l0[i] + U.lerp(e[j], e[Math.min(O.length - 1, j + 1)], t) * U.clamp((H - Math.abs(u)) / 10, 0, 1); }
    }
    // how many miles a side stands too far ahead in a strip: compared with the strips next to it and with the whole front
    over(s, q) { return Math.max(0, q * (s.ld || 0) - C.ground.bulge, q * (s.lg || 0) - C.ground.bulge * 2.2); }
    // land without a way home. A flood runs in from the quiet land of each side, what it cannot reach is a pocket
    pockets() {
      const { act, ai, v, w, cut } = this, n = act.length, Q = [], NB = [1, -1, w, -w]; cut.fill(1);
      for (let i = 0; i < n; i++) { const q = act[i], s = v[q] >= 0; for (const o of NB) if (ai[q + o] < 0 && v[q + o] >= 0 === s) { cut[i] = 0; Q.push(i); break; } }
      for (let k = 0; k < Q.length; k++) { const q = act[Q[k]], s = v[q] >= 0; for (const o of NB) { const j = ai[q + o]; if (j >= 0 && cut[j] && v[act[j]] >= 0 === s) { cut[j] = 0; Q.push(j); } } }
      let m = 0; for (let i = 0; i < n; i++) m += cut[i]; return m;
    }
    // is this place cut off for a side?
    isCut(x, y, s) { const i = this.ai[Math.round(y) * this.w + Math.round(x)]; return i >= 0 && this.cut[i] === 1 && this.v[this.act[i]] >= 0 === (s === "B"); }
    // where the line really is at u, looked for up to r miles in front of and behind d
    edge(u, d, r) {
      const val = (e) => { const p = this.pos(u, e); return this.at(p[0], p[1]); }, v0 = val(d); let x1 = v0, x2 = v0;
      for (let k = 0; k < r; k += 0.5) { const y1 = val(d + k + 0.5), y2 = val(d - k - 0.5); if (x1 >= 0 && y1 < 0) return d + k + (0.5 * x1) / (x1 - y1); if (x2 < 0 && y2 >= 0) return d - k - (0.5 * x2) / (x2 - y2); x1 = y1; x2 = y2; }
      return v0 > 0 ? d + r : v0 < 0 ? d - r : d;
    }
    // mean position: + means BLUE has pushed into RED land
    mean() { const o = this.sec.filter((s) => s.open); return o.length ? U.sum(o, (s) => s.d) / o.length : 0; }

    // companies color the map. dt in seconds
    update(dt, cos) {
      const { act, tap, lim, v, v0, tmp, w } = this, R = C.ground.reach, R2 = R * R * 2.4, k0 = 1 - Math.exp((-dt / 3600) * 1.7), n = act.length, L = [], { au, ad, cut, ref, H } = this, k1 = 1 - Math.exp(-dt / 3600 / 6.5), k2 = 1 - Math.exp(-dt / 3600 / 3);
      for (const c of cos) { if (!c.n || c.kind === "sup" || c.st === "refit" || c.st === "fall") continue; const p = c.n / C.ground.vehicles; L.push(c.x, c.y, (c.s === "B" ? 1 : -1) * p * (c.kind === "arty" || c.kind === "aa" ? 0.25 : 1)); }
      for (let i = 0; i < n; i++) {
        const q = act[i], x = q % w, y = (q / w) | 0; let b = 0, r = 0;
        for (let j = 0; j < L.length; j += 3) { const dx = L[j] - x, dy = L[j + 1] - y, d = dx * dx + dy * dy; if (d > R2) continue; const f = L[j + 2] * (1 / (1 + d * 0.32) - 0.071 + (d < 7 ? 1.8 * Math.exp(-d / 1.3) : 0)); /* the ground right around a company is its own */ if (f > 0) b += f; else r -= f; }
        let t = v[q]; const s = b + r; if (s > 0.02) t += ((b - r) / (s + 0.05) - t) * k0 * Math.min(1, s * 2.4) * tap[i] * (0.35 + 0.65 * this.ez[i]);
        // where nobody stands the line straightens out, so an attack leaves no long empty fingers. Pockets without a way home are given up
        const hold = Math.min(1, s * 2.4); if (hold < 1) { const p = U.clamp(au[i] + H, 0, H * 2 - 0.01), j = p | 0; t += (U.clamp((U.lerp(ref[j], ref[j + 1], p - j) - ad[i]) / 5, -1, 1) - t) * k1 * (1 - hold) * tap[i]; }
        if (cut[i]) { const own = v[q] >= 0 ? b : r; t += ((v[q] >= 0 ? -1 : 1) - t) * k2 * (1 - Math.min(1, own * 3)); }
        // a little smoothing keeps the line natural and lets small pockets disappear
        const m = (v[q - 1] + v[q + 1] + v[q - w] + v[q + w]) * 0.25; t += (m - t) * Math.min(0.24, dt / 6000);
        if (tap[i] < 1) t += (v0[q] - t) * (1 - tap[i]) * 0.02; if (lim[i]) t = lim[i] > 0 ? Math.max(t, 0.4) : Math.min(t, -0.4); tmp[i] = U.clamp(t, -1, 1);
      }
      for (let i = 0; i < n; i++) v[act[i]] = tmp[i];
      this.trace(); this.dirty = true;
    }
    // move the line in one strip by hand (cheat)
    push(sec, miles) { const s = this.sec[sec], { act, v, w } = this; for (let i = 0; i < act.length; i++) { const q = act[i], [u, d] = this.uv(q % w, (q / w) | 0), g = Math.exp(-((u - s.u) ** 2) / 60); if (g < 0.05) continue; const e = d - (s.d + miles * g); if (Math.abs(d - s.d) < Math.abs(miles) + 5) v[q] = U.clamp(-e / 4, -1, 1); } this.trace(); this.dirty = true; }

    // the line as smooth curves: [[x, y], ...] in miles, on land only when drawn
    lines() {
      const t = this.now ? this.now() : 0; if (this.dirty || !this._c) this._c = this.curve(); else if (this._l && Math.abs(t - this._t) < 20) return this._l; this._t = t; this._l = this._c.map((l) => this.fit(l)); return this._l;
    }
    // everybody stands on his own side: where companies face each other the line runs between them. m: miles a company keeps between itself and the line
    fit(l) {
      const n = l.length, M = this.men ? this.men() : [], m = 0.42; if (n < 6 || !M.length) return l; let sh = new Float64Array(n), any = false; const N = [], LO = new Float64Array(n), HI = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const p = l[i], a = l[Math.max(0, i - 3)], b = l[Math.min(n - 1, i + 3)], q = U.hyp(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / q, ty = (b[1] - a[1]) / q, nx = -ty * l.red, ny = tx * l.red; let lo = -9, hi = 9; N.push([nx, ny]);
        for (const c of M) { const rx = c.x - p[0], ry = c.y - p[1]; if (rx > 2.8 || rx < -2.8 || ry > 2.8 || ry < -2.8) continue; const al = Math.abs(rx * tx + ry * ty), d = (rx * nx + ry * ny) * (c.s === "B" ? 1 : -1); if (d < -2.6 || d > 2.4 || al > 1.8) continue; const e = Math.max(0, al - 0.42), v = (d + m) * Math.min(1, (2.4 - d) / 0.8) - 1.6 * e * e; if (c.s === "B") lo = Math.max(lo, v); else hi = Math.min(hi, -v); }
        if (lo > hi) lo = hi = (lo + hi) / 2; LO[i] = lo; HI[i] = hi; const k = U.clamp(0, lo, hi); if (k) { sh[i] = U.clamp(k, -2, 2); any = true; }
      }
      if (!any) return l; for (let r = 0; r < 6; r++) { const o = sh; sh = new Float64Array(n); for (let i = 0; i < n; i++) { const k = (o[Math.max(0, i - 1)] + 2 * o[i] + o[Math.min(n - 1, i + 1)]) / 4; sh[i] = r < 5 ? U.clamp(k, Math.max(LO[i], -2), Math.min(HI[i], 2)) : k; } } /* soft bends, but nobody ends up on the wrong side */
      let o = l.map((p, i) => [p[0] + N[i][0] * sh[i], p[1] + N[i][1] * sh[i]]); if (l[0] === l[n - 1]) o[n - 1] = o[0];
      // no small loops where the line was bent hard
      const X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), q = [o[0]]; for (let i = 0; i < n - 1; ) { let e = i + 1; for (let j = Math.min(n - 2, i + 22); j > i + 1; j--) { const a = o[i], b = o[i + 1], c = o[j], d = o[j + 1]; if (X(a, b, c) > 0 !== X(a, b, d) > 0 && X(c, d, a) > 0 !== X(c, d, b) > 0) { e = j + 1; break; } } q.push(o[e]); i = e; }
      o = q; o.red = l.red; return o;
    }
    curve() {
      const { w, h, v } = this, segs = new Map(), add = (a, b) => { if (!segs.has(a)) segs.set(a, []); segs.get(a).push(b); }, P = new Map();
      const pt = (i, j, e) => { const k = (j * w + i) * 2 + e; if (!P.has(k)) { const a = v[j * w + i], b = e ? v[(j + 1) * w + i] : v[j * w + i + 1], t = a / (a - b || 1e-9); P.set(k, e ? [i, j + t] : [i + t, j]); } return k; };
      for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
        const k = j * w + i, a = v[k] >= 0 ? 1 : 0, b = v[k + 1] >= 0 ? 1 : 0, c = v[k + w + 1] >= 0 ? 1 : 0, d = v[k + w] >= 0 ? 1 : 0, s = a + b * 2 + c * 4 + d * 8; if (!s || s === 15) continue;
        const t = () => pt(i, j, 0), r = () => pt(i + 1, j, 1), o = () => pt(i, j + 1, 0), l = () => pt(i, j, 1), E = { 1: [l, t], 2: [t, r], 3: [l, r], 4: [r, o], 5: [l, t, r, o], 6: [t, o], 7: [l, o], 8: [o, l], 9: [o, t], 10: [t, r, o, l], 11: [o, r], 12: [r, l], 13: [r, t], 14: [t, l] }[s];
        for (let q = 0; q < E.length; q += 2) { const A = E[q](), B = E[q + 1](); add(A, B); add(B, A); }
      }
      const out = [], seen = new Set(), walk = (s) => { const L = [s]; seen.add(s); let c = s; for (;;) { const n = (segs.get(c) || []).find((x) => !seen.has(x)); if (n === undefined) break; seen.add(n); L.push(n); c = n; } const last = segs.get(c); if (L.length > 3 && last && last.includes(s)) L.push(s); return L; };
      for (const [k, n] of segs) if (n.length === 1 && !seen.has(k)) out.push(walk(k)); for (const k of segs.keys()) if (!seen.has(k)) out.push(walk(k));
      const smooth = (p) => { for (let r = 0; r < 2; r++) { if (p.length < 3) return p; const closed = p[0] === p[p.length - 1], q = closed ? [] : [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } if (closed) q.push(q[0]); else q.push(p[p.length - 1]); p = q; } return p; };
      this.dirty = false; return out.filter((l) => l.length > 5).map((q) => { // red: RED is to the right (1) or to the left (-1) when you walk along the line
        const l = smooth(q.map((k) => P.get(k))); let c = 0; for (let i = 1; i < l.length; i += Math.max(1, l.length >> 5)) { const a = l[i - 1], b = l[i], g = U.move(b[0], b[1], U.head(a[0], a[1], b[0], b[1]) + Math.PI / 2, 0.8); c += this.at(g[0], g[1]) < 0 ? 1 : -1; } l.red = c >= 0 ? 1 : -1; return l; });
    }
    // which points of a line are drawn: land, and also rivers and lakes that are not wider than some miles
    dry(l) { const T = this.T, p = l.map((q) => (T.land(q[0], q[1]) ? 1 : 0)); for (let i = 0; i < p.length; ) { let j = i, d = 0; while (j + 1 < p.length && p[j + 1] === p[i]) { j++; d += U.dxy(l[j][0], l[j][1], l[j - 1][0], l[j - 1][1]); } if (!p[i] && i && j < p.length - 1 && d < 7) for (let k = i; k <= j; k++) p[k] = 1; i = j + 1; } return p; }
    save() { let s = ""; for (const q of this.act) s += String.fromCharCode(33 + Math.round((this.v[q] + 1) * 45)); return s; }
    load(s) { if (s && s.length === this.act.length) for (let i = 0; i < s.length; i++) this.v[this.act[i]] = (s.charCodeAt(i) - 33) / 45 - 1; this.dirty = true; this.trace(); }
  }
  G.Front = Front;
})(globalThis.DCG);
