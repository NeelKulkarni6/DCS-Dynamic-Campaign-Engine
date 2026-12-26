// Can a player win? He flies some missions a day, most of them go well. node test/t_hero.cjs Map missionsPerDay successRate seed   (0 missions: the war alone)
// OUT=file.json writes the strength of both sides and the front every six hours
const G = require("./node.cjs"), U = G.U; for (const f of ["loadouts", "templates", "lua", "zip", "miz", "link"]) require("../app/js/dcs/" + f + ".js");
(async () => {
  const [map = "Syria", per = "2", ok = "0.7", seed = "1"] = process.argv.slice(2), w = await G.War.create({ map, seed: +seed * 7919, skB: 1, skR: 2 }), r = U.rng(+seed * 31), W = w.W; w.airStart(); const log = [], tasks = {}, S = []; let day = 1, last = -1e9;
  const run = (s) => { const to = w.t + s; while (w.t < to && !W.over) { w.run(Math.min(1800, to - w.t), 10); if (w.t - last >= 21600) { last = w.t; S.push([+(w.t / 86400).toFixed(2), Math.round(w.strength("B") * 100), Math.round(w.strength("R") * 100), +w.moved().toFixed(1)]); } if (U.day(w.t) >= day) { day = U.day(w.t) + 2; log.push(U.day(w.t) + ":" + Math.round(w.strength("B") * 100) + "/" + Math.round(w.strength("R") * 100) + " f" + Math.round(w.moved()) + " m" + Math.round((100 * W.side.B.lift) / G.CFG.player.max)); } } };
  while (!W.over && w.t < 31 * 86400) {
    if (!+per) { run(86400); continue; } if (!W.goal) { const L = w.goalChoice(); if (L.length) w.goalStart(L[0]); }
    const next = w.t + (86400 / +per) * (0.7 + 0.6 * r()); while (w.t < next && !W.over && !(W.call && r() < 0.05)) run(600); if (W.over) break;
    const L = W.fl.filter((f) => f.s === "B" && (f.st === "plan" || f.st === "prep") && !G.SUPPORT[f.tk] && !G.AIR[f.ty].bomb), f = (W.call && w.get(W.call.fid)) || L.filter((q) => w.isGoal(q))[0] || L.sort((a, b) => a.t0 - b.t0)[0]; if (!f) continue;
    run(Math.max(0, f.t0 - 60 - w.t)); if (!w.get(f.id) || f.st === "done") continue; if (f.st === "fly") f.st = "prep"; const b = G.buildMission(w, f, {}), good = r() < +ok; tasks[f.tk] = (tasks[f.tk] || 0) + 1;
    W.mis = { id: b.id, fid: f.id, pk: f.pk, ids: b.ids, t0: w.t, tg: f.tg && f.tg.id ? { k: f.tg.k, id: f.tg.id } : null, tn: f.tg ? f.tg.n : "", x: f.wp[0].x, y: f.wp[0].y, pic: "f16", tk: f.tk, call: f.call || "", pj: b.pj, thin: b.thin }; const air = ["CAP", "SWEEP", "INT", "ESC"].includes(f.tk); w.applyByHand({ target: good ? 2 : r() < 0.5 ? 1 : 0, air: air && good ? r.int(1, 3) : 0, gnd: air ? 0 : r.int(0, good ? 6 : 2), lost: r() < 0.25 ? 1 : 0, min: 30 });
  }
  S.push([+(w.t / 86400).toFixed(2), Math.round(w.strength("B") * 100), Math.round(w.strength("R") * 100), +w.moved().toFixed(1)]); if (process.env.OUT) require("fs").writeFileSync(process.env.OUT, JSON.stringify(S));
  console.log(map, per + " a day,", ok, "| end", W.over ? JSON.stringify(W.over) + " day " + U.day(W.over.t) : "none", "| missions", W.played, JSON.stringify(tasks), "| operations", W.wins || 0, "calls", W.callsWon || 0, "aces", W.aces || 0, "|", W.tl.R.vl, "RED vehicles", W.tl.B.vl, "BLUE"); console.log("  ", log.join("  "));
})().catch((e) => { console.error(e); process.exit(1); });
