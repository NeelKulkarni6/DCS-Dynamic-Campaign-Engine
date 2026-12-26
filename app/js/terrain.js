// The ground: what covers it, how high it is, where the roads run. Reads app/data/<Map>.js.
(function (G) {
  "use strict";
  const U = G.U, K = 1 / 200; // road data is stored in 1/200 of a mile
  const BAD = /hospital|clinic|mosque|church|cathedral|monaster|synagog|temple|shrine|basilica|abbey|chapel|universit|school|college|embass|consulat|hilton|sheraton|hotel|stadium|arena|\bmall\b|museum|palace|ministr|\bbank\b|citadel|castle|building|city hall|prison|jail|cemeter|memorial|monument|galleria|shopping|center|centre|tower|plaza|\bpark\b|camp\b|refugee|\bdam\b|reservoir|nuclear|reactor|zoo|theat|library|market|souk|cyta|sky gate|01burda|parliament|\bport\b|airport|airfield|airbase|station|square|bridge|ferry|cable car|resort|club|casino|office|residence|house|tomb|mausoleum|gate\b|wall\b/i;
  const SORE = /khan ?shay|halfaya|fallu|karbala|samarra|haditha|mahmudi|minab|sderot|ofakim|netivot|zuw[ae]?[iy]d|khan yun|rafah|gaza|deir al.?bal|jabal[iy]a|beit (hanoun|lahi)|dimona|nordhausen|ord?h?ruf|weimar|dachau|buchenwald|halabja|ghouta|douma|duma\b|houla|bucha|srebren|be'?eri|nir oz|kfar aza|sinjar|shingal|yarmouk|tadamon|saydnaya|sednaya|najaf|qom\b|natanz|fordo|arak\b|bushehr|bergen.?bels|sabra|shatila|qana\b|beslan|abu ghraib|speicher|badush/i;
  G.nameOk = (n) => n && !BAD.test(n) && !SORE.test(n) && !/\d/.test(n) && n.length < 24;

  class Terrain {
    constructor(name, D) {
      this.name = name; this.D = D; this.w = D.w; this.h = D.h; this.mw = D.mw; this.mh = D.mh; this.px = D.mw / D.w;
      this.towns = D.towns.filter((t) => G.nameOk(t[0]));
      this.fixNames(D.spare.B); this.fixNames(D.spare.R);
      this.graph();
    }
    fixNames(a) { for (const s of a) if (!G.nameOk(s[0])) { let b = null, bd = 1e9; for (const t of this.towns) { const d = U.dxy(t[1], t[2], s[1], s[2]); if (d < bd) { bd = d; b = t; } } s[0] = b ? b[0] : "Site"; } }
    // pictures: mask classes 0 water 1 open 2 field 3 forest 4 town 5 steep 6 river, height in 16 m steps
    setMask(a) { this.mask = a; this.gridCost(); }
    setElev(a, w, h) { this.el = a; this.ew = w; this.eh = h; }
    cover(x, y) { const i = Math.floor(x * this.px), j = Math.floor(y * this.px); return i < 0 || j < 0 || i >= this.mw || j >= this.mh ? 0 : this.mask[j * this.mw + i]; }
    land(x, y) { return this.cover(x, y) !== 0; }
    elev(x, y) { const i = Math.floor((x / this.w) * this.ew), j = Math.floor((y / this.h) * this.eh); return i < 0 || j < 0 || i >= this.ew || j >= this.eh ? 0 : this.el[j * this.ew + i] * 16; }
    // coarse grid of how hard it is to drive somewhere, half mile cells, 0 = impossible
    gridCost() {
      const g = (this.gs = 0.5), W = (this.gw = Math.ceil(this.w / g)), H = (this.gh = Math.ceil(this.h / g)), c = (this.gc = new Uint8Array(W * H)), cost = [0, 10, 10, 30, 14, 85, 14], n = 3; /* open ground and fields are easy, dense forest and mountains are not */
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let s = 0, wet = 0; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const k = this.cover((x + (a + 0.5) / n) * g, (y + (b + 0.5) / n) * g); if (!k) wet++; else s += cost[k]; }
        c[y * W + x] = wet > 4 ? 0 : Math.round(s / (n * n - wet));
      }
      // pieces of land that belong together, so nobody searches for a way across the sea
      const L = (this.gl = new Int32Array(W * H)), st = new Int32Array(W * H); let k = 0;
      for (let i = 0; i < W * H; i++) if (c[i] && !L[i]) { let n = 0; st[n++] = i; L[i] = ++k; while (n) { const q = st[--n], x = q % W; for (let b = -W; b <= W; b += W) for (let a = -1; a <= 1; a++) { const z = q + a + b; if (z < 0 || z >= W * H || x + a < 0 || x + a >= W || L[z] || !c[z]) continue; L[z] = k; st[n++] = z; } } }
      this.G0 = new Float32Array(62000); this.GF = new Int32Array(62000);
    }
    piece(x, y) { const i = Math.floor(x / this.gs), j = Math.floor(y / this.gs); return i >= 0 && j >= 0 && i < this.gw && j < this.gh ? this.gl[j * this.gw + i] : 0; }
    passable(x, y) { const i = Math.floor(x / this.gs), j = Math.floor(y / this.gs); return i >= 0 && j >= 0 && i < this.gw && j < this.gh && this.gc[j * this.gw + i] > 0; }

    graph() {
      const D = this.D, N = (this.nn = D.rn.length), nx = (this.nx = new Float32Array(N)), ny = (this.ny = new Float32Array(N));
      D.rn.forEach((p, i) => { nx[i] = p[0] * K; ny[i] = p[1] * K; });
      const soft = N < 5000, E = (this.edges = []), adj = (this.adj = Array.from({ length: N }, () => []));
      this.cell = 2; this.cw = Math.ceil(D.w / this.cell) + 1; this.bk = new Map();
      D.re.forEach((e, k) => {
        const c = e[2], pts = [[c[0] * K, c[1] * K]]; let x = c[0], y = c[1], len = 0; const cum = [0];
        for (let i = 2; i < c.length; i += 2) { x += c[i]; y += c[i + 1]; const p = [x * K, y * K], q = pts[pts.length - 1]; len += U.hyp(p[0] - q[0], p[1] - q[1]); pts.push(p); cum.push(len); }
        // round off sharp corners a little
        if (soft && pts.length > 2) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], r = pts[i + 1], l = U.hyp(r[0] - p[0], r[1] - p[1]), t = Math.min(0.25, 0.12 / (l || 1)); if (i) q.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]); if (i < pts.length - 2) q.push([r[0] - (r[0] - p[0]) * t, r[1] - (r[1] - p[1]) * t]); } q.push(pts[pts.length - 1]); pts.length = 0; pts.push(...q); cum.length = 1; len = 0; for (let i = 1; i < pts.length; i++) { len += U.hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(len); } }
        // edges are stored from node a to node b, make sure of it
        const a = e[0], b = e[1]; if (U.dxy(pts[0][0], pts[0][1], nx[a], ny[a]) > U.dxy(pts[0][0], pts[0][1], nx[b], ny[b])) { pts.reverse(); for (let i = 0; i < cum.length; i++) cum[i] = 0; for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + U.hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
        E.push({ a, b, pts, cum, len }); adj[a].push([b, k, len]); adj[b].push([a, k, len]);
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i - 1], q = pts[i], x0 = Math.floor(Math.min(p[0], q[0]) / this.cell), x1 = Math.floor(Math.max(p[0], q[0]) / this.cell), y0 = Math.floor(Math.min(p[1], q[1]) / this.cell), y1 = Math.floor(Math.max(p[1], q[1]) / this.cell);
          for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const h = cy * this.cw + cx; let l = this.bk.get(h); if (!l) this.bk.set(h, (l = [])); l.push(k, i); }
        }
      });
      this.gS = new Float32Array(N); this.gT = new Int32Array(N); this.from = new Int32Array(N); this.via = new Int32Array(N); this.stamp = 0;
      // connected pieces, so two road points can be told apart quickly
      const comp = (this.comp = new Int32Array(N).fill(-1)); let c = 0;
      for (let i = 0; i < N; i++) if (comp[i] < 0) { const st = [i]; comp[i] = c; while (st.length) { const v = st.pop(); for (const [w] of adj[v]) if (comp[w] < 0) { comp[w] = c; st.push(w); } } c++; }
    }
    // nearest point on any road
    snap(x, y, max = 14) {
      const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell); let best = null, bd = max;
      for (let r = 0; r * this.cell - this.cell <= bd; r++) for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) {
        if (Math.max(Math.abs(i - cx), Math.abs(j - cy)) !== r) continue; const l = this.bk.get(j * this.cw + i); if (!l) continue;
        for (let n = 0; n < l.length; n += 2) {
          const e = this.edges[l[n]], s = l[n + 1], p = e.pts[s - 1], q = e.pts[s], dx = q[0] - p[0], dy = q[1] - p[1], t = U.clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1), px = p[0] + dx * t, py = p[1] + dy * t, d = U.hyp(px - x, py - y);
          if (d < bd) { bd = d; best = { e: l[n], s, x: px, y: py, d, la: e.cum[s - 1] + U.hyp(px - p[0], py - p[1]) }; }
        }
      }
      return best;
    }
    // way for vehicles: [[x, y, road 0|1], ...] from start to goal, or null
    route(ax, ay, bx, by, roads = true) {
      const direct = U.dxy(ax, ay, bx, by);
      if (direct < 0.05) return [[ax, ay, 0], [bx, by, 0]];
      if (roads && direct > 0.8) {
        const s = this.snap(ax, ay), t = this.snap(bx, by);
        if (s && t && this.comp[this.edges[s.e].a] === this.comp[this.edges[t.e].a]) {
          const r = this.astar(s, t);
          if (r && (r.len + (s.d + t.d) * 2 < direct * (direct > 12 ? 3.4 : 2.1) || this.wet(ax, ay, bx, by))) {
            const a = this.leg(ax, ay, s.x, s.y), b = this.leg(t.x, t.y, bx, by);
            if (a && b) return a.slice(0, -1).concat(r.pts.map((p) => [p[0], p[1], 1]), b.slice(1));
          }
        }
      }
      return this.leg(ax, ay, bx, by);
    }
    astar(s, t) {
      const E = this.edges, es = E[s.e], et = E[t.e], cut = (e, a, b) => { // part of an edge between two lengths
        const out = [], f = a < b ? 1 : -1, at = (d) => { let i = 1; while (i < e.cum.length - 1 && e.cum[i] < d) i++; const p = e.pts[i - 1], q = e.pts[i], k = (d - e.cum[i - 1]) / (e.cum[i] - e.cum[i - 1] || 1); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
        out.push(at(a)); if (f > 0) { for (let i = 0; i < e.cum.length; i++) if (e.cum[i] > a && e.cum[i] < b) out.push(e.pts[i]); } else for (let i = e.cum.length - 1; i >= 0; i--) if (e.cum[i] < a && e.cum[i] > b) out.push(e.pts[i]); out.push(at(b)); return out; };
      if (s.e === t.e) return { len: Math.abs(s.la - t.la), pts: cut(es, s.la, t.la) };
      const { gS, gT, from, via, nx, ny, foe } = this, st = ++this.stamp, q = new U.Heap(), put = (n, g, f, v) => { if (gT[n] === st && gS[n] <= g) return; gT[n] = st; gS[n] = g; from[n] = f; via[n] = v; q.push(g + U.hyp(nx[n] - t.x, ny[n] - t.y), n); };
      put(es.a, s.la, -1, -1); put(es.b, es.len - s.la, -1, -1); let end = -1, best = 1e9;
      while (q.size) { const [f, n] = q.pop(); if (f >= best) break; const g = gS[n]; if (n === et.a && g + t.la < best) { best = g + t.la; end = n; } if (n === et.b && g + et.len - t.la < best) { best = g + et.len - t.la; end = n; } for (const [m, k, l] of this.adj[n]) put(m, g + (foe && foe(nx[m], ny[m]) ? l * 7 + 2 : l), n, k); }
      if (end < 0) return null;
      const seg = []; let n = end; while (from[n] >= 0) { const e = E[via[n]]; seg.push(e.b === n && e.a === from[n] ? e.pts : e.pts.slice().reverse()); n = from[n]; } seg.reverse();
      let pts = cut(es, s.la, n === es.a ? 0 : es.len); for (const p of seg) pts = pts.concat(p.slice(1)); pts = pts.concat(cut(et, end === et.a ? 0 : et.len, t.la).slice(1));
      if (foe) { best = 0; for (let i = 1; i < pts.length; i++) best += U.dxy(pts[i][0], pts[i][1], pts[i - 1][0], pts[i - 1][1]); } return { len: best, pts };
    }
    wet(ax, ay, bx, by) { const d = U.dxy(ax, ay, bx, by), n = Math.ceil(d / 0.3); for (let i = 1; i < n; i++) if (!this.passable(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return true; return false; }
    // does a straight way lead through enemy ground in the middle?
    under(ax, ay, bx, by) { const n = Math.ceil(U.dxy(ax, ay, bx, by) / 0.8); let k = 0; for (let i = 1; i < n; i++) if (this.foe(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) k++; return k > 1 && k > n * 0.12; }
    // how hard a straight way is, per mile. 10 is open ground
    hard(ax, ay, bx, by) { const d = U.dxy(ax, ay, bx, by), n = Math.max(1, Math.ceil(d / 0.4)), W = this.gw; let s = 0; for (let i = 0; i <= n; i++) { const x = Math.floor((ax + ((bx - ax) * i) / n) / this.gs), y = Math.floor((ay + ((by - ay) * i) / n) / this.gs); s += x < 0 || y < 0 || x >= W || y >= this.gh ? 40 : this.gc[y * W + x] || 90; } return s / (n + 1); }
    // off road leg, goes around water, forest and mountains
    leg(ax, ay, bx, by) {
      const D0 = U.dxy(ax, ay, bx, by), foe = this.foe, sea = this.wet(ax, ay, bx, by), wet = sea || !!(foe && D0 > 2 && this.under(ax, ay, bx, by)); if (!wet && (D0 < 0.7 || this.hard(ax, ay, bx, by) < 16)) return [[ax, ay, 0], [bx, by, 0]];
      const pa = this.piece(ax, ay), pb = this.piece(bx, by), line = sea ? null : [[ax, ay, 0], [bx, by, 0]]; if (pa && pb && pa !== pb) return line;
      const g = this.gs, W = this.gw, H = this.gh, c = this.gc, sx = Math.floor(ax / g), sy = Math.floor(ay / g), ex = Math.floor(bx / g), ey = Math.floor(by / g);
      const m = 26, x0 = Math.max(0, Math.min(sx, ex) - m), x1 = Math.min(W - 1, Math.max(sx, ex) + m), y0 = Math.max(0, Math.min(sy, ey) - m), y1 = Math.min(H - 1, Math.max(sy, ey) + m), w = x1 - x0 + 1, h = y1 - y0 + 1; if (w * h > 61000) return line;
      const G0 = this.G0.fill(1e9, 0, w * h), F = this.GF.fill(-1, 0, w * h), q = new U.Heap(), id = (x, y) => (y - y0) * w + x - x0; G0[id(sx, sy)] = 0; q.push(0, id(sx, sy)); const goal = id(ex, ey); let ok = false, it = 0;
      while (q.size && it++ < 60000) { const n = q.pop()[1]; if (n === goal) { ok = true; break; } const x = (n % w) + x0, y = Math.floor(n / w) + y0, gn = G0[n]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const X = x + i, Y = y + j; if (X < x0 || Y < y0 || X > x1 || Y > y1) continue; const k = c[Y * W + X], N = id(X, Y); if (!k && N !== goal) continue; const v = gn + (i && j ? 1.414 : 1) * (k || 10) * (foe && foe((X + 0.5) * g, (Y + 0.5) * g) ? 5 : 1); if (v < G0[N]) { G0[N] = v; F[N] = n; q.push(v + 10 * U.hyp(X - ex, Y - ey), N); } } }
      if (!ok) return line;
      const p = []; for (let n = goal; n >= 0; n = F[n]) p.push([((n % w) + x0 + 0.5) * g, (Math.floor(n / w) + y0 + 0.5) * g, 0]); p.reverse(); p[0] = [ax, ay, 0]; p[p.length - 1] = [bx, by, 0];
      const o = [p[0]]; let i = 0; while (i < p.length - 1) { let j = p.length - 1; const bend = (j) => { let c = 0, l = 0; for (let k = i + 1; k <= j; k++) { const q = U.dxy(p[k][0], p[k][1], p[k - 1][0], p[k - 1][1]); l += q; c += q * this.hard(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]); } return c * 1.12 + 1; }; while (j > i + 1 && (this.wet(p[i][0], p[i][1], p[j][0], p[j][1]) || (foe && this.under(p[i][0], p[i][1], p[j][0], p[j][1])) || this.hard(p[i][0], p[i][1], p[j][0], p[j][1]) * U.dxy(p[i][0], p[i][1], p[j][0], p[j][1]) > bend(j))) j = Math.max(i + 1, j - Math.ceil((j - i) / 6)); o.push(p[j]); i = j; } return o;
    }
    // open ground close to a point: not in towns, water, forest or on steep slopes. r in miles
    open(x, y, r, rnd, ok) {
      for (let i = 0; i < 60; i++) { const d = i ? r * Math.sqrt(rnd()) * (0.4 + i / 60) : 0, a = rnd() * 6.283, X = x + Math.sin(a) * d, Y = y + Math.cos(a) * d, k = this.cover(X, Y); if ((k === 1 || k === 2) && (!ok || ok(X, Y))) return [X, Y]; }
      // nothing open right here: the nearest clearing or field, then the nearest road, forest only if there is no other way
      { let b = null, bd = 1e9; const R = Math.max(2.2, r * 3); for (let i = 0; i < 90; i++) { const d = R * Math.sqrt((i + 1) / 90), a = i * 2.399963 + rnd() * 0.4, X = x + Math.sin(a) * d, Y = y + Math.cos(a) * d, k = this.cover(X, Y); if ((k === 1 || k === 2) && d < bd && (!ok || ok(X, Y))) { bd = d; b = [X, Y]; } } if (b) return b; const s = this.snap(x, y, 2.6); if (s && this.passable(s.x, s.y) && (!ok || ok(s.x, s.y))) return [s.x, s.y]; }
      for (let i = 0; i < 60; i++) { const d = r * (0.5 + i / 30), a = rnd() * 6.283, X = x + Math.sin(a) * d, Y = y + Math.cos(a) * d; if (this.passable(X, Y) && this.land(X, Y) && (!ok || ok(X, Y))) return [X, Y]; }
      // out at sea or in a lake: the closest dry place, in a growing spiral
      for (const q of ok ? [ok, null] : [null]) for (let i = 1; i < 900; i++) { const d = 0.5 * Math.sqrt(i), a = i * 2.399963, X = x + Math.sin(a) * d, Y = y + Math.cos(a) * d, k = this.cover(X, Y); if (k && k !== 6 && k !== 5 && this.passable(X, Y) && (!q || q(X, Y))) return [X, Y]; }
      return [x, y];
    }
    town(x, y, min = 0) { let b = null, bd = 1e9; for (const t of this.towns) { if (t[3] < min) continue; const d = U.dxy(t[1], t[2], x, y); if (d < bd) { bd = d; b = t; } } return b && { n: b[0], x: b[1], y: b[2], d: bd }; }
    // "12 miles northeast of Hama"
    near(x, y) { const t = this.town(x, y, 1.2) || this.town(x, y); if (!t) return "the front"; return t.d < 3 ? t.n : Math.round(t.d) + " miles " + U.compass(U.head(t.x, t.y, x, y)) + " of " + t.n; }
    latlon(x, y) { const D = this.D; return U.latlon(D.proj, D.e0 + x * U.NM, D.n1 - y * U.NM); }
    fromLL(la, lo) { const p = U.fromLatLon(this.D.proj, la, lo); return [(p[0] - this.D.e0) / U.NM, (this.D.n1 - p[1]) / U.NM]; }
    dcs(x, y) { return [this.D.n1 - y * U.NM, this.D.e0 + x * U.NM]; } // DCS x (north), DCS y (east)
    fromDcs(n, e) { return [(e - this.D.e0) / U.NM, (this.D.n1 - n) / U.NM]; }
  }
  G.Terrain = Terrain;

  // load the data file and unpack its pictures. In the browser with a canvas, in Node with zlib (tests).
  G.loadTerrain = async function (name) {
    G._ter = G._ter || {}; if (G._ter[name]) return G._ter[name];
    if (!(window.MAPDATA && window.MAPDATA[name])) await G.loadData(name);
    const D = window.MAPDATA[name], T = new Terrain(name, D), m = await G.pixels(D.mask), e = await G.pixels(D.elev);
    const a = new Uint8Array(m.w * m.h); for (let i = 0; i < a.length; i++) a[i] = (m.d[i * m.s] + 8) >> 4;
    const b = new Uint8Array(e.w * e.h); for (let i = 0; i < b.length; i++) b[i] = e.d[i * e.s];
    T.setElev(b, e.w, e.h); T.setMask(a); return (G._ter[name] = T);
  };
  G.loadData = (name) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = "data/" + name + ".js"; s.onload = ok; s.onerror = () => no(new Error("Map data for " + name + " is missing")); document.head.appendChild(s); });
  G.pixels = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); ok({ w: i.width, h: i.height, d: x.getImageData(0, 0, i.width, i.height).data, s: 4 }); }; i.onerror = no; i.src = src; });
})(globalThis.DCG);
