// Opens the app in Chrome and takes pictures. node test/shot.cjs jobs.json   job: { n: name, w, h, js: [steps], wait }
const { chromium } = require("/opt/node22/lib/node_modules/playwright"); const fs = require("fs"), path = require("path");
(async () => {
  const J = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: [...(J.page && J.page.nofile ? [] : ["--allow-file-access-from-files"]), "--no-sandbox", "--enable-unsafe-swiftshader"] });
  const o = J.page || {}, p = await b.newPage({ viewport: { width: o.w || 1600, height: o.h || 900 }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.touch }); const err = []; p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") err.push(m.type() + ": " + m.text().slice(0, 300)); }); p.on("pageerror", (e) => err.push("PAGE " + (e.stack || e.message).slice(0, 700)));
  await p.goto(o.url || "file://" + path.join(__dirname, "../app/index.html")); await p.waitForTimeout(600);
  for (const j of J.jobs) { if (j.size) await p.setViewportSize({ width: j.size[0], height: j.size[1] }); for (const s of j.js || []) { try { const r = await p.evaluate(s); if (r !== undefined && r !== null && j.log) console.log(j.n, JSON.stringify(r).slice(0, 1500)); } catch (e) { console.log("JS", s.slice(0, 80), String(e.message).slice(0, 400)); } } await p.waitForTimeout(j.wait ?? 500); if (j.n && !j.nopic) await p.screenshot({ path: "/tmp/s_" + j.n + ".png", ...(j.clip ? { clip: j.clip } : {}) }); }
  console.log(err.length ? "ERRORS\n" + [...new Set(err)].slice(0, 12).join("\n") : "no errors"); await b.close();
})();
