// What the player is sent to must be in the mission, with every setting of the sliders. Also: number of points, heights, the F-14. node test/t_target.cjs [maps]
const G = require("./node.cjs"), U = G.U; for (const f of ["loadouts", "templates", "lua", "zip", "miz", "link"]) require("../app/js/dcs/" + f + ".js");
(async () => {
  let bad = 0; const tot = {}; const fail = (m, t) => { bad++; if (bad < 25) console.log("FAIL", m, t); };
  for (const map of (process.argv[2] || Object.keys(G.MAPS).join(",")).split(",")) {
    const w = await G.War.create({ map, seed: 21, skB: 2, skR: 2 }), seen = new Set(); w.airStart(); let n = 0; const wps = [], tk = {};
    while (w.t < 5.2 * 86400 && n < 90) {
      w.run(1800, 10); for (const f of w.W.fl.slice()) {
        if (f.s !== "B" || seen.has(f.id) || G.SUPPORT[f.tk] || (f.st !== "plan" && f.st !== "prep") || !w.canEdit(f)) continue; seen.add(f.id); if ((tk[f.tk] || 0) > 9) continue; tk[f.tk] = (tk[f.tk] || 0) + 1; n++; const P = f.wp.filter((p) => !p.tmp && p.k !== "LAND"); wps.push(P.length);
        if (/F-14/.test(f.ty) && P.length > 2) fail(map, f.ty + " " + f.tk + " has " + (P.length + 1) + " points"); for (const p of P) if (p.alt > 2000 && p.alt % 1000) fail(map, f.ty + " " + f.tk + " height " + p.alt);
        for (const [ground, air] of [[40, 8], [140, 20]]) {
          const r = G.buildMission(w, f, { ground, air }), names = new Set(Object.keys(r.names).map((k) => +k.split(".")[0])), units = new Set(); let me = null, veh = 0, jets = 0; for (const s of ["blue", "red"]) for (const c of r.M.coalition[s].country) for (const k of ["vehicle", "plane", "helicopter", "ship", "static"]) for (const g of (c[k] || { group: [] }).group) { for (const u of g.units) { const q = /#(\d+)\.?/.exec(u.name || ""); if (q) units.add(+q[1]); if (u.skill === "Client" || u.skill === "Player") me = g; } if (k === "vehicle") veh += g.units.length; if (k === "plane" || k === "helicopter") jets += g.units.length; }
          const here = (id) => names.has(id) || units.has(id) || r.ids.includes(id), need = []; if (f.tg && f.tg.id) need.push([f.tg.k + " " + f.tg.n, f.tg.id]); if (f.lead && f.lead !== f.id) { const l = w.get(f.lead); if (l && G.alive(l)) { need.push(["leader " + l.cs, l.id]); if (l.tg && l.tg.id) need.push(["target of the leader " + l.tg.n, l.tg.id]); } }
          for (const [t, id] of need) { const o = w.get(id); if (o && !here(id)) fail(map, f.tk + " with " + ground + " units: " + t + " is not in the mission"); if (o && o.kind && r.thin[id]) fail(map, f.tk + ": the target company " + t + " is thinner than in the war"); }
          if (!me) fail(map, "no player in " + f.tk); else { const T = me.route.points; if (/F-14/.test(me.units[0].type) && T.length > 4) fail(map, "F-14 group with " + T.length + " route points"); for (const p of T) { const ft = p.alt / 0.3048; if (ft > 2100 && p.type !== "Land" && Math.abs(ft / 1000 - Math.round(ft / 1000)) > 0.02 && p.alt_type !== "RADIO") fail(map, "height in DCS " + Math.round(ft)); } } tot[ground] = Math.max(tot[ground] || 0, veh); tot["a" + air] = Math.max(tot["a" + air] || 0, jets);
        }
      }
    } console.log(map, n, "missions", JSON.stringify(tk), "points without landing: mean", (U.sum(wps, (x) => x) / wps.length).toFixed(1), "most", Math.max(...wps));
  } console.log("most vehicles and aircraft with the sliders at", JSON.stringify(tot)); console.log("problems:", bad);
})().catch((e) => { console.error(e); process.exit(1); });
