// How dangerous is flying? node test/t_loss.cjs Map days seeds "key=val,..."
const G = require("./node.cjs"), U = G.U;
(async () => {
  const [map = "Syria", days = "6", seeds = "1", tune = "", from = "1"] = process.argv.slice(2); if (tune) for (const q of tune.split(",")) { const [k, v] = q.split("="), P = k.split("."); let o = P[0] === "P" ? (P.shift(), G.PILOT) : G.CFG; while (P.length > 1) o = o[P.shift()]; o[P[0]] = +v; }
  const T = { B: {}, R: {} }, add = (s, k, n = 1) => { T[s][k] = (T[s][k] || 0) + n; }; let hrs = 0, air = { B: 0, R: 0 }, D = 0, mx = 0;
  for (let k = 0; k < +seeds; k++) {
    const w = await G.War.create({ map, seed: (k + +from) * 7919, skB: 2, skR: 2 }); w.airStart(); const hj = w.hitJet, gh = w.goHome, to = w.takeoff, rc = w.recover, kv = w.killVeh, la = w.launch;
    w.hitJet = function (f, s) { const a = this.W.tl[f.s].jl; hj.call(this, f, s); if (this.W.tl[f.s].jl > a) { add(f.s, "lost"); add(f.s, "by " + (s.by === "sam" ? "sam" : s.by)); add(f.s, "lost " + f.tk); } };
    w.goHome = function (f, why) { if (!f.rtb) add(f.s, "home " + (why || "done")); return gh.call(this, f, why); };
    w.takeoff = function (f) { const st = f.st; to.call(this, f); if (st === "prep" && f.st === "fly" && !G.SUPPORT[f.tk]) { add(f.s, "sorties", f.n0); add(f.s, "s " + f.tk, f.n0); } };
    w.launch = function (m) { add(m.s, "shot " + m.k); return la.call(this, m); };
    w.killVeh = function (c, s) { add(c.s, "vehicles"); return kv.call(this, c, s); };
    const h0 = w.hitSite; w.hitSite = function (o, a, s) { add(o.s === "B" ? "R" : "B", "site hits"); return h0.call(this, o, a, s); };
    while (w.t < (+days + 0.23) * 86400 && !w.W.over) { w.run(1800, 10); const h = (w.t / 3600) % 24; if (h > 7 && h < 18) { hrs++; for (const s of "BR") { const n = w.W.fl.filter((f) => f.s === s && f.st === "fly" && !G.SUPPORT[f.tk]), z = U.sum(n, (f) => G.alive(f)); air[s] += n.length; mx = Math.max(mx, z); add(s, "jets up", z); } } } D += +days; for (const s of "BR") add(s, "strength", w.strength(s) * 100); add("B", "front", w.F.mean());
  }
  for (const s of "BR") { const q = T[s], f = (k) => ((q[k] || 0) / D).toFixed(1); console.log(`${map} ${s} per day: sorties ${f("sorties")} lost ${f("lost")} = ${((100 * (q.lost || 0)) / (q.sorties || 1)).toFixed(1)}% | by sam ${f("by sam")} aam ${f("by aam")} ir ${f("by ir")} gun ${f("by gun")} aaa ${f("by aaa")} | shots aam ${f("shot aam")} sam ${f("shot sam")} harm ${f("shot harm")} | site hits ${f("site hits")} | vehicles lost ${f("vehicles")} | flights up by day ${(air[s] / hrs).toFixed(1)}, jets ${((q["jets up"] || 0) / hrs).toFixed(0)} | strength ${((q.strength || 0) / seeds).toFixed(0)}`); console.log("    home: " + Object.keys(q).filter((k) => /^home/.test(k)).map((k) => k.slice(5) + " " + f(k)).join(", ") + " | losses by job: " + Object.keys(q).filter((k) => /^lost /.test(k)).map((k) => k.slice(5) + " " + ((100 * q[k]) / (q["s " + k.slice(5)] || 1)).toFixed(0) + "%").join(", ")); } console.log("    front " + (T.B.front / seeds).toFixed(1));
})();
