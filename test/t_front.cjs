// Does the front line look and move like a front? node test/t_front.cjs Map seeds out.json
// Writes a picture of the line every two days, and numbers: roughness, pockets, daily movement, how often it turns around.
const G = require("./node.cjs"), U = G.U, fs = require("fs");
(async () => {
  const [map = "Syria", seeds = "1", out = "/tmp/front.json", from = "1"] = process.argv.slice(2), P = [];
  for (let k = 0; k < +seeds; k++) {
    const w = await G.War.create({ map, seed: (k + +from) * 7919, skB: 2, skR: 2 }); w.airStart(); const F = w.F, open = F.sec.filter((s) => s.open), R = { rough: 0, len: 0, cut: 0, cutco: 0, move: 0, turn: 0, n: 0, m: 0, span: 0 }; let last = null, dir = open.map(() => 0), mn = 99, mx = -99, ev = {}; const e0 = w.ev; w.ev = function (q, d) { if (/cutoff|giveup|^op$|opend/.test(q)) ev[q + d.s] = (ev[q + d.s] || 0) + 1; return e0.call(this, q, d); };
    while (!w.W.over && w.t < 30 * 86400) {
      w.run(3600 * 6, 10); const d = open.map((s) => s.d - s.d0); for (let i = 1; i < d.length; i++) R.rough += Math.abs(d[i] - d[i - 1]) / (d.length - 1); let L = 0, loops = 0; for (const l of F.lines()) { let q = 0; for (let i = 1; i < l.length; i++) { const [u, v] = F.uv(l[i][0], l[i][1]); if (Math.abs(u) < F.half && Math.abs(v) < 44 && w.T.land(l[i][0], l[i][1])) q += U.dxy(l[i][0], l[i][1], l[i - 1][0], l[i - 1][1]); } L += q; if (q > 3 && l[0] === l[l.length - 1]) loops++; } R.len += L / (F.half * 2); R.cut += loops; R.cutco += w.W.cos.filter((c) => c.cut).length; R.n++; mn = Math.min(mn, U.sum(d, (x) => x) / d.length); mx = Math.max(mx, U.sum(d, (x) => x) / d.length); R.span += Math.max(...d) - Math.min(...d);
      if (Math.round(w.t / 21600) % 4 === 0) { if (last) { d.forEach((x, i) => { const g = x - last[i]; R.move += Math.abs(g) / d.length; if (Math.abs(g) > 0.7) { if (dir[i] && Math.sign(g) !== dir[i]) R.turn += 1 / d.length; dir[i] = Math.sign(g); } }); R.m++; } last = d; }
      if (Math.round(w.t / 21600) % 8 === 4) P.push({ t: map + " " + (k + 1) + ", " + U.stamp(w.t), half: F.half, l: F.lines().map((l) => l.filter((p) => { const q = F.uv(p[0], p[1]); return Math.abs(q[0]) < 38 && Math.abs(q[1]) < 45; }).map((p) => [...F.uv(p[0], p[1]).map((x) => +x.toFixed(1)), w.T.land(p[0], p[1]) ? 1 : 0])), c: w.W.cos.filter((c) => c.n && c.kind !== "sup").map((c) => [...F.uv(c.x, c.y).map((x) => +x.toFixed(1)), c.s, c.cut ? 1 : 0, c.st === "refit" || c.st === "fall" ? 1 : 0]) });
    }
    const q = (x, d = 1) => (x / R.n).toFixed(d); console.log(map, "seed", k + 1, "| difference between strips", q(R.rough), "nm, first to last", q(R.span), "| line length", q(R.len, 2), "x | pockets", q(R.cut, 2), "with companies", q(R.cutco, 2), "| moves", (R.move / R.m).toFixed(1), "nm a day, turns around", R.turn.toFixed(1), "times | front", mn.toFixed(0), "to", mx.toFixed(0), "| end day", U.day(w.t), "strength", Math.round(w.strength("B") * 100) + ":" + Math.round(w.strength("R") * 100), JSON.stringify(ev));
  }
  fs.writeFileSync(out, JSON.stringify(P));
})();
