// Draws the app icon (black tile, four blue bars) as PNG files; run with: node make-icon.js
const zlib = require("zlib"), fs = require("fs");
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]), sum = Buffer.alloc(4); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
function icon(size) {
  const bars = [0.42, 0.7, 0.3, 0.55], w = 0.1, gap = 0.04, left = 0.5 - (bars.length * w + (bars.length - 1) * gap) / 2, base = 0.72; // kept inside the middle 60% so Android's round mask never clips it
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = Math.floor((u - left) / (w + gap)), inBar = i >= 0 && i < bars.length && u - left - i * (w + gap) < w && v < base && v > base - bars[i] * 0.6;
    raw.set(inBar ? [10, 132, 255] : [0, 0, 0], y * (size * 3 + 1) + 1 + x * 3);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
for (const s of [180, 512]) fs.writeFileSync(`icon-${s}.png`, icon(s));
