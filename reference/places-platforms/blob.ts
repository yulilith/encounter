/* How another person is drawn: one small soft blob, pale and see-through, a little deeper toward its edge.
   One person is one blob. It is not a figure and it has no face or name. Its tint is picked at random on each visit, so
   a blob never says who it is. Where two people are close, their blobs lie over one another.

   This file has no framework in it, because two things draw from it: the places page (React, in kit.tsx) and the
   script the extension runs on ordinary web pages (plain DOM, in src/extension/near.ts). */
import { BLOB_RADIUS } from "../config";

/** The tint of each kind of blob, and the deeper colour its edge fades to: [tint, edge]. */
export const BLOBS: [string, string][] = [
  ["#f7cfe0", "#e397bb"], // pink
  ["#d3dbf6", "#98a9e2"], // periwinkle
  ["#e0d0f8", "#b092e6"], // lilac
  ["#cdf1e2", "#84d3b2"], // mint
  ["#fcd9c6", "#f09d76"], // peach
  ["#f9efbd", "#e2c755"], // butter
];
export const blobNo = (i: number) => ((Math.round(i) % BLOBS.length) + BLOBS.length) % BLOBS.length;
/** The one colour that stands for a blob where there is only room for a colour (the glow of a window with someone inside). */
export const blobTint = (i: number) => BLOBS[blobNo(i)][1];

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const n1 = (v: number) => Math.round(v * 10) / 10;

/** A closed, smooth, slightly uneven round shape about (cx, cy). */
function petal(rand: () => number, cx: number, cy: number, r: number) {
  const N = 7, turn = rand() * Math.PI * 2;
  const pts = Array.from({ length: N }, (_, k) => {
    const a = turn + (k / N) * Math.PI * 2, rr = r * (0.8 + rand() * 0.36);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92];
  });
  const at = (k: number) => pts[(k + N) % N];
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let k = 0; k < N; k++) { // a smooth curve through every point (Catmull-Rom, written as cubic curves)
    const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    d += `C${n1(p1[0] + (p2[0] - p0[0]) / 6)} ${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)} ${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return d + "Z";
}

const made = new Map<number, string>();
/** The outline of blob number `i`, drawn about (0, 0) and about 2 × BLOB_RADIUS across. The same number always gives the same shape. */
export function blobPath(i: number) {
  const no = blobNo(i);
  if (!made.has(no)) made.set(no, petal(rng(977 + no * 131), 0, 0, BLOB_RADIUS));
  return made.get(no)!;
}

/** The name of the fill of blob `i`. `blobDefs` must be somewhere in the same document (or the same shadow tree). */
export const blobFill = (i: number) => `url(#enc-blob-${blobNo(i)})`;
/** The soft fills, as SVG markup to put inside one <defs>: nearly clear in the middle, denser and deeper toward the edge. */
export function blobDefs() {
  return BLOBS.map(([tint, edge], i) =>
    `<radialGradient id="enc-blob-${i}"><stop offset="0" stop-color="${tint}" stop-opacity=".28"/><stop offset=".62" stop-color="${tint}" stop-opacity=".46"/><stop offset=".9" stop-color="${edge}" stop-opacity=".6"/><stop offset="1" stop-color="${edge}" stop-opacity=".86"/></radialGradient>`).join("");
}
/** A whole blob as SVG markup, for where there is no React. */
export function blobMarkup(i: number) {
  return `<g class="blob"><path class="body" d="${blobPath(i)}" fill="${blobFill(i)}" stroke="${BLOBS[blobNo(i)][1]}" stroke-opacity=".5" stroke-width="1"/></g>`;
}
/** The slow breathing of a blob: it turns a little and swells a little, about its own middle. */
export const BLOB_CSS = `
.blob .body { transform-origin: 0 0; animation: enc-blob 9s ease-in-out infinite alternate; }
@keyframes enc-blob { from { transform: rotate(-12deg) scale(.95, 1.03); } to { transform: rotate(12deg) scale(1.05, .97); } }
@media (prefers-reduced-motion: reduce) { .blob .body { animation: none; } }
`;
