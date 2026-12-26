// How pilots think. Every flight asks itself the same questions every few seconds:
// Is a missile coming? Is there a SAM ring on my way? Can I win this fight? Is the target worth the danger? Do I still have fuel and weapons?
// They want to do their job, but they want to come home first. All numbers that make them brave or careful are in G.PILOT.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG, AIR = G.AIR, A = C.air, PI = Math.PI;
  const P = (G.PILOT = {
    chase: { CAP: 38, SWEEP: 46, INT: 90, ESC: 26 }, // how far they go after enemies, miles
    odds: { CAP: 1, SWEEP: 1.15, INT: 0.8, ESC: 0.8 }, // own strength divided by theirs that they want before they accept a fight
    merge: 1.2, // odds they want before they go closer than 9 miles. Below that they shoot from far away and leave
    shot: 0.82, wait: 0.2, // share of the missile range where rookies shoot, and how much closer good crews let the enemy come
    crank: 26, cold: 80, // seconds: flying across after a shot, flying away from a bad fight
    see: { sam: 0.95, aam: 0.9, ir: 0.55, harm: 0 }, // chance to notice a missile
    dodge: { drag: 0.32, notch: 0.3, break: 0.42, low: 0.28 }, // what is left of its hit chance when the crew defends like that
    blind: 1.35, // a missile nobody saw hits more often
    press: 0.22, // chance that a strike goes on through a SAM ring without SEAD
    wait4: 540, // seconds a strike waits outside a ring for SEAD to do its work
    joker: 0.3, // hours of fuel beyond the way home where they stop looking for new fights
    lossOk: 0.018, care: 13, // losses per sortie a headquarters accepts, and how fast it gets careful above that
  });
  const FIGHT = P.chase, near = (a, b, d) => Math.abs(a.x - b.x) < d && Math.abs(a.y - b.y) < d && U.dist(a, b) < d;

  Object.assign(G.War.prototype, {
    // ---------- how careful is a side? Many losses in the last half day make everybody think twice
    care(s) { const L = this.W.side[s]; return U.clamp(1 + (((L.ls || 0) + 1) / ((L.sr || 0) + 34) - P.lossOk) * P.care, 0.75, 1.8); },
    bold(f) { const p = this.get((f.ac.find((x) => x.a) || f.ac[0]).p); return U.clamp((0.72 + 0.3 * (p ? p.xp || 1 : 1)) * (f.s === "B" ? 1 + this.W.side.B.lift * 0.5 : 1) / this.care(f.s), 0.55, 1.5); },
    // what a flight is worth in an air fight right now
    might(f) { const a = AIR[f.ty]; if (!a.aam && !a.ir) return 0; let n = 0, am = 0, ir = 0; for (const x of f.ac) if (x.a && !x.d) { n++; am += x.am; ir += x.ir; } if (!n) return 0; const load = G.TASK[f.tk].ag && f.ac.some((x) => x.a && x.ag > 0) ? 0.45 : 1; return n * a.f * a.f * (am ? 1 : ir ? 0.36 : 0.04) * load; },
    // SAM sites of side s that cover this place now
    umbrella(s, x, y) { for (const m of this.W.sams) if (m.s === s && m.tier !== "S" && m.st === "on" && m.u && m.off < this.t && U.hyp(m.x - x, m.y - y) < m.r * 0.9) return true; return false; },
    odds(f, e) {
      let own = this.might(f), foe = this.might(e) + 0.02; const t = this.t; for (const q of this.W.fl) { if (q.st !== "fly" || q === f || q === e || q.rtb) continue; if (q.s === f.s) { if (near(q, f, 22)) own += this.might(q) * 0.8; } else if (t - q.seen < 60 && near(q, e, 20)) foe += this.might(q) * 0.8; }
      if (this.umbrella(f.s, e.x, e.y)) own *= 1.3; if (this.umbrella(e.s, e.x, e.y)) own *= 0.65; return own / foe;
    },
    // where to run: under the own SAM umbrella, or toward the base
    haven(f) { let b = null, bd = 70; for (const m of this.W.sams) if (m.s === f.s && m.tier !== "S" && m.st === "on" && m.u) { const d = U.dist(m, f); if (d < bd) { bd = d; b = m; } } return b || this.home(f); },
    // turn away from somebody and come back later
    runCold(f, e, s) { const h = this.haven(f), a = U.head(e.x, e.y, f.x, f.y), b = U.head(f.x, f.y, h.x, h.y), k = U.wrap(b - a); f.cold = this.t + s; f.th = a + U.clamp(k, -0.9, 0.9); f.eng = 0; f.hunt = 0; f.nf = this.t + s + 40; },

    // ---------- a missile is on its way to this flight
    react(f, m) {
      const a = AIR[f.ty], r = this.r, t = this.t, d = U.hyp(m.x - f.x, m.y - f.y), sk = this.skill(f.s); if (r() > P.see[m.k] * (0.7 + 0.3 * sk)) return; // nobody saw it
      const from = U.head(f.x, f.y, m.x, m.y), tti = (d / m.v) * 3600, far = d > m.max * 0.58; let mode = m.k === "ir" ? "break" : a.helo ? "low" : far || a.big ? "drag" : "notch";
      if (mode === "notch" && m.k === "sam" && m.tier === "L" && f.alt < 9000) mode = "low";
      const home = U.head(f.x, f.y, this.haven(f).x, this.haven(f).y), s = Math.abs(U.wrap(from + 1.5 - home)) < Math.abs(U.wrap(from - 1.5 - home)) ? 1 : -1; f.em = mode; f.th = mode === "drag" ? from + PI : from + s * (mode === "break" ? 1.9 : 1.5); f.ev = Math.max(f.ev, t + U.clamp(tti * (mode === "drag" ? 1.5 : 1.12) + 5, 8, 80));
    },
    // what is left of the hit chance when it arrives
    dodge(f, m) { const a = AIR[f.ty], sk = this.skill(f.s), def = f.ev > this.t - 5; let k = def ? (P.dodge[f.em] || 0.5) / Math.sqrt(sk) : P.blind; if (a.big) k = def ? 0.8 : 1.5; if (m.k === "aam" && !m.arh) { const g = this.get(m.by); if (!g || g.st !== "fly" || g.ev > this.t || Math.abs(U.wrap(U.head(g.x, g.y, f.x, f.y) - g.h)) > 1.2) k *= 0.2; } return k; }, // an old missile needs the radar of the jet that fired it until the end

    // how much of a ring pilots stay out of. The outer part of a long range ring is only dangerous for big slow aircraft
    fear(m, f) { return AIR[f.ty].big ? 1 : m.tier === "L" ? 0.78 : 0.97; },
    // ---------- SAM rings on the way: fly around, wait for SEAD, or give up. True when the flight has a new plan
    rings(f) {
      const t = this.t, p = f.wp[f.wi]; if (!p || f.ref || f.eng || f.rtb === "hurt") return false; const own = f.tg && f.tg.k === "sam" ? f.tg.id : 0, sead = f.tk === "SEAD" || f.tk === "DEAD"; let hit = null, hc = 2.5; const D = U.dxy(f.x, f.y, p.x, p.y), k = Math.min(1, 46 / (D || 1)), X = f.x + (p.x - f.x) * k, Y = f.y + (p.y - f.y) * k;
      for (const m of this.W.sams) { if (m.s === f.s || m.st !== "on" || !m.u || m.off > t || (f.s === "B" && !m.seen) || (sead && m.id === own && f.tk === "SEAD") || (f.av === m.id && t < f.avT)) continue; const c = C.sam[m.tier], z = Math.min(f.alt, p.alt || f.alt); if (z < c.min || (c.top && z > c.top)) continue; const ch = U.chord(f.x, f.y, X, Y, m.x, m.y, m.r * this.fear(m, f)); if (ch > hc) { hc = ch; hit = m; } }
      if (!hit) return false; const T = !f.rel && G.TASK[f.tk].ag && f.wp.slice(f.wi).find((q) => q.k === "TGT"), R = hit.r * this.fear(hit, f), d0 = U.dist(f, hit);
      if (T && U.dist(T, hit) < R && !f.rtb) { // the target itself lies under the ring
        if (f.by && f.ord) { f.av = hit.id; f.avT = t + 900; return false; }
        const L = this.W.fl.filter((q) => q !== f && q.pk && q.pk === f.pk && q.tk === "SEAD" && q.st !== "done" && q.st !== "land" && !q.rtb && G.alive(q)), on = L.some((q) => q.st === "fly" && U.dist(q, hit) < 46 && q.ac.some((x) => x.a && x.hm > 0));
        if (on || (f.tk === "DEAD" && f.ac.some((x) => x.a && x.hm > 0) && d0 > R)) { if (d0 < R + 4 && f.tk === "DEAD" && !on) { /* shoots its own missiles from the edge first */ } else { if (d0 > R + 6) return false; f.av = hit.id; f.avT = t + 420; return false; } }
        if (d0 < R - 3) { f.av = hit.id; f.avT = t + 300; return false; } if (d0 > R + 9) return false;
        if ((L.length || f.tk === "DEAD") && (f.wt = f.wt || t) + P.wait4 > t) { const h = U.head(hit.x, hit.y, f.x, f.y), q = U.move(hit.x, hit.y, h + 0.35, R + 9), q2 = U.move(hit.x, hit.y, h - 0.2, R + 13); f.wp.splice(f.wi, 0, { k: "NAV", x: q[0], y: q[1], alt: p.alt, tmp: 1 }, { k: "NAV", x: q2[0], y: q2[1], alt: p.alt, tmp: 1 }); f.av = hit.id; f.avT = t + 150; f.say = "sead"; return true; }
        if (this.r() < P.press * this.bold(f)) { f.av = hit.id; f.avT = t + 700; return false; } this.goHome(f, "hot"); f.hotBy = hit.sys; return true;
      }
      if (d0 < R) { const h = U.head(hit.x, hit.y, f.x, f.y), q = U.move(hit.x, hit.y, h, R * 1.1); f.wp.splice(f.wi, 0, { k: "NAV", x: q[0], y: q[1], alt: p.alt || AIR[f.ty].alt, tmp: 1 }); } // already inside: the short way out
      else { const h = U.head(f.x, f.y, p.x, p.y), rel = U.wrap(U.head(f.x, f.y, hit.x, hit.y) - h), S = [rel > 0 ? -1 : 1, rel > 0 ? 1 : -1].map((s) => { const q = U.move(hit.x, hit.y, h + (s * PI) / 2, R * 1.09); let bad = q[0] < 3 || q[1] < 3 || q[0] > this.T.w - 3 || q[1] > this.T.h - 3 ? 200 : 0; for (const m of this.W.sams) if (m !== hit && m.s !== f.s && m.st === "on" && m.u && (m.seen || f.s === "R") && m.tier !== "S" && U.hyp(m.x - q[0], m.y - q[1]) < m.r) bad += 40; return [bad + U.dxy(f.x, f.y, q[0], q[1]) + U.dxy(q[0], q[1], p.x, p.y), q]; }).sort((a, b) => a[0] - b[0])[0]; if (S[0] > 330 && !f.rtb && !f.by) { this.goHome(f, "hot"); f.hotBy = hit.sys; return true; } f.wp.splice(f.wi, 0, { k: "NAV", x: S[1][0], y: S[1][1], alt: p.alt || AIR[f.ty].alt, tmp: 1 }); }
      f.av = hit.id; f.avT = t + 420; f.say = "ring"; return true;
    },

    // helicopters: a way to a place that keeps away from enemy companies. One bend is enough
    quietWay(s, ax, ay, bx, by) {
      const E = this.W.cos.filter((c) => c.s !== s && c.n && c.kind !== "sup"), h = U.head(ax, ay, bx, by), d = U.dxy(ax, ay, bx, by), bad = (x0, y0, x1, y1) => { let n = 0; for (const c of E) n += U.chord(x0, y0, x1, y1, c.x, c.y, c.kind === "aa" ? 3.4 : 1.8) * (c.kind === "aa" ? 3 : 1); return n; }; let b = null; for (const o of [0, 5, -5, 10, -10, 16, -16]) for (const k of [0.45, 0.72]) { const m = U.move(ax, ay, h, d * k), p = U.move(m[0], m[1], h + PI / 2, o); if (p[0] < 2 || p[1] < 2 || p[0] > this.T.w - 2 || p[1] > this.T.h - 2) continue; const c = bad(ax, ay, p[0], p[1]) + bad(p[0], p[1], bx, by) + Math.abs(o) * 0.05; if (!b || c < b[0]) b = [c, p, o]; } return b && b[2] ? b[1] : null;
    },
    // ---------- the questions, every few seconds per flight
    think(f) {
      const W = this.W, a = AIR[f.ty], t = this.t, n = G.alive(f); if (!n) { f.st = "done"; return; } const H = this.home(f), need = U.dist(f, H) / a.v + (a.helo ? 0.12 : 0.2), endless = W.opt.endless && !f.by; if (f.say && t > (f.avT || 0)) f.say = "";
      // fuel, time, damage
      if (endless) { f.fuel = Math.max(f.fuel, need + 0.6); if (!f.rtb && !G.SUPPORT[f.tk] && t - f.t0 > (W.opt.aimin || 60) * 60) this.goHome(f, "done"); }
      else if (!f.rtb && f.fuel < need) { const tk = !f.refd && !a.helo && !a.big && !f.eng ? this.tanker(f) : null; if (tk) { f.ref = tk.id; f.rt = 0; } else if (!f.ref) this.goHome(f, "fuel"); }
      else if (!f.rtb && !f.refd && !f.ref && !f.eng && !a.big && !a.helo && f.orb && f.tk === "CAP" && f.fuel < need + 0.35) { const tk = this.tanker(f); if (tk) { f.ref = tk.id; f.rt = 0; } }
      if (f.until && t > f.until && !f.rtb && !f.eng) this.goHome(f, "done"); if (!f.rtb && f.ac.every((x) => !x.a || x.d)) this.goHome(f, "hurt");
      if (G.SUPPORT[f.tk]) { if (!a.helo && !f.orb && f.tk !== "CSAR") this.rings(f); return; }
      if (f.tk === "ESC" && f.lead && !f.rtb && !f.eng) { const L = this.get(f.lead); if (!L || L.st === "land" || L.st === "done" || L.rtb) { if (!L || L.st !== "fly" || U.dist(L, f) < 45) this.goHome(f, "done"); } }
      if (f.ev > t || f.cold > t) return; // busy with staying alive
      if (!a.helo && this.rings(f)) return; this.seadShot(f);
      const go = FIGHT[f.tk]; if (go) this.fighter(f, go); else this.watch(f);
    },
    // anti radar missiles from as far away as they reach, then turn away before the next one
    seadShot(f) {
      const t = this.t; if ((f.tk !== "SEAD" && f.tk !== "DEAD") || f.rtb || t < f.hc) return; let m = null, bd = 41; for (const q of this.W.sams) if (q.s !== f.s && q.st === "on" && q.u && q.off < t && q.tier !== "S" && (q.seen || f.s === "R")) { const d = U.dist(q, f) - (f.tg && f.tg.id === q.id ? 8 : 0); if (d < bd) { bd = d; m = q; } } const s = m && f.ac.find((x) => x.a && !x.d && x.hm > 0);
      if (!s) { if (f.tk === "SEAD" && !f.ac.some((x) => x.a && !x.d && x.hm > 0)) this.goHome(f, "empty"); return; } s.hm--; f.hc = t + 50; this.launch({ k: "harm", s: f.s, x: f.x, y: f.y, alt: f.alt, h: f.h, v: G.VEL.harm, max: 60, tm: m.id, pk: C.sam.harm * this.skill(f.s) * (f.s === "B" ? 1 + this.W.side.B.lift * 0.4 : 1), by: f.id, p: s.p, w: 0 }); if (U.dist(m, f) < m.r) this.runCold(f, m, 46);
    },
    // jets with bombs, helicopters and bombers look out for fighters
    watch(f) {
      const t = this.t, a = AIR[f.ty], lim = a.big ? 42 : a.helo ? 16 : 30; let e = null, bd = lim; if (f.rtb && f.rtb !== "done" && !a.aam) { /* already running */ } for (const q of this.W.fl) if (q.s !== f.s && q.st === "fly" && !q.rtb && t - q.seen < 60 && P.chase[q.tk] && near(q, f, lim)) { const d = U.dist(q, f), hot = q.eng === f.id || (d < 14 && Math.abs(U.wrap(U.head(q.x, q.y, f.x, f.y) - q.h)) < 0.4); if (hot && d < bd && this.might(q) > 0.1) { bd = d; e = q; } }
      if (!e) return; const help = this.W.fl.some((q) => q !== f && q.s === f.s && q.st === "fly" && P.chase[q.tk] && !q.rtb && (q.eng === e.id || near(q, e, 14)) && this.might(q) > 0.3); if (!a.big && !a.helo && bd > 4) this.shoot(f, e, true); // a shot on the way, without leaving the route
      if (help || f.by) return; const o = this.odds(f, e), done = !f.ac.some((x) => x.a && x.ag > 0);
      if (!a.big && !a.helo && o > 1.25 && bd < 24 && !f.rtb && (f.sd = f.sd || t) + 140 > t && f.ac.some((x) => x.a && x.am > 0)) { f.eng = e.id; f.nx = t + 5; this.shoot(f, e); return; } if (f.eng) f.eng = 0;
      if (bd > (a.big ? 34 : a.helo ? 12 : 20)) return; f.fled = (f.fled || 0) + 1; if (!f.rtb && !done && (f.fled > 2 || (bd < 13 && this.r() < 0.45 / this.bold(f)))) { for (const x of f.ac) if (!a.big && !a.helo) x.ag = 0; this.goHome(f, "chased"); } this.runCold(f, e, a.helo ? 60 : 75);
    },
    // fighters: pick a fight that can be won, shoot first, stay out of trouble
    fighter(f, go) {
      const W = this.W, t = this.t, a = AIR[f.ty], up = f.ac.filter((x) => x.a && !x.d), am = up.some((x) => x.am > 0), ir = up.some((x) => x.ir > 0); let e = f.eng ? this.get(f.eng) : null; if (!f.rtb && !am && (a.aam || !ir)) return this.goHome(f, "empty"); if (!am && !ir) return;
      if (e && (e.st !== "fly" || !G.alive(e) || (!f.hunt && U.dist(f, e) > (f.tk === "INT" ? 120 : 60)))) { e = null; f.eng = 0; f.hunt = 0; if (f.ord && f.ord.k === "eng") f.ord = null; }
      if (f.rtb && f.rtb !== "done") { f.eng = 0; return this.watch(f); } if (!f.by && !W.opt.endless && !f.hunt && f.fuel < U.dist(f, this.home(f)) / a.v + 0.2 + P.joker * 0.4) { f.eng = 0; return; }
      if (!e || !f.hunt) { const c = f.nf > t ? null : this.findFoe(f, go); if (c) { if (f.eng !== c.id) c.fg++; e = c; f.eng = c.id; } else if (!f.hunt) { e = null; f.eng = 0; } } if (!e) { if (f.tk === "INT" && !f.by && !f.rtb && t - Math.max(f.t0, f.lf || 0) > 420) this.goHome(f, "done"); return; } f.lf = t;
      const d = U.dist(f, e), o = this.odds(f, e), want = (P.odds[f.tk] * this.care(f.s)) / this.bold(f), ours = this.F.owner(e.x, e.y) === f.s && G.TASK[e.tk].ag;
      if (!f.by && !f.hunt && d < 48 && o < want * (ours ? 0.7 : 1)) { this.runCold(f, e, P.cold * (0.8 + this.r() * 0.5)); const L = W.side[f.s]; L.call = { x: e.x, y: e.y, t, id: e.id }; return; } // too strong: pull them toward our side and ask for help
      if (e.rtb && !f.hunt && d > 13) { f.eng = 0; return; } if (!f.by && !f.hunt && !G.SAFE[e.tk] && this.umbrella(e.s, f.x, f.y) && this.sideDir(f.s) * this.F.uv(f.x, f.y)[1] > this.sideDir(f.s) * this.F.mean() + 6) { this.runCold(f, e, 50); return; } // no chases into their SAM rings
      this.shoot(f, e); if (d < 9 && d > 5 && this.might(e) > 0.2 && o < P.merge && !f.hunt && f.vol) { this.runCold(f, e, 60); return; } // no dogfight without an advantage
      if (f.vol && f.vol !== f.vs && !f.hunt) { f.vs = f.vol; if (f.vol >= 3 && !f.rtb && !up.some((x) => x.am > 1)) this.goHome(f, "empty"); else if (this.r() < 0.55) { f.eng = 0; f.nf = t + 420 + this.r() * 500; } }
    },
    findFoe(f, go) {
      const W = this.W, t = this.t, L = f.lead ? this.get(f.lead) : null; let b = null, bs = 1e9; const lim = f.rtb ? 6 : go || 5;
      for (const e of W.fl) {
        if (e.s === f.s || e.st !== "fly" || G.SAFE[e.tk] || t - e.seen > 60 || e.alt < 120) continue; const d = U.dist(f, e); if (d > lim + (f.tk === "INT" && f.tg && f.tg.id === e.id ? 200 : 0)) continue; if (L && L.st === "fly" && U.dist(L, e) > 28) continue;
        if (G.SUPPORT[e.tk] && (d > 20 || this.r() < 0.9)) continue; const help = W.fl.reduce((s, q) => s + (q !== f && q.s === f.s && q.eng === e.id ? 1 : 0), 0); if (help >= (G.alive(e) > 2 ? 2 : 1)) continue; if (!f.rtb && d > 24 && f.tk === "CAP" && this.sideDir(f.s) * this.F.uv(e.x, e.y)[1] > this.sideDir(f.s) * this.F.mean() + 9) continue; if (e.rtb && d > 13) continue;
        const raid = G.TASK[e.tk].ag ? -12 : 0, sam = this.umbrella(e.s, e.x, e.y); if (sam && d > 16 && f.tk !== "INT") continue; const sc = d + raid + (sam ? 26 : 0) + help * 9; if (sc < bs) { bs = sc; b = e; }
      } return b;
    },
    // pass: a jet with bombs shoots without turning after them
    shoot(f, e, pass) {
      const a = AIR[f.ty], b = AIR[e.ty], d = U.dist(f, e), t = this.t, r = this.r; if (t < f.cd || G.SAFE[e.tk]) return; const S = this.skill(f.s) * (f.s === "R" ? this.W.edge.a : 1) * Math.pow(this.W.side[f.s].mob || 1, 0.35) * (f.s === "B" ? 1 + this.W.side.B.lift * 0.3 : 1), q = Math.pow(S, 0.8) * ((0.5 + 0.5 * a.f) / (0.72 + 0.28 * b.f)) * (b.helo ? 0.6 : 1);
      const off = Math.abs(U.wrap(U.head(f.x, f.y, e.x, e.y) - f.h)), up = f.ac.filter((x) => x.a && !x.d), foe = G.alive(e), R = a.rm || 18, hot = Math.abs(U.wrap(U.head(e.x, e.y, f.x, f.y) - e.h)) < 1.2, reach = R * U.clamp(P.shot - P.wait * S, 0.48, 0.8) * (hot ? 1 : 0.55);
      if (d > 7 && e.ev > t) return; if (d > 4.5 && d < reach && off < 0.85 && (e.sh || 0) < foe) { // nobody wastes a missile on a jet that already runs away
        let n = 0; for (const x of up) { if (x.am < 1 || n >= Math.min(foe, 2)) continue; x.am--; n++; const p = this.get(x.p); this.launch({ k: "aam", s: f.s, x: f.x, y: f.y, alt: f.alt, h: f.h, v: G.VEL.aam, max: R * 1.02, arh: a.arh ? 1 : 0, tf: e.id, pk: U.clamp(A.bvr * q * U.clamp(1.35 - d / R, 0.3, 1.1) * (p ? p.xp || 1 : 1), 0.02, 0.85), by: f.id, p: x.p, w: n * 3 }); } if (n) { f.vol++; f.cd = t + 42 + r() * 26; if (!pass) { f.crank = t + P.crank; f.cs2 = r() < 0.5 ? -1 : 1; } } }
      else if (d <= 5 && !pass) { let n = 0; for (const x of up) { if (r() > 0.5) continue; const p = this.get(x.p), xp = p ? p.xp || 1 : 1; if (x.ir > 0) { x.ir--; n++; this.launch({ k: "ir", s: f.s, x: f.x, y: f.y, alt: f.alt, h: f.h, v: G.VEL.ir, max: 7, tf: e.id, pk: U.clamp(A.wvr * q * xp, 0.02, 0.85), by: f.id, p: x.p, w: r() * 5 }); } else if (d < 1.5 && r() < 0.05 * q) this.hitJet(e, { s: f.s, by: "gun", fl: f.id, p: x.p }); if (n >= foe) break; } f.cd = t + 20 + r() * 16; f.vol++; f.dog = (f.dog || 0) + 1; if (f.dog >= 3 && !f.hunt) { f.dog = 0; this.runCold(f, e, 70); f.nf = t + 600; } }
    },
  });
})(globalThis.DCG);
