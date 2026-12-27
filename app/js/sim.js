// The clock of the war. step(dt) moves everything by dt seconds.
(function (G) {
  "use strict";
  const U = G.U, C = G.CFG;
  // two letters hold a number from 0 to 8280
  const AB = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== "\\"); G.FILM = { n: AB.length * AB.length - 1, put: (v) => AB[Math.floor(v / AB.length)] + AB[v % AB.length], get: (s, i) => AB.indexOf(s[i]) * AB.length + AB.indexOf(s[i + 1]), kind: "TIAtia" };
  Object.assign(G.War.prototype, {
    every(k, s) { const T = (this.W.tm = this.W.tm || {}), t = this.t; if (t >= (T[k] || 0)) { T[k] = t + s; return true; } return false; },
    // one part of the war must never stop the rest: a mistake in one place is written down and the war goes on
    guard(name, fn) { if (G.STRICT) return fn(); try { return fn(); } catch (e) { const L = (this.W.err = this.W.err || []); if (L.length < 40) L.push([Math.round(this.t), name, String((e && e.stack) || e).slice(0, 400)]); if (this.rec) this.rec("ERROR", name + " " + String((e && e.stack) || e).slice(0, 400).replace(/\s*\n\s*/g, " / ")); this.bad = (this.bad || 0) + 1; if (this.bad < 6) console.error("DCG", name, e); } },
    step(dt) {
      const W = this.W; if (W.over && !W.on) return; W.t += dt; const g = (n, f) => this.guard(n, f);
      g("air", () => this.airStep(dt)); if (W.ms.length) g("missiles", () => this.missiles(dt)); g("ground", () => this.groundStep(dt)); g("sea", () => this.seaStep(dt));
      if (this.every("sam", 9)) g("sam", () => this.samStep(9)); if (this.every("see", 20)) g("see", () => this.detect()); if (this.every("con", 25)) g("contacts", () => this.contacts());
      if (this.every("sup", 120)) g("supply", () => this.supplyStep(120 / 3600)); if (this.every("front", 300)) g("front", () => this.F.update(300, W.cos));
      if (W.late && this.every("late", 60)) g("news", () => this.lateNews()); if (this.every("eco", C.eco.tick)) g("economy", () => { this.economy(C.eco.tick); this.useStock(); }); if (this.every("aB", 300)) g("air HQ B", () => this.airHQ("B")); if (this.every("aR", 300)) g("air HQ R", () => this.airHQ("R"));
      if (this.every("call", 300)) g("calls", () => this.calls()); if (this.every("stray", 600)) g("strays", () => this.strays()); if (this.every("gB", 600)) g("ground HQ B", () => this.groundHQ("B")); if (this.every("gR", 600)) g("ground HQ R", () => this.groundHQ("R"));
      if (this.every("hour", 3600)) { const H = Math.floor(this.t / 3600); g("check", () => this.sane()); g("record", () => this.record()); g("missile launch", () => this.scuds()); g("cut off", () => this.cutOff()); g("operation", () => this.goalTick()); g("overrun", () => this.overrun()); g("tidy", () => this.tidy()); g("end", () => this.checkEnd()); if (H % 2 === 0) g("weather", () => this.weather()); if (H % 3 === 0) g("film", () => this.film()); if (Math.floor(U.hour(this.t)) === 6 && U.day(this.t) > (W.dn || 1)) { W.dn = U.day(this.t); g("daily", () => this.daily()); } }
      if (this.after) this.after(dt);
    },
    // once an hour: is everything still a real number, on the map and known? Broken things go home instead of breaking the war
    sane() {
      const W = this.W, T = this.T, ok = (o) => Number.isFinite(o.x) && Number.isFinite(o.y) && o.x > -80 && o.y > -80 && o.x < T.w + 80 && o.y < T.h + 80, fix = []; const E = (t) => { fix.push(t); if (G.STRICT) throw new Error("sane: " + t); };
      for (const f of W.fl.slice()) if (!ok(f) || !Number.isFinite(f.alt) || !Number.isFinite(f.h) || !Number.isFinite(f.fuel ?? 0)) { E("flight " + f.cs + " " + f.st); const q = this.get(f.sq); if (q && q.out !== undefined) q.out = Math.max(0, q.out - G.alive(f)); for (const a of f.ac) { const p = this.get(a.p); if (p && p.st === "fly") p.st = "ok"; } this.drop("fl", f); }
      for (const c of W.cos.slice()) if (!ok(c) || !Number.isFinite(c.mor) || !Number.isFinite(c.sup)) { E("company " + c.nm); const h = this.hubs(c.s)[0]; c.x = h.x; c.y = h.y; c.path = null; c.dst = null; c.st = "hold"; c.sec = -1; if (!Number.isFinite(c.mor)) c.mor = 60; if (!Number.isFinite(c.sup)) c.sup = 60; if (!Number.isFinite(c.h)) c.h = 0; }
      for (const s of "BR") { const L = W.side[s]; for (const k of ["fuel", "ammo", "sup", "veh", "jets", "mob", "lift", "mor"]) if (L[k] !== undefined && !Number.isFinite(L[k])) { E("side " + s + " " + k); L[k] = k === "veh" ? 20 : k === "jets" ? 4 : k === "mor" ? 60 : k === "lift" ? 0 : 0.5; } }
      for (const q of W.sqs) { if (!Number.isFinite(q.n) || q.n < 0) { E("squadron " + q.nm); q.n = 0; } if (!(q.out >= 0)) { E("jets out " + q.nm); q.out = 0; } } const v = this.F.v; let bad = 0; for (const i of this.F.act) if (!Number.isFinite(v[i])) { v[i] = this.F.v0[i]; bad++; } if (bad) E("front " + bad); if (!Number.isFinite(W.cv.x) || !Number.isFinite(W.cv.y)) { E("carrier"); W.cv.x = W.cv.x0 ?? this.F.f.x; W.cv.y = W.cv.y0 ?? this.F.f.y; W.cv.path = null; }
      if (fix.length) { const L = (W.err = W.err || []); if (L.length < 40) L.push([Math.round(this.t), "check", fix.join(", ").slice(0, 300)]); }
    },
    // a picture of the front every three hours, for the film of the war. Numbers are packed into two letters each
    film() {
      const W = this.W, F = this.F, T = this.T, N = G.FILM.n, p2 = G.FILM.put, L = [], X = (x) => p2(U.clamp(Math.round((x / T.w) * N), 0, N)), Y = (y) => p2(U.clamp(Math.round((y / T.h) * N), 0, N)); W.film = W.film || [];
      for (const l of F.lines()) { let s = "", a = null, n = 0; const end = () => { if (n > 2) L.push(s); s = ""; a = null; n = 0; }; const dry = F.dry(l); for (let i = 0; i < l.length; i++) { const p = l[i], [u, d] = F.uv(p[0], p[1]); if (Math.abs(u) > F.half + 5 || Math.abs(d) > 44 || !dry[i]) { end(); continue; } if (a && i < l.length - 1 && U.dxy(a[0], a[1], p[0], p[1]) < 1.25) continue; s += X(p[0]) + Y(p[1]); a = p; n++; } end(); }
      let c = ""; for (const q of W.cos) if (q.n && q.kind !== "sup" && q.kind !== "aa") c += X(q.x) + Y(q.y) + p2(q.id % N) + G.FILM.kind[(q.s === "B" ? 0 : 3) + (q.kind === "tank" ? 0 : q.kind === "ifv" ? 1 : 2)];
      W.film.push([Math.round(this.t / 60), L.join(" "), c, Math.round(this.strength("B") * 100), Math.round(this.strength("R") * 100)]); if (W.film.length > 420) W.film = W.film.filter((_, i) => i > 210 || i % 2 === 0);
    },
    // move the war by s seconds in small steps
    run(s, max = C.maxStep) { while (s > 0 && !(this.W.over && !this.W.on)) { const d = Math.min(max, s); this.step(d); s -= d; } },
    useStock() { for (const s of "BR") { const L = this.W.side[s], n = this.W.tl[s].so - (L.so0 || 0); L.so0 = this.W.tl[s].so; L.fuel = Math.max(0, L.fuel - n * C.eco.fuelUse * 0.42 - 0.0012); let f = 0; for (const c of this.W.cos) if (c.s === s && c.tgt) f++; L.ammo = Math.max(0, L.ammo - n * C.eco.ammoUse * 0.36 - f * 0.00022); } },
    tidy() { const W = this.W; if (W.pil.length > 520) { const used = new Set(); for (const f of W.fl) for (const a of f.ac) used.add(a.p); W.pil = W.pil.filter((p) => { const keep = p.me || p.st === "ok" || p.st === "down" || p.k > 1 || used.has(p.id); if (!keep) this.id.delete(p.id); return keep; }); const live = new Set(W.pil.map((p) => p.id)); for (const q of W.sqs) q.pl = q.pl.filter((i) => live.has(i)); } if (W.news.length > 160) W.news.splice(0, W.news.length - 160); if (W.log && W.log.length > 260) W.log.splice(0, W.log.length - 260); if (W.marks.length > 60) W.marks.splice(0, W.marks.length - 60); },
  });
})(globalThis.DCG);
