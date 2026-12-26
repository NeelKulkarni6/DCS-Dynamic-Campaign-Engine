// Packs app/ into fewer files for the web page: one script, one style sheet with the fonts inside. node tools/web_build.cjs <folder>
const fs = require("fs"), path = require("path"), app = path.join(__dirname, "../app"), out = process.argv[2] || "/tmp/web"; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
let html = fs.readFileSync(path.join(app, "index.html"), "utf8"); const js = [...html.matchAll(/<script src="([^"]+)"><\/script>\n?/g)].map((m) => m[1]);
fs.writeFileSync(path.join(out, "war.js"), js.map((f) => "/* " + f + " */\n" + fs.readFileSync(path.join(app, f), "utf8")).join("\n;\n"));
fs.writeFileSync(path.join(out, "war.css"), fs.readFileSync(path.join(app, "css/app.css"), "utf8").replace(/url\(\.\.\/fonts\/([^)]+)\)/g, (_, f) => "url(data:font/woff2;base64," + fs.readFileSync(path.join(app, "fonts", f)).toString("base64") + ")").replace(/url\(\.\.\//g, "url("));
let first = true; html = html.replace(/<script src="[^"]+"><\/script>\n?/g, () => (first ? ((first = false), '<script src="war.js"></script>\n') : "")).replace("css/app.css", "war.css"); fs.writeFileSync(path.join(out, "index.html"), html);
for (const d of ["img", "flags", "data"]) fs.cpSync(path.join(app, d), path.join(out, d), { recursive: true }); console.log(js.length + " scripts in one file", fs.readdirSync(out).join(" "));
