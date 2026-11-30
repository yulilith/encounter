/* Draws the extension's toolbar icon (a blue ink ring on the pale ground) at each size Chrome asks for.
   Run once: node scripts/make-icons.mjs. No libraries: it writes the PNG bytes itself. */
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const head = Buffer.alloc(8); head.writeUInt32BE(data.length); head.write(type, 4);
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), data])));
  return Buffer.concat([head, data, tail]);
};

function icon(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1)), c = size / 2, S = 4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    /* Supersampled: the share of the pixel inside the ground disc, and inside the ink ring and its dot. */
    let ground = 0, ink = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const dx = x + (i + 0.5) / S - c, dy = y + (j + 0.5) / S - c, d = Math.hypot(dx, dy) / c;
      if (d < 0.96) ground++;
      if ((d > 0.5 && d < 0.66) || Math.hypot(dx - c * 0.58 * 0.71, dy + c * 0.58 * 0.71) / c < 0.2) ink++;
    }
    const g = ground / (S * S), k = ink / (S * S), o = y * (size * 4 + 1) + 1 + x * 4;
    raw[o] = 238 + (35 - 238) * k; raw[o + 1] = 236 + (53 - 236) * k; raw[o + 2] = 232 + (143 - 232) * k; raw[o + 3] = 255 * g;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

mkdirSync("extension/icons", { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(`extension/icons/${s}.png`, icon(s));
