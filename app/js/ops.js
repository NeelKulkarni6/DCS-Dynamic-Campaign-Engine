// What makes the war a campaign for the player: operations with a goal and a reward, urgent calls that grow out of the live war,
// RED aces to hunt, and the casualty count of both sides. Numbers for all of it are in CFG.fun.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG, K = C.fun, AIR = G.AIR, SITE = G.SITE, W1 = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], num = (n) => W1[n] || String(n), cap = (s) => s[0].toUpperCase() + s.slice(1);
  // eff: which strategic sites count, sam: big SAM sites count too, base: closed runways count, front: miles in one place. buff: what RED suffers from afterwards
  const OPS = (G.OPS = {
    blind: { n: "Blind Eye", d: "Take their eyes: radars, command posts and big SAM sites.", eff: ["net"], sam: 1, need: 4, buff: ["net"], win: "RED radars and SAM crews work half blind for two days.", pic: "ew" },
    dry: { n: "Dry Well", d: "Take their fuel: depots, refineries and oil platforms.", eff: ["fuel"], need: 4, buff: ["air"], win: "RED flies a third less for two days.", pic: "fuel" },
    hush: { n: "Silent Guns", d: "Take their shells: ammo depots, missile bases and chemical plants.", eff: ["ammo", "terror", "scud"], need: 4, buff: ["gun"], win: "RED companies fight a quarter weaker for two days.", pic: "ammo" },
    rust: { n: "Cold Furnace", d: "Stop their tanks at home: factories, power plants and training camps.", eff: ["fac", "pow"], need: 4, buff: ["veh"], win: "RED gets hardly any new tanks for two days.", pic: "fac" },
    nest: { n: "Broken Wings", d: "Cut the runways of their air bases.", base: 1, need: 2, buff: ["air"], win: "RED flies a third less for two days.", pic: "field" },
    door: { n: "Open Door", d: "Break through on the ground.", front: 1, need: 8, buff: ["gun", "veh"], win: "The RED army is shaken. It fights weaker and gets few new tanks for two days.", pic: "m1" },
    end: { n: "Final Blow", d: "RED is close to giving up. Knock out three of their air bases, buildings and all, and this war is as good as over.", base: 1, out: 1, need: 3, buff: ["air", "gun", "veh"], win: "RED has almost nothing left to fight with.", pic: "field" }, // only when RED is weak
  });
  const CREW = { tank: 4, ifv: 8, arty: 5, aa: 3, sup: 2 }, TWO = /F-14|F-15E|F-4E|Su-30|Su-34|Su-24|MiG-31|AH-64|Mi-24|Ka-50|UH-60|JF-17B/, BIG = { "E-3A": 18, "A-50": 15, "KC-135": 4, "KC-135 MPRS": 4, "IL-78M": 6, "C-17A": 5, "IL-76": 6, "B-52H": 5, "B-1B": 4, "Tu-22M3": 4, "Tu-95MS": 7, "Tu-160": 4 };

  Object.assign(G.War.prototype, {
    buff(k) { const b = this.W.buff; return !!b && b[k] > this.t; },

    // ---------- operations
    goalTargets(k) {
      const W = this.W, q = OPS[k], L = []; if (!q || q.front) return L; for (const o of W.sites) if (o.s === "R" && this.siteUp(o) && this.known(o) && (q.eff || []).includes(SITE[o.k].eff)) L.push({ k: "site", id: o.id, n: SITE[o.k].n + " " + o.n, x: o.x, y: o.y });
      if (q.sam) for (const m of W.sams) if (m.s === "R" && m.st !== "dead" && m.u && this.known(m) && m.tier !== "S") L.push({ k: "sam", id: m.id, n: m.sys + " site", x: m.x, y: m.y }); if (q.base) for (const b of W.bases) if (b.s === "R" && (q.out ? !this.baseOut(b) : this.rwOpen(b))) L.push({ k: "base", id: b.id, n: b.n + (q.out ? "" : " runway"), x: b.x, y: b.y }); return L;
    },
    // the strip where a breakthrough has the best chance
    doorSec() { const F = this.F, P = { B: {}, R: {} }; for (const c of this.W.cos) if (c.n && G.DIRECT[c.kind] && c.sec >= 0) P[c.s][c.sec] = (P[c.s][c.sec] || 0) + this.power(c); return F.sec.filter((S) => S.open && S.hi - S.d > 9).sort((a, b) => ((P.B[b.k] || 0) + 0.2) / ((P.R[b.k] || 0) + 0.4) - ((P.B[a.k] || 0) + 0.2) / ((P.R[a.k] || 0) + 0.4))[0] || null; },
    // three operations to choose from. They stay the same until one is taken
    goalChoice() { const W = this.W, n = W.goalN || 0, weak = this.strength("R") < K.weak && this.goalTargets("end").length >= OPS.end.need; if (W.goalC && W.goalC.n === n && !!W.goalC.end === weak && W.goalC.L.every((k) => OPS[k].front || this.goalTargets(k).length >= OPS[k].need)) return W.goalC.L; const r = U.rng((W.seed ^ (n * 7919 + 17)) | 0), L = Object.keys(OPS).filter((k) => k !== "end" && k !== W.goalLast && (OPS[k].front ? !!this.doorSec() : this.goalTargets(k).length >= OPS[k].need)).map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((q) => q[1]).slice(0, 3); if (weak) { L.unshift("end"); L.length = Math.min(3, L.length); } W.goalC = { n, L, end: weak }; return L; },
    goalStart(k, auto) {
      const W = this.W, q = OPS[k]; if (!q || W.goal || W.over) return ""; const g = { k, t0: Math.round(this.t), until: this.t + K.goalHours * 3600, need: q.need, have: 0, done: [], pl: W.played };
      if (q.front) { const S = this.doorSec(); if (!S) return "There is no place to break through now."; g.sec = S.k; g.d0 = S.d; g.at = this.town1(S); g.x = S.x; g.y = S.y; this.W.side.B.nm = 0; this.offensive(S.k); }
      W.goal = g; W.goalN = (W.goalN || 0) + 1; this.note((auto ? "Headquarters starts operation " : "Operation ") + q.n + (auto ? "" : " begins"), "B", g.x, g.y, "find"); return "";
    },
    goalDrop() { const W = this.W; if (!W.goal) return; W.goalLast = W.goal.k; W.goal = null; W.goalT = this.t; },
    isGoal(f) { const g = this.W.goal, q = g && OPS[g.k]; if (!q || !f || f.s !== "B" || !f.tg) return false; if (q.front) { const S = this.F.sec[g.sec]; return (f.tk === "CAS" || f.tk === "BAI") && U.dxy(f.tg.x ?? (f.wp[0] || f).x, f.tg.y ?? (f.wp[0] || f).y, S.x, S.y) < 14; } if (q.base) return f.tk === "RWY" || (!!q.out && f.tk === "OCA"); const o = this.get(f.tg.id); return !!o && ((f.tg.k === "site" && (q.eff || []).includes(SITE[o.k].eff)) || (f.tg.k === "sam" && !!q.sam && f.tk === "DEAD")); },
    goalHit(id, me) { const g = this.W.goal; if (!g || g.done.includes(id)) return; g.done.push(id); if (me) g.me = (g.me || 0) + 1; g.have = g.done.length; if (g.have >= g.need) this.goalWin(); },
    goalWin() {
      const W = this.W, g = W.goal, q = OPS[g.k]; W.goalLast = g.k; W.goal = null; W.goalT = this.t; W.wins = (W.wins || 0) + 1; W.buff = W.buff || {}; const mine = g.me > 0 || ((q.front || q.out) && W.played > (g.pl || 0)); /* the full reward is for a player who took part */ for (const b of q.buff) W.buff[b] = this.t + (mine ? K.buffHours : K.buffHours / 4) * 3600; if (q.front) for (const c of W.cos) if (c.s === "R" && Math.abs(c.sec - g.sec) < 2) c.mor = Math.max(12, c.mor - 25);
      if (mine) W.side.B.lift = Math.min(C.player.max, W.side.B.lift + K.goalLift); this.note("Operation " + q.n + " is a success", "B", g.x, g.y, "find"); this.story("wire", "Operation " + q.n + " is a success", (mine ? q.win : q.win.replace("two days", "half a day")) + " Headquarters is already looking for the next goal.", q.pic, g.x ?? this.F.f.x, g.y ?? this.F.f.y, 3, "B", 1); if (this.onGoal) this.onGoal(g, q);
    },
    // the last operation counts the bases that are out of the war
    goalOut(g, q) { g.have = this.W.bases.filter((b) => b.s === "R" && this.baseOut(b)).length; if (g.have >= q.need) this.goalWin(); return !this.W.goal; },
    // once an hour
    goalTick() {
      const W = this.W, g = W.goal; if (W.over) return; if (g) { const q = OPS[g.k]; if (q.front) { const S = this.F.sec[g.sec]; g.have = Math.max(0, Math.floor(S.d - g.d0)); if (S.d - g.d0 >= g.need) return this.goalWin(); } if (q.out && this.goalOut(g, q)) return; if (this.t > g.until) { this.note("Operation " + q.n + " ends without a result", "B", g.x, g.y, "back"); this.goalDrop(); } else if (!q.front && g.need - g.have > this.goalTargets(g.k).length + 1) this.goalDrop(); }
      else if (this.t > (W.goalT ?? C.start) + K.goalWait * 3600) { const L = this.goalChoice(); if (L.length) this.goalStart(L[0], true); }
      const a = W.pil.filter((p) => p.s === "R" && p.st === "ok" && p.k >= K.ace).sort((x, y) => y.k - x.k)[0]; if (a && (!W.ace || !this.get(W.ace) || this.get(W.ace).st !== "ok" || a.k > this.get(W.ace).k + 1)) { W.ace = a.id; a.xp = Math.max(a.xp || 1, 1.3); this.story("radio", "RED has an ace: " + a.n, cap(num(a.k)) + " coalition jets are on his list. Pilots know his voice from the radio by now. Whoever stops him will be famous.", "su27", undefined, undefined, 2, "R"); }
      if (W.ace && (!this.get(W.ace) || this.get(W.ace).st !== "ok")) W.ace = 0;
    },
    aceIn(f) { const id = this.W.ace; return !!id && !!f && f.s === "R" && f.ac.some((x) => x.a && x.p === id); },

    // ---------- urgent calls: one at a time, every few hours, only from things that really happen
    calls() {
      const W = this.W, r = this.r, c = W.call; if (W.fuse && this.t > W.fuse.t) { const o = this.get(W.fuse.id); W.fuse = null; if (o && this.siteUp(o)) this.scuds(o); }
      if (c) { const f = this.get(c.fid); if (f && (f.st === "plan" || f.st === "prep")) return; W.call = null; W.callT = this.t + r.range(...K.callGap) * 3600; return; }
      if (W.over || W.mis || this.t < (W.callT ?? C.start + K.callFirst * 3600)) return; const day = U.daylight(this.t) > 0.2, L = this.callIdeas(day); if (!L.length) return; const q = r.weighted(L, (z) => z.w), f = q.go(); if (!f) { W.callT = this.t + 1200; return; }
      f.call = q.k; W.call = { k: q.k, fid: f.id, t0: Math.round(this.t), h: q.h, b: q.b, g: q.g }; f.why = q.b; if (q.fuse) W.fuse = { t: this.t + q.fuse, id: q.id }; W.callP = q.p || 0; this.note(q.h, "B", f.tg.x ?? (f.wp[0] || f).x, f.tg.y ?? (f.wp[0] || f).y, "alarm"); if (this.onCall) this.onCall(W.call);
    },
    callIdeas(day) {
      const W = this.W, L = [], F = this.F, up = (f) => f && f.st === "fly" && !f.rtb, to = (o) => this.town1(o), one = (p) => (p && p[0]) || null, last = W.callK, add = (q) => { if (q.k === last) q.w *= 0.35; const go = q.go; q.go = () => { W.callK = q.k; return go(); }; L.push(q); };
      { const f = W.fl.filter((q) => up(q) && q.s === "R" && ["STR", "OCA", "RWY"].includes(q.tk) && q.tg && q.tg.id && (AIR[q.ty].bomb || G.alive(q) > 1)).map((q) => { const o = this.get(q.tg.id); return o ? [q, U.dist(q, o), o] : null; }).filter((q) => q && q[1] > 40 && q[1] < 190).sort((a, b) => (AIR[b[0].ty].bomb ? 60 : 0) - (AIR[a[0].ty].bomb ? 60 : 0) + b[1] - a[1])[0]; if (f) { const [q, d, o] = f, min = Math.round((d / Math.max(300, q.v)) * 60); add({ k: "raid", w: AIR[q.ty].bomb ? 3 : 1.6, h: (AIR[q.ty].bomb ? "Bombers" : "RED strike") + " on the way to " + o.n, b: G.alive(q) + " × " + AIR[q.ty].n + " fly there now. They arrive in about " + min + " minutes.", g: "Stop them and nothing burns at " + o.n + ".", go: () => this.scramble("B", q, 1) }); } }
      if (day) { const z = W.cos.filter((c) => c.s === "B" && c.n && G.DIRECT[c.kind] && c.tgt && c.st !== "fall" && (c.n <= c.max * 0.7 || c.mor < 58)).map((c) => [c, W.cos.filter((e) => e.s === "R" && e.n && G.DIRECT[e.kind] && U.dist(e, c) < 2.8).sort((a, b) => b.n - a.n)]).filter((q) => q[1].length).sort((a, b) => b[1].length - a[1].length || a[0].n - b[0].n)[0]; if (z) { const [c, E] = z, e = E[0]; add({ k: "help", w: 2.6, h: c.nm.split(",")[0] + " calls for help", b: "It has " + num(c.n) + " of " + num(c.max) + " vehicles left near " + to(c) + " and " + (E.length > 1 ? num(E.length) + " RED companies" : "a RED company") + " in front of it.", g: "Hit them hard and our side attacks there at once.", go: () => one(this.frag("B", "CAS", { k: "co", id: e.id, n: e.nm }, { own: 1, lead: 16 * 60, n: 2 })) }); } }
      { const o = W.sites.find((q) => q.s === "R" && q.k === "scud" && this.siteUp(q) && this.known(q)); if (o) add({ k: "scud", w: 1.7, id: o.id, fuse: 3 * 3600, h: "Missiles are being fueled near " + o.n, b: "Satellites see three launchers in the open. They fire in about three hours.", g: "Destroy the base before that and nothing is fired.", go: () => one(this.frag("B", "STR", { k: "site", id: o.id, n: SITE.scud.n + " " + o.n }, { own: 1, lead: 26 * 60, n: 4 })) }); }
      { const o = W.sites.find((q) => q.s === "R" && q.k === "cmd" && this.siteUp(q) && this.known(q)); if (o && day) add({ k: "staff", w: 1.1, h: "The RED staff meets today", b: "Many cars stand at the command bunker " + o.n + ". The generals of this front are inside.", g: "A hit stops their attacks for a day.", go: () => one(this.frag("B", "STR", { k: "site", id: o.id, n: SITE.cmd.n + " " + o.n }, { own: 1, lead: 24 * 60, n: 4 })) }); }
      { const f = W.ace && W.fl.find((q) => up(q) && this.aceIn(q)), p = f && this.get(W.ace); if (f) add({ k: "ace", w: 3.4, h: "RED ace in the air: " + p.n, b: "He has " + num(p.k) + " kills and leads " + G.alive(f) + " × " + AIR[f.ty].n + " near " + to(f) + ".", g: "Shoot him down and RED pilots lose their nerve for a day.", go: () => this.scramble("B", f, 1) }); }
      { const p = W.pil.find((q) => q.s === "B" && q.st === "down" && q.x); if (p) add({ k: "rescue", p: p.id, w: 2.2, h: p.n + " is down near " + to(p), b: "The pilot hides behind the lines and a helicopter goes in. RED looks for both.", g: "Keep the sky clean until they are out.", go: () => one(this.frag("B", "CAP", { k: "pt", id: 0, n: "Over " + p.n, x: p.x, y: p.y }, { own: 1, lead: 12 * 60, n: 2 })) }); }
      if (day) { const M = W.cos.filter((c) => c.s === "R" && c.n && c.sp > 0 && c.onRoad && this.known(c) && this.ahead(c) < -9), g = M.map((c) => M.filter((q) => U.dist(q, c) < 7)).sort((a, b) => b.length - a.length)[0]; if (g && g.length > 1) add({ k: "convoy", w: 2, h: "Convoy on the road near " + to(g[0]), b: cap(num(g.length)) + " RED companies drive to the front, " + U.sum(g, (c) => c.n) + " vehicles in one line.", g: "What burns on the road never reaches the front.", go: () => one(this.frag("B", "BAI", { k: "co", id: g[0].id, n: g[0].nm }, { own: 1, lead: 17 * 60, n: 4 })) }); }
      void F; return L;
    },
    // the player has flown the call. good: 0 to 1
    callDone(k, good, sum) {
      const W = this.W, R = W.side.R; if (!k || good < 0.5) return ""; W.callsWon = (W.callsWon || 0) + 1; W.buff = W.buff || {};
      if (k === "staff") { R.ops = []; R.rest = this.t + 22 * 3600; W.buff.net = Math.max(W.buff.net || 0, this.t + 24 * 3600); return "RED attacks stop for a day."; } if (k === "scud") { W.fuse = null; return "The missiles never left the ground."; } if (k === "raid") return "The raid did not reach its target."; if (k === "ace" && sum.air) { R.ls = (R.ls || 0) + 5; return "RED pilots are careful now."; } if (k === "rescue") { const p = this.get(W.callP); if (p && p.st === "down") { p.st = "ok"; p.dt = this.t + 30 * 3600; this.ev("rescued", { s: "B", n: p.n, x: p.x, y: p.y, cs: "the rescue helicopter" }); } return "The helicopter got through."; } if (k === "convoy") return "The front will miss them."; return "";
    },

    // ---------- casualty count: people killed, disabled (wounded or sick) and captured or missing. Made up from what is lost
    hurt(s, n, a = 0.34, b = 0.46, m = 0) { const Q = (this.W.cas = this.W.cas || { B: { k: 0, w: 0, m: 0 }, R: { k: 0, w: 0, m: 0 } })[s]; for (let i = 0; i < n; i++) { const x = this.r(); if (x < a) Q.k++; else if (x < a + b) Q.w++; else if (x < a + b + m) Q.m++; } return Q; },
    crewOf(c, n = 1) { return (CREW[c.kind] || 3) * n; },
    tally(k, d) {
      const s = d.s; if (k === "site") this.hurt(s, 45, 0.2, 0.42); else if (k === "base") this.hurt(s, 60, 0.16, 0.4); else if (k === "runway") this.hurt(s, 14, 0.12, 0.4); else if (k === "sam") this.hurt(s, 22, 0.3, 0.42); else if (k === "ship") this.hurt("R", 75, 0.5, 0.3, 0.1); else if (k === "scudhit" || k === "cmhit") this.hurt("B" === s || k === "scudhit" ? "B" : s, 12, 0.16, 0.42); else if (k === "parked") this.hurt(s, 1, 0.2, 0.4);
      else if (k === "jet") { const n = (BIG[d.ty] || (TWO.test(d.ty) ? 2 : 1)) - 1, Q = this.hurt(s, n, 0.4, 0.4); if (d.fate === "dead") Q.k++; else if (d.fate === "pow" || d.fate === "down") Q.m++; else if (this.r() < 0.4) Q.w++; } else if (k === "rescued") { const Q = this.hurt("B", 0); Q.m = Math.max(0, Q.m - 1); }
    },
    // every event of the war comes by here
    follow(k, d) {
      this.tally(k, d); const g = this.W.goal, q = g && OPS[g.k], z = d.src || {}, zp = z.p && this.get(z.p), zf = z.fl && this.get(z.fl), me = !!((zp && zp.me) || (zf && zf.by) || (this.W.mis && z.fl === this.W.mis.fid)); if (k === "site" && me) { const o = this.get(d.id); if (o) o.pl = 1; } /* what the player destroys stays down longer */ if (g && q.out && d.s === "R" && (k === "base" || k === "runway" || k === "parked")) this.goalOut(g, q); else if (g && d.s === "R" && d.id && ((k === "site" && (q.eff || []).includes(SITE[d.k].eff)) || (k === "sam" && q.sam && d.tier !== "S") || (k === "runway" && q.base && !q.out && d.hours > 8))) this.goalHit(d.id, me);
      if (k === "jet" && d.s === "R" && d.pid && d.pid === this.W.ace) { this.W.ace = 0; const w = d.src && d.src.p && this.get(d.src.p); if (w && w.me) { this.W.aces = (this.W.aces || 0) + 1; this.W.side.B.lift = Math.min(C.player.max, this.W.side.B.lift + 0.05); } this.story("wire", "The RED ace " + d.pn + " is down", (w ? w.n + (w.me ? "" : " of the coalition") + " ended his run. " : "") + "He had " + num(d.pk) + " kills. RED squadrons fly more carefully today.", d.sty && AIR[d.sty] ? AIR[d.sty].pic : "f16", d.x, d.y, 3, "B"); }
    },
  });
})(globalThis.DCG);
