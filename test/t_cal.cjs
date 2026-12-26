// Balance check: average of several 30 day wars nobody interferes with. node test/t_cal.cjs Map,Map red seeds days
const G = require("./node.cjs"), U = G.U;
(async () => {
  const [maps = "Syria", red = "", seeds = "2", days = "30", from = "1"] = process.argv.slice(2);
  for (const map of maps.split(",")) {
    const A = { f: 0, fa: 0, sB: 0, sR: 0, jB: 0, jR: 0, cB: 0, cR: 0, n: 0 }, E = []; let ak = [0, 0], st = [0, 0], vl = [0, 0], so = [0, 0], mn = 99, mx = -99; const wins = { B: 0, R: 0, "": 0 };
    for (let k = 0; k < +seeds; k++) {
      const w = await G.War.create({ map, red: red || undefined, seed: (k + +from) * 7919, skB: 2, skR: 2 }); w.airStart();
      while (!w.W.over && w.t < +days * 86400) { w.run(3600 * 3, 10); if (w.t > 86400 * 2) { const m = w.F.mean(); A.f += m; A.fa += Math.abs(m); A.sB += w.strength("B"); A.sR += w.strength("R"); for (const s of "BR") { A["j" + s] += U.sum(w.W.sqs, (q) => (q.s === s && (G.AIR[q.ty].aam || G.AIR[q.ty].ag) ? q.n : 0)); A["c" + s] += w.W.cos.filter((c) => c.s === s).length; } A.n++; mn = Math.min(mn, m); mx = Math.max(mx, m); } }
      const T = w.W.tl; ak[0] += T.B.ak; ak[1] += T.R.ak; st[0] += T.B.st; st[1] += T.R.st; vl[0] += T.B.vl; vl[1] += T.R.vl; so[0] += T.B.so; so[1] += T.R.so; const b = w.strength("B"), r = w.strength("R"); E.push(Math.round(b * 100) + ":" + Math.round(r * 100)); if (w.W.over) wins[w.W.over.s]++;
    }
    const q = (x) => (x / A.n).toFixed(1), z = +seeds; console.log(`${map.padEnd(11)} front ${q(A.f)} (|${q(A.fa)}| ${mn.toFixed(0)}..${mx.toFixed(0)}) str ${(100 * A.sB / A.n).toFixed(0)}:${(100 * A.sR / A.n).toFixed(0)} jets ${q(A.jB)}:${q(A.jR)} co ${q(A.cB)}:${q(A.cR)} airkills ${Math.round(ak[0] / z)}:${Math.round(ak[1] / z)} sites hit ${Math.round(st[0] / z)}:${Math.round(st[1] / z)} veh lost ${Math.round(vl[0] / z)}:${Math.round(vl[1] / z)} sorties ${Math.round(so[0] / z)}:${Math.round(so[1] / z)} end ${E.join(" ")} wins B${wins.B} R${wins.R} =${wins[""]}`);
  }
})();
