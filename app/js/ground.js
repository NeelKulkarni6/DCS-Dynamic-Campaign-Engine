// Ground war. Companies of about ten vehicles drive by road, dig in, attack, break, refit and come back.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG, K = C.ground, V = G.VEH;
  const DIRECT = { tank: 1, ifv: 1 };
  const SLOW = [0, 1, 0.95, 0.42, 0.75, 0.3, 0.6]; // speed on each kind of ground
  G.DIRECT = DIRECT;

  Object.assign(G.War.prototype, {
    // ---------- first day: everybody already stands at the front
    deploy() {
      const F = this.F, open = F.sec.filter((s) => s.open);
      for (const s of "BR") {
        const f = [0.7, 1, 1.35][this.W.opt["gnd" + s]], mix = K.start;
        for (const kind in mix) { const n = Math.max(1, Math.round(mix[kind] * f)); for (let i = 0; i < n; i++) { const S = open[(i * (kind === "arty" ? 2 : 1) + (kind === "ifv" ? Math.floor(open.length / 2) : 0)) % open.length], c = this.addCompany(s, kind, S.x, S.y); c.sec = S.k; } }
        for (const S of F.sec) S["sup" + s] = 80;
        this.lineUp(s, true);
      }
    },

    // how strong a company fights right now
    power(c) {
      if (!c.n) return 0; const L = this.W.side[c.s];
      let p = (c.n / K.vehicles) * V[c.v].a * (0.45 + 0.0055 * c.sup) * (0.6 + 0.004 * c.mor) * this.skill(c.s) * (1 + (c.s === "B" ? L.lift * 0.55 : 0)) * Math.pow(L.mob || 1, 0.3);
      if (c.by && this.t - c.byT < 7200) p *= C.player.order; if (c.pin > this.t) p *= C.air.pinned; if (c.s === "R" && this.buff("gun")) p *= 0.75;
      if (c.s === "R") p *= this.W.edge.g * (C.mapEdge[this.W.map] || 1) * (L.terror ? 1.05 : 1);
      // far from home it gets harder, close to home easier: the line swings back. Your own success takes that away
      const S = this.F.sec[c.sec]; if (S) { let k = U.clamp((this.sideDir(c.s) * S.d) / K.stretch, -0.3, 0.3); const q = Math.max(0, 1 - 2.2 * this.W.side.B.lift); if ((c.s === "B") === k > 0) k *= q; p *= 1 - k; /* a company far ahead of its neighbours is hit from the sides */ p *= 1 - U.clamp((this.sideDir(c.s) * (S.ld || 0)) / 24 + (this.sideDir(c.s) * (S.lg || 0)) / 60, -0.24, 0.45); }
      // a big offensive has shells, fuel and reserves for some hours. After it the companies there are tired
      if (S) { const o = (L.ops || []).find((q) => q.k === S.k); if (o && o.push) p *= K.push; else if ((S["tr" + c.s] || 0) > this.t) p *= K.tired; }
      return p;
    },
    sideDir(s) { return s === "B" ? 1 : -1; }, // + d is toward RED

    // place in the line for a company of sector S
    slot(c, S, i, m, ahead = 0) {
      const F = this.F, q = this.sideDir(c.s), wd = Math.min(2.7, F.sw / m), u = S.u + (i - (m - 1) / 2) * wd + (((c.id * 7) % 10) - 4.5) * 0.05;
      let d = S.d; for (const o of F.sec) if (o.open && Math.abs(o.k - S.k) === 1) { const t = (u - S.u) / (o.u - S.u); if (t > 0) d = U.lerp(S.d, o.d, t); }
      d = F.edge(u, d, 3.5); d -= q * F.over(S, q); // the real line at this spot. Too far ahead: wait for the companies left and right
      const back = { tank: 1.05, ifv: 0.95, arty: 5.2, aa: 2.6, sup: 6 }[c.kind] + (((c.id * 13) % 7) - 3) * 0.05;
      d = U.clamp(d + q * (ahead - back), S.lo - 4 - back, S.hi + 4 + back);
      const p = F.pos(u, d), mine = this.T.piece(c.x, c.y), o = this.T.open(p[0], p[1], 0.7, U.rng(c.id * 31 + Math.round(d * 2)), (x, y) => !mine || this.T.piece(x, y) === mine); return o;
    },
    // tell every company of a side where to stand. jump = put them there right now (start of the war)
    lineUp(s, jump) {
      const F = this.F, side = this.W.side[s], by = {}; for (const c of this.W.cos) if (c.s === s && c.sec >= 0 && c.st !== "fall" && c.st !== "refit" && !c.by && c.kind !== "sup") { const g = DIRECT[c.kind] ? "d" : c.kind; ((by[c.sec] = by[c.sec] || {})[g] = by[c.sec][g] || []).push(c); }
      for (const k in by) for (const g in by[k]) {
        const S = F.sec[k], L = by[k][g].sort((a, b) => F.uv(a.x, a.y)[0] - F.uv(b.x, b.y)[0]), op = (side.ops || []).find((o) => o.k === +k);
        L.forEach((c, i) => {
          const att = op && g === "d" && c.n > c.max * 0.55 && c.mor > 45, [x, y] = this.slot(c, S, i, L.length, att ? 3.4 : 0);
          if (jump) { c.x = x; c.y = y; c.dig = 0.7; c.st = "hold"; c.dst = null; return; }
          if (c.stuck > this.t) return; if (c.cut) { if (c.mode !== "att" || !c.path) this.go(c, x, y, "att"); return; } const far = U.dxy(c.x, c.y, x, y), was = c.dst ? U.dxy(c.dst[0], c.dst[1], x, y) : 99;
          if (att) { if (was > 0.8 || c.mode !== "att") this.go(c, x, y, "att"); }
          else if (c.mode === "att" || (c.dst ? was > 0.9 : far > (c.tgt ? 2 : 1.1))) this.go(c, x, y, "move");
        });
      }
      if (jump) { const hubs = this.hubs(s); this.W.cos.filter((c) => c.s === s && c.kind === "sup").forEach((c, i) => { const h = hubs[i % hubs.length]; const p = this.T.open(h.x, h.y, 0.8, this.r); c.x = p[0]; c.y = p[1]; c.st = "load"; c.tm = this.t + 600 + i * 2400; }); }
    },

    go(c, x, y, mode = "move") {
      const E = this.W.bases.find((b) => b.s !== c.s && U.dxy(b.x, b.y, x, y) < K.noGo + 0.3); if (E) { const h = U.head(E.x, E.y, c.x, c.y);[x, y] = U.move(E.x, E.y, h, K.noGo + 0.5); }
      const d = U.dxy(c.x, c.y, x, y), q = this.sideDir(c.s); this.T.foe = mode === "att" || d < 2 ? null : (a, b) => q * this.F.at(a, b) < -0.25; /* no trips through enemy ground */ const p = this.T.route(c.x, c.y, x, y, c.road !== 0 && (d > 3.2 || (d > 1.6 && mode === "move" && !c.tgt) || (d > 0.9 && this.T.hard(c.x, c.y, x, y) > 17))); this.T.foe = null;
      if (!p) { c.dst = null; c.path = null; c.stuck = this.t + 5400; if (c.sec >= 0 && !c.by && c.kind !== "sup" && this.r() < 0.5) c.sec = -1; return false; }
      c.path = p; c.pi = 1; c.dst = [x, y]; c.mode = mode; c.dig = 0; if (c.st !== "fall") c.st = mode === "att" ? "att" : "move"; return true;
    },
    // supply hubs a side can still use. A base works as an emergency hub
    hubs(s) { const land = (o) => this.roadTo(o); let L = this.W.sites.filter((o) => o.s === s && o.k === "sup" && this.siteUp(o) && land(o)); if (L.length < 1) L = L.concat(this.W.bases.filter((b) => b.s === s && land(b)).sort((a, b) => U.dist(a, this.F.f) - U.dist(b, this.F.f)).slice(0, 2)); return L.length ? L : [this.W.bases.filter((b) => b.s === s).sort((a, b) => U.dist(a, this.F.f) - U.dist(b, this.F.f))[0]]; },
    // can vehicles drive from here to the front? (islands cannot)
    roadTo(o) { if (o.rd === undefined) { const S = this.F.sec.find((q) => q.open), r = S && this.T.route(o.x, o.y, S.x, S.y); o.rd = r && U.sum(r.slice(1).map((p, i) => U.dxy(p[0], p[1], r[i][0], r[i][1]))) < 420 ? 1 : 0; } return o.rd === 1; },
    rear(c) { // where a tired company goes
      const L = this.hubs(c.s).filter((h) => U.dxy(h.x, h.y, c.x, c.y) > 6); L.sort((a, b) => U.dist(a, c) - U.dist(b, c)); const h = L[0] || this.W.bases.find((b) => b.s === c.s); const v = this.F.uv(h.x, h.y), S = this.F.sec[Math.max(0, c.sec)] || this.F.sec[0]; if (Math.abs(v[1] - S.d) > 70) { const p = this.F.pos(S.u, S.d - this.sideDir(c.s) * 26); if (this.T.passable(p[0], p[1])) return this.T.open(p[0], p[1], 2.5, this.r); } return this.T.open(h.x, h.y, 1.2, this.r);
    },
    fallBack(c, why) { if (c.st === "fall" || c.st === "refit") return; if (c.cut && why) return this.giveUp(c); c.st = "fall"; c.by = 0; c.tgt = 0; c.dig = 0; c.ord = null; const p = this.rear(c); if (!this.go(c, p[0], p[1], "fall")) { c.st = "refit"; } else c.st = "fall"; if (why) this.ev("broke", { s: c.s, co: c.id, n: c.nm, x: c.x, y: c.y }); },

    // companies whose way home is cut: no supplies, they try to break out. Broken, they give up
    cutOff() {
      const n = this.F.pockets(), W = this.W, now = []; for (const c of W.cos) { const q = n && c.n && c.st !== "refit" && this.F.isCut(c.x, c.y, c.s) ? (c.cut || 0) + 1 : 0; if (q === 2) now.push(c); if (q) c.cut = q; else delete c.cut; }
      for (const s of "BR") { const L = now.filter((c) => c.s === s && c.kind !== "sup"); if (L.length) this.ev("cutoff", { s, n: L[0].nm, m: L.length, x: L[0].x, y: L[0].y }); }
    },
    // nobody lives for days behind the enemy line: after some hours the vehicles run dry one by one, then the company is gone. Called every 10 minutes
    strays() {
      for (const c of this.W.cos.slice()) {
        if (!c.n || (this.imm && this.imm.has(c.id))) continue; const own = this.sideDir(c.s) * this.F.at(c.x, c.y), out = !!c.cut || (own < -0.05 && this.ahead(c) > 1.2);
        c.wr = out ? (c.wr || 0) + 1 / 6 : Math.max(0, (c.wr || 0) - 0.5); if (!c.wr) { delete c.wr; continue; } if (c.wr >= K.gone) this.giveUp(c); else if (c.wr >= K.lost && this.r() < 0.4) { this.killVeh(c, { s: U.other(c.s), by: "lost" }); if (c.n && this.get(c.id)) c.mor = Math.max(20, c.mor); }
      }
    },
    giveUp(c) { const n = c.n, e = U.other(c.s); this.hurt(c.s, this.crewOf(c, n), 0.04, 0.14, 0.78); this.W.tl[c.s].vl += n; this.W.tl[e].gk += n; if (this.live) for (let i = 0; i < c.max; i++) if (c.al & (1 << i)) this.fx.push({ k: "veh", c: c.id, i, x: c.x, y: c.y, src: "co", from: 0 }); this.ev("giveup", { s: c.s, n: c.nm, kind: c.kind, m: n, x: c.x, y: c.y }); this.drop("cos", c); },

    // miles a company stands in front of the line
    ahead(c) { const [u, d] = this.F.uv(c.x, c.y); return this.sideDir(c.s) * (d - this.F.edge(u, d, 6)); },
    // ---------- every step
    groundStep(dt) {
      const W = this.W, h = dt / 3600, T = this.T;
      for (const c of W.cos) {
        if (!c.n) continue; const L = W.side[c.s];
        // drive
        let mv = 0;
        if (c.path && c.pi < c.path.length) {
          const q = this.sideDir(c.s), own = q * this.F.at(c.x, c.y); /* above 0: on own ground */
          // in contact a company stops and fights. On enemy ground only an attack does that, everybody else gets back to the line. An attack does not run away from its line
          const hold = (c.mode === "att" && c.tgt && c.near < K.contact * 0.8) || (c.mode === "move" && c.tgt && c.roe && DIRECT[c.kind] && c.near < K.contact * 0.8 && c.sec >= 0 && !c.by && own > -0.04) || (c.mode === "att" && !c.by && !c.cut && own < -0.1 && this.ahead(c) > K.lead);
          if (!hold) {
            const seg = c.path[c.pi], road = seg[2]; let v = road ? K.road * (c.kind === "sup" ? 1.12 : 1) : K.offroad * SLOW[T.cover(c.x, c.y)] || 5; if (c.mode === "att") v = Math.min(v, c.tgt ? 2.4 : 8) * (c.pin > this.t ? 0.3 : 1); v *= 0.6 + 0.004 * c.sup;
            let left = v * h; mv = v;
            while (left > 0 && c.pi < c.path.length) { const p = c.path[c.pi], d = U.dxy(c.x, c.y, p[0], p[1]); if (d <= left) { if (d > 1e-4) c.h = U.head(c.x, c.y, p[0], p[1]); c.x = p[0]; c.y = p[1]; c.pi++; left -= d; } else { const a = U.head(c.x, c.y, p[0], p[1]); c.h = a; c.x += Math.sin(a) * left; c.y -= Math.cos(a) * left; left = 0; } }
            c.onRoad = road; if (c.pi >= c.path.length) this.arrived(c);
          }
        }
        c.sp = mv;
        if (!mv && c.st !== "refit") { c.dig = Math.min(1, c.dig + h / K.dig); if (c.tgt) { const e = this.get(c.tgt); if (e) c.h = U.turn(c.h, U.head(c.x, c.y, e.x, e.y), 0.5 * dt); } else if (c.sec >= 0 && DIRECT[c.kind]) c.h = U.turn(c.h, c.s === "B" ? Math.atan2(this.F.ax, -this.F.ay) : Math.atan2(-this.F.ax, this.F.ay), 0.3 * dt); } else if (mv) c.dig = 0;
        // shoot
        if (c.tgt) {
          const e = this.get(c.tgt);
          if (!e || !e.n) c.tgt = 0;
          else {
            const def = V[e.v].d * (1 + K.digBonus * e.dig) * ([1, 1, 1, 1.18, 1.3, 1.15, 1][T.cover(e.x, e.y)] || 1), run = e.st === "fall" ? 0.55 : 1;
            const rate = (c.kind === "arty" ? K.artyKill * (c.hot ? 1 : 0.3) * (0.7 + 0.3 * W.wx.vis) : K.kill * 10) * this.power(c) * run / def;
            if (this.r() < rate * h) { this.killVeh(e, { co: c.id, s: c.s, by: c.kind === "arty" ? "arty" : "co" }); c.k++; c.mor = Math.min(100, c.mor + 2.5); }
            c.sup = Math.max(6, c.sup - 2.6 * h);
          }
        }
        // rest and refit
        if (c.st === "refit") {
          c.mor = Math.min(100, c.mor + 9 * h); c.sup = Math.min(100, c.sup + 26 * h * (0.3 + 0.7 * L.sup));
          if (c.n < c.max && L.veh >= 1 && this.r() < K.refit * h * (0.4 + 0.6 * L.sup)) { L.veh--; for (let i = 0; i < c.max; i++) if (!(c.al & (1 << i))) { c.al |= 1 << i; break; } c.n++; }
          if (c.n >= c.max * 0.9 && c.mor > 72 && c.sup > 60) { c.st = "hold"; c.sec = -1; c.dst = null; }
        } else { const S = c.sec >= 0 ? this.F.sec[c.sec] : null, want = S ? S["sup" + c.s] : 60; c.sup += (want - c.sup) * Math.min(1, h * 0.55) - (mv ? 0.8 * h : 0.2 * h); c.sup = U.clamp(c.sup, 5, 100); if (c.cut) { c.sup = Math.max(4, c.sup - 5 * h); c.mor -= 6 * h; } const calm = c.tgt ? -1.2 : 3; c.mor = U.clamp(c.mor + (calm + (c.sup - 45) * 0.045) * h, 0, 100); }
        if (c.kind !== "sup" && c.st !== "fall" && c.st !== "refit" && (c.n <= c.max * K.broke || c.mor < K.retreat)) this.fallBack(c, true);
      }
    },
    arrived(c) {
      c.path = null; const d = c.dst; c.dst = null;
      if (c.st === "fall") { c.st = "refit"; c.mode = ""; return; }
      if (c.kind === "sup" && !c.by) return this.supArrive(c);
      c.st = "hold"; if (c.by && c.ord && c.ord.k === "move") c.ord = { k: "dig" }; void d;
    },
    // who shoots at whom. Called every half minute of war
    contacts() {
      const A = this.W.cos.filter((c) => c.n), B = A.filter((c) => c.s === "B"), R = A.filter((c) => c.s === "R");
      for (const c of A) {
        const E = c.s === "B" ? R : B; let best = null, bd = 1e9; c.near = 99;
        if (c.kind === "sup" || c.st === "refit") { c.tgt = 0; continue; }
        if (c.kind === "arty") {
          c.hot = 0; if (c.st === "fall" || c.sp > 0) { c.tgt = 0; continue; }
          if (c.fm) { if (this.t > c.fm.t) c.fm = null; else for (const e of E) { const d = U.dxy(e.x, e.y, c.fm.x, c.fm.y); if (d < 1.6 && d < bd && U.dist(c, e) < K.arty) { bd = d; best = e; } } if (best) c.hot = 1; }
          if (!best) for (const e of E) { const d = U.dist(c, e); if (d > K.arty) continue; const v = d - (e.tgt ? 12 : 0) - (e.st === "att" ? 4 : 0); if (v < bd) { bd = v; best = e; } }
          if (best && best.tgt) c.hot = 1;
        } else {
          const rng = c.kind === "aa" ? 0.8 : K.contact;
          for (const e of E) { const d = U.dist(c, e); if (d < c.near) c.near = d; if (d < rng && d < bd) { bd = d; best = e; } }
          if (c.st === "fall") best = null; if (best && !c.roe && !best.tgt) best = null;
        }
        if (best && !c.tgt && this.live) this.fx.push({ k: "contact", x: c.x, y: c.y }); c.tgt = best ? best.id : 0;
      }
    },
    // one vehicle is destroyed. src: { s, by: co|arty|fl|cheat, co, fl, p }
    killVeh(c, src) {
      if (!c.n || (this.imm && this.imm.has(c.id) && src.by !== "dcs")) return; const on = []; for (let i = 0; i < c.max; i++) if (c.al & (1 << i)) on.push(i); if (!on.length) return; const i = src.i !== undefined && on.includes(src.i) ? src.i : on[Math.floor(this.r() * on.length)];
      c.al &= ~(1 << i); c.n--; c.l++; c.mor = Math.max(0, c.mor - 7.5); this.W.tl[c.s].vl++; if (src.s) this.W.tl[src.s].gk++;
      if (src.by === "lost") this.hurt(c.s, this.crewOf(c), 0.1, 0.25, 0.6); else this.hurt(c.s, this.crewOf(c)); this.W.side[c.s].lastVeh = this.t; if (this.live) this.fx.push({ k: "veh", c: c.id, i, x: c.x, y: c.y, src: src.by, from: src.co || src.fl || 0 });
      if (!c.n) { this.ev("codead", { s: c.s, n: c.nm, kind: c.kind, x: c.x, y: c.y, src }); this.drop("cos", c); }
    },

    // where every single vehicle stands: a column on the road, a battle line, a battery
    slots(q, road, e) {
      const n = q.max, o = []; if (road && q.path) { // column: one behind the other on the way already driven
        let i = q.pi - 1, x = q.x, y = q.y, h = q.h, left = 0; for (let j = 0; j < n; j++) { let need = j ? 0.03 : 0; while (need > 0 && i >= 0) { const p = q.path[i], d = U.dxy(x, y, p[0], p[1]); if (d > 1e-6) h = U.head(p[0], p[1], x, y); if (d <= need) { x = p[0]; y = p[1]; need -= d; i--; } else { const a = U.head(x, y, p[0], p[1]); x += Math.sin(a) * need; y -= Math.cos(a) * need; need = 0; } } if (need > 0) { const p = U.move(x, y, h + Math.PI, need); x = p[0]; y = p[1]; } { const c0 = this.T.cover(x, y); let X = x, Y = y; if (c0 === 0 || c0 === 4 || c0 === 6) { const s = this.T.snap(x, y, 0.5); if (s && s.d > 0.008) { X = s.x; Y = s.y; } } o.push([X, Y, h]); } } void left; return o; }
      const h = e ? U.head(q.x, q.y, e.x, e.y) : q.h, r = Math.cos(h), s = Math.sin(h), T = this.T; for (let j = 0; j < n; j++) { let a, b; const u = G.hash2(q.id, j) - 0.5, v = G.hash2(j, q.id) - 0.5; if (q.kind === "arty") { a = ((j % 3) - 1) * 0.05 + u * 0.012; b = (j < 3 ? -0.022 : 0.022) + v * 0.01; } else if (q.kind === "aa") { a = [0, -0.1, 0.1, 0][j] + u * 0.02; b = [-0.09, 0, 0, 0.09][j] + v * 0.02; } else if (q.kind === "sup") { a = ((j % 4) - 1.5) * 0.017; b = (j < 4 ? -0.011 : 0.011); } else if (q.sp > 0) { a = (j - (n - 1) / 2) * 0.055 + u * 0.012; b = Math.abs(j - (n - 1) / 2) * 0.026 + v * 0.02; } else { a = (j - (n - 1) / 2) * 0.078 + u * 0.03; b = v * 0.07 + (j % 2) * 0.02; } let X = q.x + a * r - b * s, Y = q.y + a * s + b * r; const p = this.stand(X, Y, q.id * 16 + j, o); o.push([p[0], p[1], h]); } return o; },
    // nobody stands in a house, a river or the sea: the nearest free ground around the place, or a road when it is all town
    stand(X, Y, key, o) {
      const T = this.T, good = (x, y) => { const c = T.cover(x, y); return c === 1 || c === 2; }, free = (x, y) => { const c = T.cover(x, y); return c !== 0 && c !== 4 && c !== 6; }, C = (this.sp = this.sp || new Map()), m = C.get(key); if (good(X, Y)) return [X, Y]; if (m && Math.abs(m[0] - X) < 0.006 && Math.abs(m[1] - Y) < 0.006) return [m[2], m[3]];
      const apart = (x, y) => !o.some((q) => U.dxy(q[0], q[1], x, y) < 0.013); let p = null; for (let k = 1; k < 90 && !p; k++) { const a = key * 0.7 + k * 2.399963, d = 0.026 * Math.sqrt(k), x = X + Math.sin(a) * d, y = Y - Math.cos(a) * d; if (good(x, y) && apart(x, y)) p = [x, y]; } if (!p && free(X, Y)) p = [X, Y]; for (let k = 1; k < 420 && !p; k++) { const a = key * 0.7 + k * 2.399963, d = 0.028 * Math.sqrt(k), x = X + Math.sin(a) * d, y = Y - Math.cos(a) * d; if (free(x, y) && apart(x, y)) p = [x, y]; }
      if (!p) for (let k = 0; k < 40 && !p; k++) { const a = key + k * 2.399963, d = 0.02 * Math.sqrt(k), s = T.snap(X + Math.sin(a) * d, Y - Math.cos(a) * d, 3); if (s && T.cover(s.x, s.y) !== 0 && apart(s.x, s.y)) p = [s.x, s.y]; }
      if (!p) p = [X, Y]; if (C.size > 4000) C.clear(); C.set(key, [X, Y, p[0], p[1]]); return p;
    },

    // ---------- supply columns: load at a hub, drive to a sector, unload, drive back
    supArrive(c) {
      if (c.go === "front") { c.st = "unload"; c.tm = this.t + 1500; } else { c.st = "load"; c.tm = this.t + 1800; }
    },
    supplyStep(h) {
      const F = this.F, W = this.W;
      for (const S of F.sec) if (S.open) for (const s of "BR") { const L = W.side[s]; let use = 1.7; for (const c of W.cos) if (c.s === s && c.sec === S.k && c.kind !== "sup") use += c.tgt ? 1.1 : c.sp ? 0.5 : 0.22; const v = S["sup" + s] ?? 80; S["sup" + s] = U.clamp(v - use * h + (v < 34 ? 3.5 * h : 0), 8, 100); void L; }
      for (const c of W.cos) {
        if (c.kind !== "sup" || !c.n || c.by) continue; const L = W.side[c.s];
        if (c.n < c.max && c.st === "load" && L.veh >= 1 && this.r() < 3 * h) { L.veh--; for (let i = 0; i < c.max; i++) if (!(c.al & (1 << i))) { c.al |= 1 << i; break; } c.n++; }
        if ((c.st === "load" || c.st === "hold") && this.t >= (c.tm || 0)) { // take a load to the sector that needs it most
          const L2 = F.sec.filter((S) => S.open && !W.cos.some((o) => o !== c && o.s === c.s && o.kind === "sup" && o.go === "front" && o.sec === S.k)); if (!L2.length || L.sup < 0.04) { c.tm = this.t + 1200; continue; }
          L2.sort((a, b) => a["sup" + c.s] - b["sup" + c.s] + (L.ops && L.ops.some((o) => o.k === a.k) ? -12 : 0) - (L.ops && L.ops.some((o) => o.k === b.k) ? -12 : 0)); const S = L2[0], p = this.slot(c, S, 0, 1);
          c.sec = S.k; c.go = "front"; c.load = c.n / c.max; L.sup = Math.max(0, L.sup - 0.02); if (!this.go(c, p[0], p[1], "move")) { c.go = ""; c.st = "load"; c.tm = this.t + 3600; }
        } else if (c.st === "unload" && this.t >= c.tm) {
          const S = F.sec[c.sec]; if (S) S["sup" + c.s] = Math.min(100, (S["sup" + c.s] ?? 50) + 46 * (c.load || 0)); c.go = "back"; const hub = this.hubs(c.s).sort((a, b) => U.dist(a, c) - U.dist(b, c))[0], p = this.T.open(hub.x, hub.y, 0.9, this.r); if (!this.go(c, p[0], p[1], "move")) { c.st = "load"; c.tm = this.t + 3600; }
        }
      }
    },

    // ---------- ground headquarters, one call per side every ten minutes
    groundHQ(s) {
      const W = this.W, F = this.F, L = W.side[s], r = this.r, e = U.other(s), open = F.sec.filter((q) => q.open), mine = W.cos.filter((c) => c.s === s && c.n), foe = W.cos.filter((c) => c.s === e && c.n && DIRECT[c.kind] && c.st !== "refit" && c.st !== "fall");
      L.ops = L.ops || []; const own = {}, opp = {}; for (const S of open) { own[S.k] = 0.12; opp[S.k] = 0.12; }
      for (const c of mine) if (DIRECT[c.kind] && c.st !== "refit" && c.st !== "fall" && own[c.sec] !== undefined) own[c.sec] += this.power(c);
      for (const c of foe) { const [u, d] = F.uv(c.x, c.y); let b = null, bd = 9; for (const S of open) { const q = Math.abs(S.u - u) + Math.max(0, Math.abs(S.d - d) - 7) * 0.4; if (q < bd) { bd = q; b = S; } } if (b) opp[b.k] += this.power(c) * (1 + 0.35 * c.dig); }
      L.own = own; const day = U.daylight(this.t);
      // finish attacks that ran out of steam
      for (const o of L.ops.slice()) { const S = F.sec[o.k], gain = this.sideDir(s) * (S.d - o.d0), weak = this.t - o.t0 > (o.push ? 18000 : 0) && (own[o.k] < opp[o.k] * 0.62 || own[o.k] < 0.7), lim = this.sideDir(s) > 0 ? S.hi - S.d : S.d - S.lo; if (this.t > o.until || gain > o.max || weak || lim < 1.2 || this.sideDir(s) * (S.ld || 0) > 8.5 || (S["sup" + s] < 26 && this.t - o.t0 > 7200)) { L.ops.splice(L.ops.indexOf(o), 1); if (o.push) S["tr" + s] = this.t + r.range(12, 22) * 3600; if (!o.side) L.rest = this.t + r.range(4, 11) * 3600; if (o.big || Math.abs(gain) > 3) this.ev("opend", { s, k: o.k, gain, x: S.x, y: S.y }); } }
      // start a new one
      if (L.ops.filter((o) => !o.side).length < (L.lift > 0.2 ? 3 : 2) && this.t > (L.rest || 0) && (s === "R" || W.opt.hqGnd) && !W.cheat["freeze" + s]) {
        for (const S of open) if (!S.ezT || this.t > S.ezT) { S.ezT = this.t + 7200; S.ezB = F.ease(S, 1); S.ezR = F.ease(S, -1); } const free = mine.filter((c) => DIRECT[c.kind] && c.st === "hold" && c.sec < 0).length, cand = open.filter((S) => !L.ops.some((o) => o.k === S.k)).map((S) => { const room = this.sideDir(s) > 0 ? S.hi - S.d : S.d - S.lo, lost = -this.sideDir(s) * S.d; return { S, q: ((own[S.k] + free * 0.55) / opp[S.k]) * (0.7 + 0.3 * day) * (0.55 + 0.0055 * S["sup" + s]) * U.clamp(room / 6, 0, 1) * (1 + U.clamp(lost / 30, -0.35, 0.6)) * U.clamp(1.12 - (this.sideDir(s) * (S.ld || 0)) / 12, 0.05, 1.6) * (0.35 + 0.8 * (S["ez" + s] || 0.8)) }; }).sort((a, b) => b.q - a.q);
        const c = cand[0], nerve = 0.95 + r() * 0.75 - L.lift * 0.6 - (L.mor - 60) * 0.006; if (!L.nb) L.nb = this.t + r.range(9, 40) * 3600; const push = this.t > L.nb && L.sup > 0.3; if (c && (c.q > nerve || (push && c.q > 0.45)) && L.sup > 0.2 && r() < 0.5) { const o = { k: c.S.k, t0: this.t, until: this.t + (push ? r.range(11, 19) : r.range(5, 11)) * 3600, d0: c.S.d, max: r.range(2.6, 5.4) * (push ? 2.6 : 1) * (1 + L.lift), big: push, push }; if (push) { L.nb = this.t + r.range(38, 74) * 3600; this.mass(s, c.S.k, 4); } L.ops.push(o); this.ev("op", { s, k: o.k, x: c.S.x, y: c.S.y, big: o.big });
          /* the companies left and right come along, so the line bends instead of growing a needle */ for (const S of open) if (Math.abs(S.k - o.k) === 1 && !L.ops.some((q) => q.k === S.k) && (own[S.k] + free * 0.3) / opp[S.k] > 0.62 && this.sideDir(s) * (S.ld || 0) < 5) L.ops.push({ k: S.k, t0: this.t, until: o.until - 3600, d0: S.d, max: o.max * 0.75, big: false, push: o.push, side: 1 }); }
      }
      // send companies without a sector where they are needed: attacks first, then the weakest place
      const need = (S, kind) => { const op = L.ops.find((o) => o.k === S.k); if (kind === "arty" || kind === "aa") { const n = mine.filter((c) => c.kind === kind && c.sec === S.k && c.st !== "refit" && c.st !== "fall").length; return (op ? 1.6 : 1) * (kind === "arty" ? 1 + opp[S.k] * 0.3 : 1) - n * 1.5; } return opp[S.k] * (op ? 1.9 : 1.05) + 0.5 - own[S.k] + (own[S.k] < 0.3 ? 1.6 : 0); /* no strip stays empty */ };
      for (const c of mine) {
        if (c.by || c.kind === "sup" || c.st === "fall" || c.st === "refit") continue; if (c.sec >= 0 && F.sec[c.sec].open) continue; if (s === "B" && !W.opt.hqGnd && c.sec >= 0) continue;
        const S = open.slice().sort((a, b) => need(b, c.kind) - need(a, c.kind))[0]; if (!S) break; c.sec = S.k; if (DIRECT[c.kind]) own[S.k] += this.power(c);
      }
      // move reserves from a strong place to a weak one, one company at a time
      const gap = open.map((S) => ({ S, q: need(S, "tank") })).sort((a, b) => b.q - a.q); if (gap.length > 1 && gap[0].q > 0.75 && gap[gap.length - 1].q < 0.15) { const from = gap[gap.length - 1].S, c = mine.filter((q) => DIRECT[q.kind] && q.sec === from.k && !q.tgt && !q.by && q.st === "hold" && q.n > q.max * 0.7).sort((a, b) => U.dist(a, gap[0].S) - U.dist(b, gap[0].S))[0]; if (c && mine.filter((q) => DIRECT[q.kind] && q.sec === from.k).length > 1) c.sec = gap[0].S.k; }
      if (s === "R" ? !W.cheat.freezeR : true) this.lineUp(s);
      this.raise(s);
    },
    // the player starts a big offensive in one strip of the front. It costs supplies and cannot be done every day
    // bring companies together for an offensive: the nearest ones from strips that can spare them
    mass(s, k, n) {
      const S = this.F.sec[k], L = this.W.side[s], D = this.W.cos.filter((c) => c.s === s && c.n && DIRECT[c.kind] && !c.by && !c.cut && c.st !== "refit" && c.st !== "fall"), cnt = {}; for (const c of D) cnt[c.sec] = (cnt[c.sec] || 0) + 1;
      for (const c of D.filter((q) => q.sec !== k && q.n > q.max * 0.6 && q.mor > 48 && !q.tgt).sort((a, b) => U.dist(a, S) - U.dist(b, S))) { if (n <= 0) break; if (c.sec >= 0 && (cnt[c.sec] < 2 || (L.ops || []).some((o) => o.k === c.sec && !o.side))) continue; if (c.sec >= 0) cnt[c.sec]--; c.sec = k; n--; }
    },
    offWait() { return Math.max(0, (this.W.side.B.nm || 0) - this.t) / 3600; },
    offensive(k) {
      const W = this.W, L = W.side.B, S = this.F.sec[k], r = this.r; if (!S || !S.open) return "There is no front to attack here."; L.ops = L.ops || []; if (L.ops.some((o) => o.k === k && o.push)) return "Our offensive there is already running."; if (this.offWait() > 0) return "The army needs " + U.dur(this.offWait()) + " more before the next big offensive.";
      if (L.sup < 0.25 || L.ammo < 0.12) return "Not enough supplies and shells for a big offensive. Protect the depots first."; if (S.hi - S.d < 2) return "We cannot get closer to that base.";
      if (!W.cos.some((c) => c.s === "B" && c.n && DIRECT[c.kind] && c.st !== "refit" && c.st !== "fall")) return "No company is ready to attack."; const until = this.t + r.range(13, 19) * 3600, max = 12 * (1 + L.lift); L.ops = L.ops.filter((o) => o.k !== k); L.ops.push({ k, t0: this.t, until, d0: S.d, max, big: true, push: true, me: 1 });
      for (const q of this.F.sec) if (q.open && Math.abs(q.k - k) === 1 && !L.ops.some((o) => o.k === q.k)) L.ops.push({ k: q.k, t0: this.t, until: until - 3600, d0: q.d, max: max * 0.75, big: false, push: true, side: 1 });
      this.mass("B", k, 5); L.nm = this.t + 44 * 3600; L.nb = Math.max(L.nb || 0, L.nm); L.sup = Math.max(0, L.sup - 0.08); S.supB = Math.min(100, (S.supB || 60) + 25); this.ev("op", { s: "B", k, x: S.x, y: S.y, big: true }); this.lineUp("B"); return "";
    },
    // new companies come out of the vehicle pool, at a factory if one still works
    raise(s) {
      const W = this.W, L = W.side[s], mine = W.cos.filter((c) => c.s === s), n = mine.length; if (n >= L.cap || L.veh < 6) return null;
      const cnt = { tank: 0, ifv: 0, arty: 0, aa: 0, sup: 0 }; for (const c of mine) cnt[c.kind]++; const want = { tank: 0.31, ifv: 0.31, arty: 0.14, aa: 0.1, sup: 0.14 }; let k = "tank", b = -9; for (const q in want) { const v = want[q] - cnt[q] / Math.max(1, n); if (v > b) { b = v; k = q; } }
      return this.spawnCo(s, k, true);
    },
    spawnCo(s, kind, pay) {
      const W = this.W, r = this.r, F = this.F; let at = W.sites.filter((o) => o.s === s && (o.k === "fac" || o.k === "camp") && this.siteUp(o) && this.roadTo(o)); if (!at.length) at = W.bases.filter((b) => b.s === s && this.roadTo(b)); if (!at.length) at = this.hubs(s); const o = r.pick(at), p = this.T.open(o.x, o.y, 1.1, r), c = this.addCompany(s, kind, p[0], p[1]); if (pay) W.side[s].veh = Math.max(0, W.side[s].veh - c.n);
      c.st = kind === "sup" ? "load" : "hold"; c.tm = this.t + 600; c.sec = -1; void F; this.ev("raise", { s, n: c.nm, kind, x: c.x, y: c.y, at: o.n }); return c;
    },

    // ---------- orders from the player
    order(c, o) {
      if (!c || !c.n) return "That company is gone."; if (c.st === "fall") return c.nm + " is falling back and cannot take orders now."; if (o.k === "hq") { c.by = 0; c.ord = null; c.st = c.path ? c.st : "hold"; if (c.kind === "sup") { c.st = "load"; c.tm = this.t + 300; } return ""; }
      c.by = 1; c.byT = this.t; c.ord = { k: o.k, x: o.x, y: o.y }; if (c.st === "refit") c.st = "hold";
      if (o.k === "dig") { c.path = null; c.dst = null; c.st = "hold"; c.sp = 0; return ""; }
      if (o.k === "back") { const [u, d] = this.F.uv(c.x, c.y), p = this.F.pos(u, d - this.sideDir(c.s) * 6); return this.go(c, p[0], p[1], "move") ? "" : "No way back from here."; }
      if (o.k === "refit") { this.fallBack(c); return ""; }
      if (o.k === "fire") { if (c.kind !== "arty") return "Only artillery can fire a mission."; if (U.dxy(c.x, c.y, o.x, o.y) > K.arty) return "Too far. This battery reaches " + K.arty + " miles."; c.fm = { x: o.x, y: o.y, t: this.t + 2400 }; c.path = null; c.dst = null; c.st = "hold"; return ""; }
      if (!this.T.passable(o.x, o.y)) return "Vehicles cannot get there.";
      return this.go(c, o.x, o.y, o.k === "att" ? "att" : "move") ? "" : "There is no way to that place.";
    },
  });
})(globalThis.DCG);
