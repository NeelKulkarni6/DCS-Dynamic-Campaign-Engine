// How long does one picture take, and which part of it? node test/t_speed.cjs [Map] [days] [dpr] [cpu slow down]
const { chromium } = require("/opt/node22/lib/node_modules/playwright"), path = require("path"); const [map = "Syria", days = "3", dpr = "2", slow = "4"] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] }), c = await b.newContext({ viewport: { width: 1512, height: 860 }, deviceScaleFactor: +dpr }), p = await c.newPage(), err = []; p.on("pageerror", (e) => err.push(e.message)); p.on("console", (m) => { if (m.type() === "error") err.push(m.text().slice(0, 200)); });
  await p.goto("file://" + path.join(__dirname, "../app/index.html")); await p.waitForTimeout(500);
  await p.evaluate(async ([m, d]) => { DCG.UI.D.map = m; await DCG.UI.more("start", {}); const A = DCG.UI.A; A.w.run(3600 * 24 * d + 3600 * 5, 10); A.resetView(true); DCG.UI.dock(); }, [map, +days]);
  const s = await c.newCDPSession(p); await s.send("Emulation.setCPUThrottlingRate", { rate: +slow });
  const run = async (name, setup, ms = 5000) => {
    await p.evaluate(setup); await p.waitForTimeout(/zoom|close/.test(name) ? 7000 : 1500);
    const r = await p.evaluate(async (ms) => {
      const A = DCG.UI.A, V = Object.getPrototypeOf(A.v), T = {}, old = {}, W = Object.getPrototypeOf(A.w), wrap = (o, n, tag) => { const f = o[n]; if (typeof f !== "function") return; old[tag] = [o, n, f]; o[n] = function (...a) { const t = performance.now(), r = f.apply(this, a); T[tag] = (T[tag] || 0) + performance.now() - t; return r; }; };
      for (const n of ["draw", "base", "tint", "front", "arrows", "night", "grid", "rings", "names", "labels", "sites", "sea", "companies", "flights", "missiles", "takeFx", "drawFx", "ghosts", "selection", "under"]) wrap(V, n, n); wrap(DCG.UI, "dock", "panel"); wrap(A, "tick", "tick"); wrap(A.v.ground, "work", "tiles"); wrap(W, "step", "war step");
      const t0 = performance.now(); let n = 0, worst = 0, last = t0; const gaps = []; await new Promise((ok) => { const f = (t) => { const now = performance.now(); gaps.push(now - last); last = now; n++; if (now - t0 > ms) ok(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
      for (const k in old) old[k][0][old[k][1]] = old[k][2]; gaps.shift(); gaps.sort((a, b) => a - b); const o = {}; for (const k of Object.keys(T).sort((a, b) => T[b] - T[a])) o[k] = +(T[k] / n).toFixed(2); return { fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1), mid: +gaps[gaps.length >> 1].toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), dpr: A.v.dpr, ms: o };
    }, ms); console.log(name.padEnd(22), "fps", r.fps, "| gap", r.mid, "95%", r.p95, "| dpr", r.dpr, "|", JSON.stringify(r.ms));
  };
  await run("whole front, 1x", () => { const A = DCG.UI.A; A.resetView(true); A.setSpeed(1); });
  await run("whole front, 1 min", () => DCG.UI.A.setSpeed(60));
  await run("dragging", () => { const A = DCG.UI.A; A.setSpeed(20); clearInterval(window.__d); let q = 0; window.__d = setInterval(() => { q += 0.15; A.v.x += Math.cos(q) * 2; A.v.y += Math.sin(q) * 1.4; A.v.clampView(); }, 16); });
  await run("zoomed to 40", () => { clearInterval(window.__d); const A = DCG.UI.A, F = A.w.F, S = F.sec.filter((s) => s.open)[3]; A.v.x = S.x; A.v.y = S.y; A.v.k = 40; A.v.clampView(); A.setSpeed(5); });
  await run("fight close up", () => { const A = DCG.UI.A, c = A.w.W.cos.find((q) => q.tgt && q.n > 3); A.v.x = c.x; A.v.y = c.y; A.v.k = 620; A.v.clampView(); A.setSpeed(1); });
  await run("briefing open", () => { const A = DCG.UI.A, w = A.w; const f = w.W.fl.find((q) => q.s === "B" && (q.st === "plan" || q.st === "prep") && !DCG.SUPPORT[q.tk]); if (f) DCG.UI.brief(f); });
  console.log(err.length ? "ERRORS " + err.slice(0, 4).join(" | ") : "no errors"); await b.close();
})();
