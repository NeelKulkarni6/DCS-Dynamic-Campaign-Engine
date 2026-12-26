// Turns the campaign positions (bases, sites, SAM places) into app/js/maps.js. Run: node tools/make_maps_js.cjs
const fs = require("fs"), path = require("path");
global.window = global;
(0, eval)(fs.readFileSync("/home/claude/v2/maps.js", "utf8").replace(/^const MAPS/, "MAPS"));
const SHORT = JSON.parse(fs.readFileSync("/home/claude/v2/pack_data.py", "utf8").match(/SHORT=(\{.*\})/)[1]);
const FULL = {}; for (const k in SHORT) FULL[SHORT[k]] = k;
const EXTRA = {
  Syria: { title: "Syria", front: "Idlib front", sub: "Northern Syria and the Turkish border", ally: ["us", "nato", "tr"], sea: [238, 176] },
  Caucasus: { title: "Caucasus", front: "Inguri front", sub: "Georgia and the Black Sea coast", ally: ["us", "nato", "ge"], sea: [138, 128] },
  PersianGulf: { title: "Persian Gulf", front: "Musandam front", sub: "The Emirates and the Strait of Hormuz", ally: ["us", "nato", "ae"], sea: [232, 104] },
  SinaiMap: { title: "Sinai", front: "Canal front", sub: "From the Negev to the Nile", ally: ["us", "nato", "il"], sea: [108, 52] },
  Iraq: { title: "Iraq", front: "Euphrates front", sub: "Al Anbar to Baghdad", ally: ["us", "nato", "gb"], sea: [566, 418] },
  Kola: { title: "Kola", front: "Salla front", sub: "Lapland and the Kola peninsula", ally: ["us", "nato", "fi"], sea: [336, 62] },
  GermanyCW: { title: "Cold War Germany", front: "Fulda front", sub: "The inner German border", ally: ["us", "nato", "de"], sea: [352, 58] },
};
const CV = { "CVN-71": "USS Theodore Roosevelt", "CVN-72": "USS Abraham Lincoln", "CVN-73": "USS George Washington", "CVN-74": "USS John C. Stennis", "CVN-75": "USS Harry S. Truman" };
let out = "// Bases, strategic sites and SAM places of every campaign map. Positions are nautical miles from the top left corner of the map picture.\n// Made by tools/make_maps_js.cjs. base: [name, x, y, runway heading, runway length m, parking, UHF, VHF, TACAN], the first base is the headquarters.\n(function (G) {\n  G.MAPS = {\n";
for (const m in MAPS) {
  const M = MAPS[m], X = EXTRA[m];
  for (const s of "BR") for (const b of M[s].b) { global.MAPDATA = global.MAPDATA || {}; }
  require(path.join(__dirname, "../app/data/" + m + ".js"));
  const af = MAPDATA[m].af, full = {}; for (const s of "BR") for (const b of M[s].b) { const f = FULL[b[0]] || b[0]; if (!af[f]) throw Error(m + " " + b[0] + " missing " + Object.keys(af)); full[b[0]] = f; }
  out += "    " + m + ": " + JSON.stringify({ ...X, red: M.red, cvn: M.cvn, cvname: CV[M.cvn] || "", w: M.w, h: M.h, f: M.f, c: M.c, full, B: M.B, R: M.R }) + ",\n";
}
out += "  };\n})(globalThis.DCG);\n";
fs.writeFileSync(path.join(__dirname, "../app/js/maps.js"), out); console.log(out.length);
