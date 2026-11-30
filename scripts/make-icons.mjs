/* Draws the extension's toolbar icon at each size Chrome asks for: one soft blob with no edge, the pale colour of the
   field's ground, with a little of two of the field's colours in it (lilac on one side, a trace of yellow above), on nothing.
   Run: node scripts/make-icons.mjs [folder]. No libraries: it writes the PNG bytes itself. */
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

/* ---------- What to tune ---------- */
/* What the blob is coloured with, and where each colour lies in it (-1 to 1 across the icon). Mostly the ground, a little
   darker than in the field so it shows on a white toolbar; the two colours are from DIRECTION_COLOURS (src/config.ts). */
const GROUND = [206, 202, 195];
const COLOURS = [
  { rgb: GROUND, at: [-0.3, 0.2] },
  { rgb: GROUND, at: [0.0, 0.4] },
  { rgb: [200, 166, 255], at: [0.4, -0.2] }, // lilac
  { rgb: [255, 214, 100], at: [-0.05, -0.5] }, // yellow
];
const MUTE = 0.22; // how far the colours are pulled toward grey: 0 is the full colour, 1 is grey. The field uses 0.45
const COLOUR_SPREAD = 0.36; // how far each colour reaches into the others: higher blends them more
const CORE = { light: [255, 252, 246], strength: 0.28, spread: 0.26 }; // the pale middle, like the page you stand on
/* The shape: a few soft lobes that run together, so it is a blob and not a disc. Centre, and how wide. */
const LOBES = [[-0.2, 0.1, 0.42], [0.26, -0.2, 0.36], [0.1, 0.3, 0.3]];
const FILL = 1.26; // how much of the icon the blob takes up
const LIMIT = [0.8, 1]; // the blob fades out completely between these distances from the middle (1 is the icon's side), so its edge is never cut off
const EDGE = [0.3, 0.86]; // where the blob starts to show and where it is solid, in lobe strength: further apart is blurrier
const GRAIN = 0.05; // grain on the large icon only, as in the field; 0 is none
const GRAIN_FROM = 96; // sizes below this get no grain, where it would only look like dirt

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const head = Buffer.alloc(8); head.writeUInt32BE(data.length); head.write(type, 4);
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), data])));
  return Buffer.concat([head, data, tail]);
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bell = (dx, dy, r) => Math.exp(-(dx * dx + dy * dy) / (2 * r * r));
const muted = COLOURS.map(({ rgb, at }) => { const grey = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]; return { at, rgb: rgb.map(v => v + (grey - v) * MUTE) }; });

/** The colour and how solid the blob is at one point, with x and y from -1 to 1. */
function at(x, y) {
  let shape = 0;
  for (const [cx, cy, r] of LOBES) shape += bell(x - cx, y - cy, r);
  let r = 0, g = 0, b = 0, sum = 0;
  for (const c of muted) { const w = bell(x - c.at[0], y - c.at[1], COLOUR_SPREAD); r += c.rgb[0] * w; g += c.rgb[1] * w; b += c.rgb[2] * w; sum += w; }
  const core = CORE.strength * bell(x, y, CORE.spread);
  return [(r / sum) * (1 - core) + CORE.light[0] * core, (g / sum) * (1 - core) + CORE.light[1] * core, (b / sum) * (1 - core) + CORE.light[2] * core, smooth(EDGE[0], EDGE[1], shape)];
}

function icon(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1)), S = 3;
  let seed = 20261130;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    /* Each pixel is the average of a few points inside it, so the smallest sizes stay smooth. */
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = ((x + (i + 0.5) / S) / size) * 2 - 1, v = ((y + (j + 0.5) / S) / size) * 2 - 1;
      const p = at(u / FILL, v / FILL);
      p[3] *= 1 - smooth(LIMIT[0], LIMIT[1], Math.hypot(u, v));
      r += p[0] * p[3]; g += p[1] * p[3]; b += p[2] * p[3]; a += p[3];
    }
    const o = y * (size * 4 + 1) + 1 + x * 4, speck = size >= GRAIN_FROM ? 1 + (rnd() + rnd() - 1) * GRAIN : 1;
    const put = v => Math.max(0, Math.min(255, Math.round((a ? v / a : 0) * speck)));
    raw[o] = put(r); raw[o + 1] = put(g); raw[o + 2] = put(b); raw[o + 3] = Math.round(255 * a / (S * S));
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const out = process.argv[2] ?? "extension/icons";
mkdirSync(out, { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(`${out}/${s}.png`, icon(s));
