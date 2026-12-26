const G = require("./node.cjs"), U = G.U;
(async () => {
  for (const m of Object.keys(G.MAPS)) {
    let t = Date.now(); const T = await G.loadTerrain(m), M = G.MAPS[m]; const load = Date.now() - t; t = Date.now(); const h = [0, 0, 0, 0, 0, 0, 0]; for (const c of T.mask) h[c]++;
    const out = []; for (const s of "BR") { const [fx, fy] = M.f; for (const b of M[s].b.slice(0, 5)) { const r = T.route(b[1], b[2], fx, fy); let L = 0, road = 0; if (r) for (let i = 1; i < r.length; i++) { const d = U.dxy(r[i][0], r[i][1], r[i - 1][0], r[i - 1][1]); L += d; if (r[i][2]) road += d; } out.push(b[0] + " " + Math.round(U.dxy(b[1], b[2], fx, fy)) + (r ? ">" + Math.round(L) + "(" + Math.round((100 * road) / L) + "%)" : " NO WAY")); } }
    const bad = []; for (const s of "BR") { for (const o of M[s].o) if (!T.land(o[2], o[3])) bad.push(o[1]); }
    console.log(m, "load", load, "ms, classes %", h.map((x) => Math.round((100 * x) / T.mask.length)).join("/"), "routes", Date.now() - t, "ms |", out.join(", "), "| sites in water:", bad.join(",") || "none", "| towns", T.towns.length, "| near front:", T.near(M.f[0], M.f[1]));
  }
})();
