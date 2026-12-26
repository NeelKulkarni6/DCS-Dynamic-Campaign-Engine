// Minimal zip writer. A DCS mission (.miz) is a zip file.
(function (G) {
  "use strict";
  const TB = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TB[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  G.deflate = async (b) => { if (typeof CompressionStream === "undefined") return null; return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); };
  G.inflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  // files: [[name, text or bytes], ...]  gives the bytes of the zip
  G.zip = async function (files) {
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0; const put = (a) => { parts.push(a); off += a.length; }, u16 = (n) => [n & 255, (n >> 8) & 255], u32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    for (const [name, data] of files) { const n = enc.encode(name), raw = typeof data === "string" ? enc.encode(data) : data, z = raw.length > 60 && !/\.(png|jpg|jpeg|ogg)$/i.test(name) ? await G.deflate(raw) : null, use = z && z.length < raw.length ? z : raw, h = [...u16(20), ...u16(0x800), ...u16(use === z ? 8 : 0), ...u16(0), ...u16(0x5a21), ...u32(crc(raw)), ...u32(use.length), ...u32(raw.length), ...u16(n.length), ...u16(0)], at = off; put(new Uint8Array([0x50, 0x4b, 3, 4, ...h])); put(n); put(use); dir.push([n, h, at]); }
    const start = off; for (const [n, h, at] of dir) { put(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...h, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(at)])); put(n); } const size = off - start; put(new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(dir.length), ...u16(dir.length), ...u32(size), ...u32(start), 0, 0])); const o = new Uint8Array(off); let p = 0; for (const a of parts) { o.set(a, p); p += a.length; } return o;
  };
})(globalThis.DCG);
