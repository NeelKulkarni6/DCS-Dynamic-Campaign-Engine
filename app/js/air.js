// Air war: how flights move, refuel, drop, get hit and come home. What they decide is in pilot.js.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG, AIR = G.AIR, A = C.air;
  const SUPPORT = { AWACS: 1, TANKB: 1, TANKD: 1, UAV: 1, LIFT: 1, CSAR: 1 };
  G.SUPPORT = SUPPORT;
  const alive = (f) => { let n = 0; for (const a of f.ac) if (a.a) n++; return n; };
  G.alive = alive;

  Object.assign(G.War.prototype, {
    // ---------- a new flight. The jets are taken from the squadron right away
    makeFlight(q, tk, n, o) {
      const s = q.s, a = AIR[q.ty], r = this.r, H = (o.from && this.get(o.from)) || this.homeOf(q); n = Math.min(n, this.ready(q)); if (n < 1) return null; q.out += n; q.so += n;
      const L = s === "B" ? G.NAMES.call[q.ty] || G.NAMES.call.any : null, W = this.W; let cs, ci = null;
      if (L) { const c = L[(q.ci + Math.floor((W.used["f" + q.ty] = (W.used["f" + q.ty] || 0) + 1) / 8)) % L.length], k = 1 + (W.used["f" + q.ty] % 8); cs = c[0] + " " + k; ci = [c[1], k]; } else cs = "Flight " + r.int(1, 7) + r.int(1, 8) + r.int(0, 9);
      const ps = q.pl.map((id) => this.get(id)).filter((p) => p && p.st === "ok" && p.dt <= this.t).sort((x, y) => x.so - y.so + (x.k > y.k ? -1.5 : 1.5) * r()), clean = tk === "STR" || tk === "OCA" || tk === "RWY" || tk === "DEAD" || tk === "CAS" || tk === "BAI" || tk === "SHIP" ? 0.5 : 1;
      const f = { id: this.nid(), s, sq: q.id, ty: q.ty, tk, cs, ci, n0: n, ac: [], x: H.x, y: H.y, x0: H.x, y0: H.y, alt: 0, h: ((H.rh ?? U.deg(H.h || 0)) * Math.PI) / 180, v: 0, wp: o.wp || [], wi: 0, st: "plan", t0: o.t0, pk: o.pk || 0, lead: o.lead || 0, tg: o.tg || null, fuel: a.h, eng: 0, ev: 0, cd: 0, nx: 0, by: 0, made: this.t, k: 0, g: 0, base: q.b, rtb: "", until: 0, stay: 0, orb: 0, ref: 0, refd: 0, rt: 0, roll: 0, hunt: 0, ord: null, vol: 0, vs: 0, nf: 0, fg: 0, from: o.from || 0, sh: 0, seen: 0, crank: 0, cs2: 1, th: 0, hc: 0, div: 0, stn: "", why: "", tot: 0, late: 0, tm: 0, lost: 0, nofly: 0, tz: 0, rel: 0, dcs: 0 };
      for (let i = 0; i < n; i++) { const p = ps[i] || this.newPilot(s, q); if (!q.pl.includes(p.id)) q.pl.push(p.id); p.dt = this.t + 6 * 3600; f.ac.push({ p: p.id, a: 1, d: 0, am: Math.max(a.aam ? 2 : 0, Math.round(a.aam * clean)), ir: a.ir, ag: G.TASK[tk].ag ? 2 : 0, hm: tk === "SEAD" || tk === "DEAD" ? (a.harm ? 2 : 1) : 0 }); }
      return this.add("fl", f);
    },
    jetsUp: alive,
    home(f) { // nearest usable base, the own one first. The carrier moves, so ask again
      const q = this.get(f.sq); if (!f.div) { const b0 = f.from && this.get(f.from); if (b0 && this.baseUp(b0)) return b0; if (q && this.canFly(q)) return this.homeOf(q); } const a = AIR[f.ty], need = a.helo ? 0 : a.big ? 2200 : 1400; let b = null, bd = 1e9; for (const o of this.W.bases) if (o.s === f.s && this.baseUp(o) && o.len >= need) { const d = U.dist(o, f); if (d < bd) { bd = d; b = o; } } if (b) f.div = b.id; return b || (q ? this.homeOf(q) : this.W.bases.find((o) => o.s === f.s && o.hq));
    },
    goHome(f, why) { if (f.rtb) return; f.rtb = why || "done"; f.eng = 0; f.hunt = 0; f.ord = null; const H = this.home(f); f.wp = f.wp.slice(0, f.wi); f.wp.push({ k: "LAND", x: H.x, y: H.y, alt: 0 }); },
    // what the player sees as the state of a flight
    status(f) {
      if (f.st === "plan") return "Takes off at " + U.hm(f.t0); if (f.st === "prep") return "Starting engines"; if (f.st === "land") return "Landing"; if (f.ev > this.t) return { drag: "Outrunning a missile", notch: "Dodging a missile", break: "Dodging a missile", low: "Diving low" }[f.em] || "Defending"; if (f.cold > this.t) return "Turning away"; if (f.eng) return "Fighting"; if (!f.rtb && f.say) return f.say === "sead" ? "Waits until the SAM is quiet" : "Flies around a SAM site"; if (f.rtb === "hot") return "Broke off, SAM fire"; if (f.rtb === "chased") return "Broke off, chased by fighters"; if (f.rtb) return f.rtb === "fuel" ? "Going home, low on fuel" : f.rtb === "hurt" ? "Going home, damaged" : f.rtb === "empty" ? "Going home, out of weapons" : "Going home"; if (f.ref) return "Refueling"; const p = f.wp[f.wi]; if (f.ord) return { go: "Flying to your point", cap: "Holding where you asked", atk: "Attacking your target", eng: "After your target" }[f.ord.k] || "Your orders";
      if (!p) return "Waiting"; if (f.orb) return SUPPORT[f.tk] ? "On station" : f.tk === "CAS" ? "Working the target area" : "On station"; return { HOLD: "On the way to hold", JOIN: "Joining up", IP: "Ingress", TGT: "Attack run", EG: "Leaving the target", SPLIT: "On the way back", CAP: "On the way to station", ORB: "On the way to station", LAND: "Going home", LZ: "On the way to the landing zone" }[p.k] || "En route";
    },

    // ---------- every step
    airStep(dt) {
      const W = this.W, t = this.t, gone = [];
      for (const f of W.fl) {
        if (this.imm && this.imm.has(f.id)) continue;
        if (f.st === "fly") this.flyStep(f, dt);
        else if (f.st === "plan") { if (t >= f.t0 - 900) f.st = "prep"; }
        else if (f.st === "prep") { if (t >= f.t0) this.takeoff(f); }
        else if (f.st === "land") { f.v = Math.max(0, f.v - dt * 3.2); const p = U.move(f.x, f.y, f.h, (f.v * dt) / 3600); f.x = p[0]; f.y = p[1]; if (t >= f.tm) f.st = "done"; }
        if (f.st === "done") gone.push(f);
      }
      for (const f of gone) this.recover(f);
    },
    takeoff(f) {
      const q = this.get(f.sq); if (f.from && !this.baseUp(this.get(f.from))) f.from = 0; const H = this.baseOf(f), cv = !f.from && q.b === "CV"; if (!f.from && !this.canFly(q)) { f.late = (f.late || 0) + 1; f.t0 = this.t + 1500; if (f.late > 2) { f.st = "done"; f.nofly = 1; } return; }
      f.st = "fly"; f.roll = cv ? 6 : 34; f.v = 0; f.alt = 10; const h = cv ? H.h : (H.rh * Math.PI) / 180, back = cv ? 0.02 : Math.min(0.62, (H.len || 2000) / U.NM / 2.3), p = U.move(H.x, H.y, h + Math.PI, back); f.x = p[0]; f.y = p[1]; f.h = h; f.x0 = H.x; f.y0 = H.y; f.nx = this.t + 40; this.W.tl[f.s].so += f.n0; { const L = this.W.side[f.s]; L.sr = (L.sr || 0) + (SUPPORT[f.tk] ? 0 : f.n0); } if (this.live) this.fx.push({ k: "to", f: f.id });
    },
    flyStep(f, dt) {
      const a = AIR[f.ty], t = this.t, h = dt / 3600; f.fuel -= h * (f.eng || f.ev > t || f.cold > t ? 1.6 : 1);
      if (f.roll > 0) { f.roll -= dt; f.v = Math.min(a.helo ? 60 : 165, f.v + dt * (!f.from && this.get(f.sq)?.b === "CV" ? 40 : a.helo ? 6 : 5.4)); const p = U.move(f.x, f.y, f.h, f.v * h); f.x = p[0]; f.y = p[1]; return; }
      if (t >= f.nx) { f.nx = t + 6 + this.r() * 4; this.think(f); if (f.st !== "fly") return; }
      let tx, ty, ta = a.alt, v = a.v, p = f.wp[f.wi];
      const e = f.eng ? this.get(f.eng) : null;
      if (f.ev > t || f.cold > t) { const s = f.th || 0, m = f.ev > t ? f.em : "cold"; tx = U.clamp(f.x + Math.sin(s) * 9, 2, this.T.w - 2); ty = U.clamp(f.y - Math.cos(s) * 9, 2, this.T.h - 2); ta = a.helo ? 120 : a.big ? a.alt * 0.8 : m === "low" ? 700 : m === "notch" ? Math.max(2500, f.alt * 0.55) : m === "break" ? Math.max(1500, f.alt * 0.8) : a.alt * 0.85; v = a.vm * (a.big ? 1 : 0.93); }
      else if (e && e.st === "fly") { const d = U.dist(f, e), lead = U.clamp(d / (a.vm + 60), 0, 0.05), q = U.move(e.x, e.y, e.h, e.v * lead); tx = q[0]; ty = q[1]; if (f.crank > t && d > 7) { const k = U.head(f.x, f.y, tx, ty) + 0.75 * f.cs2; tx = f.x + Math.sin(k) * 9; ty = f.y - Math.cos(k) * 9; } ta = d < 8 ? e.alt : Math.max(e.alt, a.alt); v = a.vm * (d > 30 ? 0.86 : 0.95); }
      else if (f.ref) { const g = this.get(f.ref); if (!g || g.st !== "fly") { f.ref = 0; return; } const q = U.move(g.x, g.y, g.h + Math.PI, 0.12); tx = q[0]; ty = q[1]; ta = g.alt - 200; const d = U.dxy(f.x, f.y, tx, ty); if (d < 0.7) { v = g.v; f.h = g.h; f.x = tx; f.y = ty; f.alt = ta; f.v = v; f.rt = (f.rt || 0) + dt; if (f.rt > 420) { f.fuel = a.h * 0.92; f.ref = 0; f.rt = 0; f.refd = 1; } return; } v = d > 8 ? a.v * 1.08 : Math.min(a.v, g.v + 60 + d * 20); }
      else if (p) {
        if (p.k === "LAND") { const H = this.home(f); p.x = H.x; p.y = H.y; }
        if (p.k === "TGT" && f.tg && (f.tg.k === "co" || f.tg.k === "cv" || f.tg.k === "ship")) { const o = f.tg.k === "cv" ? this.W.cv : this.get(f.tg.id); if (o) { p.x = o.x; p.y = o.y; } }
        tx = p.x; ty = p.y; ta = p.alt || a.alt; const d = U.dxy(f.x, f.y, tx, ty);
        if (p.k === "LAND") { ta = d > 14 ? a.alt * 0.8 : Math.max(0, d * 330 - 60); if (d < 12) v = Math.max(a.helo ? 60 : 150, Math.min(a.v, 150 + d * 24)); if (d < Math.max(0.5, v * h * 1.3)) return this.touch(f); }
        else { if (p.k === "IP" || p.k === "TGT" || p.k === "EG") v = Math.min(a.vm, a.v * 1.08); const hit = p.k === "TGT" ? this.reach(f) : Math.max(0.7, v * h * 1.25), rr = f.v / 3600 / (a.helo ? 0.16 : a.big ? 0.028 : 0.06); if (d < hit || (d < rr * 2.1 && Math.abs(U.wrap(U.head(f.x, f.y, tx, ty) - f.h)) > 1.2)) this.atPoint(f, p); } // the second part: a point inside the turning circle would never be reached
      } else { tx = f.x + Math.sin(f.h + 0.6) * 5; ty = f.y - Math.cos(f.h + 0.6) * 5; }
      // turn, climb and move
      const want = U.head(f.x, f.y, tx, ty), rate = a.helo ? 0.16 : a.big ? 0.028 : f.ev > t || f.cold > t ? 0.19 : f.eng ? 0.115 : 0.06; f.h = U.turn(f.h, want, rate * dt); const dv = a.big ? 3 : 9; f.v += U.clamp(v - f.v, -dv * dt, dv * dt); const cl = a.helo ? 12 : a.big ? 38 : 110; f.alt = Math.max(0, f.alt + U.clamp(ta - f.alt, -cl * 1.1 * dt, cl * dt));
      f.x += Math.sin(f.h) * f.v * h; f.y -= Math.cos(f.h) * f.v * h;
    },
    // how far from the target weapons are released
    reach(f) { const k = f.tg && f.tg.k; if (AIR[f.ty].cm) return 2; if (AIR[f.ty].helo) return 2.6; if (f.tk === "SHIP") return f.s === "B" ? 26 : 38; if (k === "co") return f.s === "B" ? 4.5 : 1.8; if (f.tk === "SEAD") return 24; return f.s === "B" ? 7 : AIR[f.ty].big ? 9 : 3; },
    atPoint(f, p) {
      const t = this.t;
      if (p.k === "HOLD" && p.t && t < p.t - 30 && f.pk && !f.by) { f.orb = 1; const q = U.move(p.x, p.y, f.h + 2.2, 4.5); f.wp.splice(f.wi, 0, { k: "NAV", x: q[0], y: q[1], alt: p.alt, tmp: 1 }); return; }
      f.orb = 0;
      if (p.k === "CAP2" || p.k === "ORB2") { f.wi--; f.orb = 1; return; }
      if (p.k === "TGT") { this.release(f); return; }
      if (p.k === "LZ") { f.tz = f.tz || t + 900; if (t < f.tz) { f.orb = 1; const q = U.move(p.x, p.y, f.h + 2, 1.2); f.wp.splice(f.wi, 0, { k: "NAV", x: q[0], y: q[1], alt: p.alt, tmp: 1 }); return; } this.landed(f); }
      if (p.tmp) { f.wp.splice(f.wi, 1); return; }
      if (p.k === "CAP" || p.k === "ORB") { f.orb = 1; if (!f.until) f.until = t + (f.stay || 5400); }
      if (f.wi < f.wp.length - 1) f.wi++; else if (f.ord && f.ord.k === "go") { const tr = this.track(f.x, f.y, f.h, 14, AIR[f.ty].alt, "CAP"); f.wp = tr; f.wi = 0; f.until = t + 9000; f.ord = { k: "cap", x: f.x, y: f.y }; } else this.goHome(f, "done");
    },
    touch(f) { const H = this.home(f); f.st = "land"; f.tm = this.t + 70; f.alt = 0; f.v = 130; f.x = H.x; f.y = H.y; if (H.rh !== undefined) { const h = (H.rh * Math.PI) / 180; f.h = Math.abs(U.wrap(f.h - h)) < Math.PI / 2 ? h : h + Math.PI; const p = U.move(H.x, H.y, f.h + Math.PI, 0.45); f.x = p[0]; f.y = p[1]; } else { f.v = 0; f.h = H.h; f.tm = this.t + 20; } },
    recover(f) {
      const q = this.get(f.sq), n = alive(f); if (q) { q.out = Math.max(0, q.out - n); if (!f.nofly) for (const a of f.ac) if (a.a) q.rep.push(this.t + (a.d ? A.repairJet : A.turnaround * (0.8 + this.r() * 0.5)) * 3600); }
      for (const a of f.ac) if (a.a) { const p = this.get(a.p); if (p) { p.so++; p.dt = this.t + 4 * 3600; } }
      if (!f.nofly) this.ev("back", { s: f.s, id: f.id, cs: f.cs, tk: f.tk, n, n0: f.n0, k: f.k, g: f.g, by: f.by }); this.drop("fl", f);
    },

    tanker(f) { const k = /F-16|F-15|A-10|F-4E|Su-3|J-1/.test(f.ty) && f.ty !== "F-14B" ? "TANKB" : "TANKD"; let b = null, bd = 120; for (const g of this.W.fl) if (g.s === f.s && g.st === "fly" && g.orb && (g.tk === k || f.s === "R")&& (g.tk === "TANKB" || g.tk === "TANKD")) { const d = U.dist(g, f); if (d < bd) { bd = d; b = g; } } return b && bd / AIR[f.ty].v < f.fuel - 0.08 ? b : null; },
    // who sees whom: radar planes, ground radars, fighters
    detect() {
      const W = this.W, t = this.t, A1 = { B: [], R: [] }; for (const f of W.fl) if (f.st === "fly") A1[f.s].push(f);
      for (const s of "BR") {
        const own = A1[s], foe = A1[U.other(s)], net = W.side[s].net, aw = own.filter((f) => f.tk === "AWACS" && f.alt > 9000), gr = W.sites.filter((o) => o.s === s && (o.k === "ew" || o.k === "sat") && this.siteUp(o)), ft = own.filter((f) => AIR[f.ty].aam || AIR[f.ty].ir);
        for (const e of foe) { let v = false; for (const q of aw) if (U.dist(q, e) < (e.alt < 1500 ? A.awacs * 0.5 : A.awacs)) { v = true; break; } if (!v && e.alt > 2500) for (const q of gr) if (U.dist(q, e) < 70 + 50 * net) { v = true; break; } if (!v) for (const q of ft) if (U.dist(q, e) < A.radar && Math.abs(U.wrap(U.head(q.x, q.y, e.x, e.y) - q.h)) < 1.2) { v = true; break; } if (!v) for (const m of W.sams) if (m.s === s && m.st === "on" && m.u && U.dist(m, e) < m.r * 1.3 && e.alt > 300) { v = true; break; } if (v) e.seen = t; }
      }
      // what we know about RED ground forces
      const eyes = []; for (const c of W.cos) if (c.s === "B" && c.n) eyes.push(c.x, c.y, c.kind === "sup" ? 3 : 8); for (const f of A1.B) if (f.alt > 300) eyes.push(f.x, f.y, f.tk === "UAV" ? 24 : 9);
      const see = (o, k = 1) => { for (let i = 0; i < eyes.length; i += 3) if (U.hyp(eyes[i] - o.x, eyes[i + 1] - o.y) < eyes[i + 2] * k) return true; return false; };
      for (const c of W.cos) if (c.s === "R" && see(c)) c.seen = t; for (const m of W.sams) if (m.s === "R" && !m.seen && (see(m, 1.4) || (m.lk && this.r() < 0.4))) { m.seen = 1; this.ev("found", { k: "sam", n: G.SAMS[m.sys] ? m.sys : "SAM", x: m.x, y: m.y, id: m.id }); }
      for (const o of W.sites) if (o.s === "R" && !o.seen) { if (see(o, 1.5) || this.t - o.t0 > (o.st === "ok" ? 5 : 16) * 3600) { o.seen = 1; this.ev("found", { k: o.k, n: o.n, x: o.x, y: o.y, id: o.id }); } }
    },
    known(o) { return o.s === "B" || !this.W.opt.fog || this.W.cheat.reveal || (o.sq || o.kind ? this.t - (o.seen || -1e9) < (o.kind ? 5400 : 90) : !!o.seen); },

    // a missile, gun or SAM got one of them
    hitJet(f, src) {
      const L = f.ac.filter((x) => x.a); if (!L.length || G.SAFE[f.tk] || (this.imm && this.imm.has(f.id) && src.by !== "dcs")) return; const W = this.W, r = this.r, x = src.i !== undefined && f.ac[src.i] && f.ac[src.i].a ? f.ac[src.i] : r.pick(L), q = this.get(f.sq); if (f.s === "B" && W.cheat.safeB) return; if (!x.d && src.by !== "dcs" && r() < 0.2) { x.d = 1; x.ag = 0; x.hm = 0; x.am = 0; x.ir = 0; return; }
      x.a = 0; if (q) { q.n = Math.max(0, q.n - 1); q.out = Math.max(0, q.out - 1); q.l++; } W.tl[f.s].jl++; W.tl[src.s].ak++; { const L = W.side[f.s]; L.ls = (L.ls || 0) + 1; } const p = this.get(x.p), own = this.F.owner(f.x, f.y) === f.s && this.T.land(f.x, f.y), out = r() < 0.66;
      const fate = !p ? "" : p.me ? "me" : out && own ? "home" : "dead"; let end = fate;
      if (p) { if (p.me) { p.st = "ok"; p.dt = this.t + 3600; } else if (out && own) { p.dt = this.t + 40 * 3600; } else if (out && f.s === "B" && r() < 0.6) { p.st = "down"; p.x = f.x; p.y = f.y; p.t0 = this.t; end = "down"; } else { p.st = "lost"; if (out) end = "pow"; } }
      const sh = src.p && this.get(src.p), g = src.fl && this.get(src.fl); if (sh) sh.k++; if (g) { g.k++; const z = this.get(g.sq); if (z) z.k++; }
      if (this.live) this.fx.push({ k: "jet", x: f.x, y: f.y, alt: f.alt, h: f.h, ty: f.ty, s: f.s, ch: out }); this.ev("jet", { s: f.s, ty: f.ty, cs: f.cs, tk: f.tk, x: f.x, y: f.y, by: src.by, sys: src.sys, sp: sh ? sh.n : "", sty: g ? g.ty : "", src, down: p && p.st === "down" ? p.id : 0, pn: p ? p.n : "", pk: p ? p.k : 0, pid: p ? p.id : 0, fate: end, out });
      if (!alive(f)) { f.st = "done"; f.lost = 1; const u = f.pk && W.fl.filter((z) => z.pk === f.pk && z.lead === f.id); for (const z of u || []) z.lead = 0; } else if (G.TASK[f.tk].ag && alive(f) <= f.n0 / 2 && r() < 0.6 && !f.by) this.goHome(f, "hurt");
    },

    // ---------- weapons on the ground
    release(f) {
      const g = f.tg, t = this.t, L = f.ac.filter((x) => x.a && !x.d && x.ag > 0); if (!g) { f.wi++; return; }
      const o = g.k === "cv" ? this.W.cv : g.k === "pt" ? g : this.get(g.id), dead = !o || (g.k === "site" && o.st === "dead") || (g.k === "sam" && o.st === "dead") || (g.k === "co" && !o.n);
      if (f.tk === "SEAD") { f.orb = 1; if (!f.until) f.until = t + 1500; const m = f.wp[f.wi], b = U.head(m.x, m.y, f.x, f.y), q = U.move(m.x, m.y, b + 0.55, 30); f.wp.splice(f.wi, 0, { k: "NAV", x: q[0], y: q[1], alt: m.alt, tmp: 1 }); return; }
      if (dead) { const n = this.nextTarget(f); if (n) { f.tg = n; const q = n.k === "cv" ? this.W.cv : this.get(n.id); f.wp[f.wi].x = q.x; f.wp[f.wi].y = q.y; return; } f.orb = 0; if (f.wi < f.wp.length - 1) f.wi++; else this.goHome(f, "done"); return; }
      if (AIR[f.ty].cm) { let w = 0; for (const x of L) { for (let i = 0; i < 3; i++) this.launch({ k: "cm", s: f.s, x: f.x, y: f.y, alt: f.alt, h: f.h, v: G.VEL.cm, tm: g.id, air: 1, by: f.id, p: x.p, w: w++ * 9 }); x.ag = 0; } this.ev("raid", { s: f.s, ty: f.ty, n: L.length, tn: g.n, x: f.x, y: f.y, id: g.id, cm: 1 }); f.orb = 0; if (f.wi < f.wp.length - 1) f.wi++; else this.goHome(f, "done"); return; }
      if (AIR[f.ty].bomb) this.ev("raid", { s: f.s, ty: f.ty, n: L.length, tn: g.n, x: o.x, y: o.y, id: g.id });
      const loop = f.tk === "CAS" || (f.tk === "BAI" && AIR[f.ty].helo), k = AIR[f.ty].ag, fall = f.tk === "SHIP" ? 0 : AIR[f.ty].helo ? 14 : f.s === "B" ? 26 : 17; let w = 0;
      for (const x of loop ? L.slice(0, 1) : L) for (let i = 0; i < (loop ? 1 : AIR[f.ty].bomb ? 7 : 2); i++) {
        if (f.tk === "SHIP") this.launch({ k: "cm", s: f.s, x: f.x, y: f.y, alt: 200, h: f.h, v: G.VEL.cm, tm: g.id, by: f.id, p: x.p, w: w * 6 }); else this.launch({ k: "bomb", s: f.s, x: f.x, y: f.y, f: fall, tk: f.tk, g, pw: k, by: f.id, p: x.p, w: w * 2.5, gx: o.x, gy: o.y }); w++; }
      for (const x of loop ? L.slice(0, 1) : L) x.ag = loop ? x.ag - 1 : 0; if (this.live && w) this.fx.push({ k: "drop", f: f.id });
      if (loop) { f.orb = 1; if (!f.until) f.until = t + 2700; const q = U.move(o.x, o.y, U.head(o.x, o.y, f.x, f.y) + (this.r() < 0.5 ? 0.7 : -0.7), AIR[f.ty].helo ? 4 : 9); if (!f.ac.some((x) => x.a && !x.d && x.ag > 0)) { f.orb = 0; f.wi++; if (f.wi >= f.wp.length) this.goHome(f, "empty"); return; } f.wp.splice(f.wi, 0, { k: "NAV", x: q[0], y: q[1], alt: f.wp[f.wi].alt, tmp: 1 }); }
      else { f.orb = 0; if (f.wi < f.wp.length - 1) f.wi++; else this.goHome(f, "done"); }
    },
    // something else worth hitting close to the first target
    nextTarget(f) { const g = f.tg; if (g.k === "co") { const p = f.wp[f.wi]; let b = null, bd = 12; for (const c of this.W.cos) if (c.s !== f.s && c.n && c.st !== "refit" && (f.s === "R" || this.known(c))) { const d = U.dxy(c.x, c.y, p.x, p.y); if (d < bd) { bd = d; b = c; } } return b && { k: "co", id: b.id, n: b.nm }; } return null; },
    bombHit(m) {
      const W = this.W, r = this.r, g = m.g, f = this.get(m.by), s = m.s, lift = s === "B" ? W.side.B.lift : 0, sk = this.skill(s) * (1 + lift * 0.45), mine = f && f.by ? C.player.lead : s === "B" ? U.clamp(C.player.last[0] + (this.strength("R") - C.score.red) * C.player.last[1], C.player.last[0], 1) : 1, p = A.strikeHit * mine * (0.6 + 0.4 * sk) * (0.8 + 0.2 * W.wx.vis) * this.even(s) * (s === "R" ? W.edge.s : 1 + lift * C.player.bombs), src = { s, by: "fl", fl: m.by, p: m.p, tk: m.tk }, note = (n = 1) => { const q = this.get(m.p); if (q) q.g += n; if (f) { f.g += n; const z = this.get(f.sq); if (z) z.g += n; } };
      const o = g.k === "pt" ? g : this.get(g.id); if (!o) return; if (g.k === "co") { if (this.live) this.fx.push({ k: "boom", x: o.x + r.gauss() * 0.1, y: o.y + r.gauss() * 0.1 }); o.pin = this.t + A.pin; o.mor = Math.max(0, o.mor - 1.6); let n = A.casKill * (A.cas[s][m.tk] || 1) * mine * m.pw * (s === "R" ? W.edge.c ?? 1 : 1) * (0.55 + 0.45 * sk) * (0.55 + r() * 0.95) * (o.dig > 0.8 ? 0.72 : 1) * W.wx.vis; if (o.sp) n *= 1.15; n = Math.floor(n + r()); for (let i = 0; i < n && o.n; i++) { this.killVeh(o, src); note(); } return; }
      if (r() > (m.tk === "RWY" ? Math.min(0.8, p * 1.7) : p)) { if (this.live) this.fx.push({ k: "boom", x: m.gx + r.gauss() * 0.12, y: m.gy + r.gauss() * 0.12 }); return; }
      if (g.k === "site") { if (this.live) this.fx.push({ k: "boom", x: o.x, y: o.y }); this.hitSite(o, 0.62 + 0.42 * m.pw * (0.7 + r() * 0.6), src); note(); }
      else if (g.k === "base") { if (m.tk === "RWY") for (let i = 0; i < Math.max(1, Math.round(m.pw / 1.5)); i++) this.crater(o, src); else this.hitBase(o, 0.3 + 0.3 * m.pw * (0.7 + r() * 0.6), src, 1 + Math.floor(r() * 5)); note(); }
      else if (g.k === "sam") { const u = Math.min(o.u, 1 + (r() < 0.35 * m.pw ? 1 : 0)); if (!u) return; o.u -= u; o.off = Math.max(o.off, this.t + 1800); note(u); if (this.live) this.fx.push({ k: "bld", o: o.id, i: 0, x: o.x, y: o.y, kill: true }); if (!o.u) this.samDead(o, src); }
      else if (g.k === "ship") { this.shipLoss(o, src); note(); }
    },
    shipLoss(o, src) { if (!o || !o.u) return; o.u--; if (!o.u) { this.ev("ship", { s: o.s, n: o.n, x: o.x, y: o.y, src }); this.drop("ships", o); } },
    // missiles of ships: ours at their boats, theirs at our coast. The carrier is never a target
    shipHit(m) {
      const r = this.r, o = this.get(m.tm); if (!o) return; const src = { s: m.s, by: "cm", fl: m.by, p: m.p };
      if (o.cx !== undefined) { const f = this.get(m.by); if (r() < 0.42 * this.skill(m.s) * (f && f.by ? 2 : 1)) { const p = this.get(m.p); if (p) p.g++; if (f) f.g++; this.shipLoss(o, src); } return; }
      if (this.live) this.fx.push({ k: "boom", x: o.x, y: o.y }); if (r() > 0.4) return; if (o.k) this.hitSite(o, 0.6 + r() * 0.5, src); else if (o.rh !== undefined) this.hitBase(o, 0.5, src, 1 + Math.floor(r() * 5)); this.ev("cmhit", { s: m.s, air: m.air, tn: o.k ? G.SITE[o.k].n.toLowerCase() + " at " + o.n : o.n + " airfield", x: o.x, y: o.y, id: o.id });
    },
    landed(f) { // helicopters at a landing zone, transports at a base
      if (f.tk === "CSAR" && f.tg) { const p = this.get(f.tg.id); if (p && p.st === "down") { p.st = "ok"; p.dt = this.t + 30 * 3600; this.ev("rescued", { s: f.s, n: p.n, x: f.x, y: f.y, cs: f.cs }); } } if (f.tk === "LIFT") { const L = this.W.side[f.s]; L.sup = Math.min(1, L.sup + 0.05); L.ammo = Math.min(1, L.ammo + 0.03); L.veh += 2; }
    },

    // ---------- orders from the player
    command(f, o) {
      if (!f) return "That flight is gone."; if (f.st === "plan" || f.st === "prep") { if (o.k !== "rtb") return f.cs + " has not taken off yet."; f.st = "done"; f.nofly = 1; return ""; } if (f.st !== "fly") return f.cs + " is already landing."; const a = AIR[f.ty], alt = a.alt; f.by = 1; f.ref = 0; f.orb = 0; f.pk = 0;
      if (o.k === "rtb") { f.rtb = ""; this.goHome(f, "you"); return ""; } if (f.fuel < U.dist(f, this.home(f)) / a.v + 0.1) return f.cs + " has no fuel left for that.";
      f.rtb = ""; f.until = 0; if (o.k !== "eng") { f.eng = 0; f.hunt = 0; } f.ord = { k: o.k, x: o.x, y: o.y, id: o.id };
      if (o.k === "go") { f.wp = [{ k: "NAV", x: o.x, y: o.y, alt }]; f.wi = 0; }
      else if (o.k === "cap") { const h = Math.atan2(this.F.lx, -this.F.ly); f.wp = this.track(o.x, o.y, h, 18, alt, "CAP"); f.wi = 0; f.stay = 9000; }
      else if (o.k === "ref") { const g = this.tanker(f); if (!g) { f.ord = null; return "No tanker with the right hose is on station."; } f.ref = g.id; f.rt = 0; f.ord = null; if (!f.wp[f.wi]) { f.wp = this.track(f.x, f.y, f.h, 18, alt, "CAP"); f.wi = 0; } }
      else if (o.k === "eng") { const e = this.get(o.id); if (!e || e.st !== "fly") return "That contact is gone."; if (G.SAFE[e.tk]) return "Tankers, radar planes and drones are off limits for both sides."; if (!f.ac.some((x) => x.a && (x.am || x.ir))) return f.cs + " has no missiles left."; f.eng = e.id; f.hunt = 1; f.wp = this.track(e.x, e.y, 0, 18, alt, "CAP"); f.wi = 0; }
      else if (o.k === "atk") { if (!f.ac.some((x) => x.a && !x.d && x.ag > 0)) return f.cs + " has no bombs or ground missiles on board."; const q = o.t.k === "cv" ? this.W.cv : o.t.k === "pt" ? o.t : this.get(o.t.id); if (!q) return "That target is gone."; f.tg = o.t; f.tk = o.t.k === "co" ? "CAS" : o.t.k === "sam" ? "DEAD" : o.t.k === "base" ? (o.rwy === false ? "OCA" : "RWY") : o.t.k === "ship" ? "SHIP" : "STR"; const h = U.head(q.x, q.y, f.x, f.y), e = U.move(q.x, q.y, h + 0.5, 18); f.wp = [{ k: "TGT", x: q.x, y: q.y, alt }, { k: "EG", x: e[0], y: e[1], alt }]; f.wi = 0; }
      return "";
    },
  });
})(globalThis.DCG);
