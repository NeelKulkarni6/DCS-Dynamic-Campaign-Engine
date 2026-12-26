// Closes small gaps in the road network (bridges, missing junctions) so vehicles can drive from every base to the front.
// Run once after make_map.py: node tools/link_roads.cjs <Map>
const fs = require("fs"), path = require("path"), G = require("../test/node.cjs"), U = G.U;
const args = process.argv.slice(2).filter((a) => !a.startsWith("--")), GAP = +(process.argv.find((a) => a.startsWith("--gap=")) || "=4").split("=")[1], FORCE = process.argv.includes("--force");
(async () => {
  for (const m of args.length ? args : Object.keys(G.MAPS)) {
    const T = await G.loadTerrain(m), D = T.D, N = T.nn, nx = T.nx, ny = T.ny; if (D.linked && !FORCE) { console.log(m, "already linked"); continue; }
    const uf = Array.from({ length: N }, (_, i) => i), f = (i) => { while (uf[i] !== i) { uf[i] = uf[uf[i]]; i = uf[i]; } return i; };
    for (const e of T.edges) uf[f(e.a)] = f(e.b);
    const cell = 3, bk = new Map(); for (let i = 0; i < N; i++) { const k = Math.floor(ny[i] / cell) * 1000 + Math.floor(nx[i] / cell); if (!bk.has(k)) bk.set(k, []); bk.get(k).push(i); }
    const around = (i, r) => { const o = [], cx = Math.floor(nx[i] / cell), cy = Math.floor(ny[i] / cell), R = Math.ceil(r / cell); for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) for (const j of bk.get(y * 1000 + x) || []) if (j !== i) { const d = U.dxy(nx[i], ny[i], nx[j], ny[j]); if (d < r) o.push([d, i, j]); } return o; };
    const dry = (a, b) => { const d = U.dxy(nx[a], ny[a], nx[b], ny[b]), n = Math.max(3, Math.ceil(d / 0.1)); let w = 0; for (let i = 0; i <= n; i++) if (!T.land(nx[a] + ((nx[b] - nx[a]) * i) / n, ny[a] + ((ny[b] - ny[a]) * i) / n)) w++; return w / n < 0.45 || w * d / n < 0.35; };
    const pairs = []; for (let i = 0; i < N; i++) for (const p of around(i, 7)) if (p[1] < p[2] && f(p[1]) !== f(p[2])) pairs.push(p);
    pairs.sort((a, b) => a[0] - b[0]); const add = [], rn = D.rn; const link = (a, b) => { add.push([a, b, [rn[a][0], rn[a][1], rn[b][0] - rn[a][0], rn[b][1] - rn[a][1]]]); T.adj[a].push([b, -1, U.dxy(nx[a], ny[a], nx[b], ny[b])]); T.adj[b].push([a, -1, U.dxy(nx[a], ny[a], nx[b], ny[b])]); uf[f(a)] = f(b); };
    for (const [d, a, b] of pairs) if (f(a) !== f(b) && dry(a, b)) link(a, b); const n1 = add.length;
    const gd = (s, t, max) => { const D0 = new Map([[s, 0]]), q = new U.Heap(); q.push(0, s); while (q.size) { const [c, n] = q.pop(); if (n === t) return c; if (c > max) return 1e9; for (const [k, , l] of T.adj[n]) { const v = c + l; if (v < (D0.get(k) ?? 1e9)) { D0.set(k, v); q.push(v, k); } } } return 1e9; };
    for (let i = 0; i < N; i++) if (T.adj[i].length === 1) { const c = around(i, GAP).sort((a, b) => a[0] - b[0]).slice(0, 8); for (const [d, a, b] of c) if (dry(a, b) && gd(a, b, Math.max(8, d * 9)) > Math.max(7, d * 8)) { link(a, b); break; } }
    const p = path.join(__dirname, "../app/data/" + m + ".js"); let s = fs.readFileSync(p, "utf8"); const k = s.indexOf(',"rv":'), k0 = s.lastIndexOf("]", k); if (add.length) s = s.slice(0, k0) + "," + add.map((e) => JSON.stringify(e)).join(",") + s.slice(k0); s = s.replace('{"w":', '{"linked":1,"w":'); fs.writeFileSync(p, s);
    const roots = new Set(); for (let i = 0; i < N; i++) roots.add(f(i)); console.log(m, "nodes", N, "links between pieces", n1, "dead ends closed", add.length - n1, "pieces left", roots.size);
  }
})();
