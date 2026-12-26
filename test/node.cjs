// Loads the engine without a browser. Used by every test.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), app = path.join(__dirname, "../app");
global.window = globalThis;
const FILES = ["util", "config", "units", "maps", "terrain", "names", "front", "world", "ground", "sam", "air", "pilot", "eco", "hq", "news", "sim", "cheats", "career", "ops", "route", "plan", "miz"];
for (const f of FILES) { const p = path.join(app, "js", f + ".js"); if (fs.existsSync(p)) require(p); }
const G = globalThis.DCG; G.STRICT = !process.env.LOOSE; // in tests every mistake stops the run
G.loadData = async (n) => { require(path.join(app, "data", n + ".js")); };
G.pixels = async (uri) => { // small PNG reader: 8 bit gray, palette or RGB, no interlace
  const b = Buffer.from(uri.split(",")[1], "base64"); let i = 8, w, h, bd, ct, pal, id = [];
  while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString("latin1", i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n); if (t === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; } else if (t === "PLTE") pal = d; else if (t === "IDAT") id.push(d); i += 12 + n; }
  const ch = { 0: 1, 2: 3, 3: 1, 6: 4 }[ct], raw = zlib.inflateSync(Buffer.concat(id)), bpp = Math.max(1, (ch * bd) >> 3), st = Math.ceil((w * ch * bd) / 8), out = new Uint8Array(w * h); let prev = new Uint8Array(st), p = 0;
  for (let y = 0; y < h; y++) { const f = raw[p++], cur = new Uint8Array(raw.subarray(p, p + st)); p += st;
    for (let x = 0; x < st; x++) { const a = x >= bpp ? cur[x - bpp] : 0, u = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = 0; if (f === 1) v = a; else if (f === 2) v = u; else if (f === 3) v = (a + u) >> 1; else if (f === 4) { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); v = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } cur[x] = (cur[x] + v) & 255; }
    for (let x = 0; x < w; x++) { let v; if (bd === 8) v = cur[x * ch]; else { const s = x * bd; v = (cur[s >> 3] >> (8 - bd - (s & 7))) & ((1 << bd) - 1); } out[y * w + x] = ct === 3 ? pal[v * 3] : v; } prev = cur; }
  return { w, h, d: out, s: 1 };
};
module.exports = G;
