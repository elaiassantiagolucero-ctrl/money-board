// Draws the app icon (near-black tile, a stack of three orange cards) as PNG files; run with: node make-icon.js
const zlib = require("zlib"), fs = require("fs");
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]), sum = Buffer.alloc(4); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
const BG = [20, 12, 8];
// Rounded boxes as [left, top, right, bottom, corner, colour], back to front, in 0..1 of the tile. Kept inside the middle 60% so Android's round mask never clips them.
const BOXES = [
  [0.2, 0.217, 0.8, 0.567, 0.067, [125, 60, 26]],
  [0.2, 0.325, 0.8, 0.675, 0.067, [181, 85, 32]],
  [0.2, 0.433, 0.8, 0.783, 0.067, [245, 129, 47]],
  [0.283, 0.533, 0.408, 0.625, 0.017, BG] // the chip on the front card
];
const inBox = (u, v, [l, t, r, b, c]) => { const dx = Math.max(l + c - u, 0, u - (r - c)), dy = Math.max(t + c - v, 0, v - (b - c)); return dx * dx + dy * dy <= c * c; };
function icon(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1)), N = 4; // N x N samples per pixel, so edges come out smooth
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (x + (i + 0.5) / N) / size, v = (y + (j + 0.5) / N) / size;
      let col = BG; for (const b of BOXES) if (inBox(u, v, b)) col = b[5];
      col.forEach((c, k) => sum[k] += c);
    }
    raw.set(sum.map(s => Math.round(s / (N * N))), y * (size * 3 + 1) + 1 + x * 3);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
for (const s of [180, 512]) fs.writeFileSync(`icon-${s}.png`, icon(s));
