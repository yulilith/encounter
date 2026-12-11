/* How another person is drawn: one small soft blob, printed like the plants are. It is a ring of ink specks in one
   bright ink, dense at its rim and thin in the middle, so that the words of a page can be read through it.
   One person is one blob. It is not a figure and it has no face or name. Its ink is picked at random on each visit, so
   a blob never says who it is. Where two people are close, their blobs lie over one another.
   (Lilith chose this look, "grain", and the bright inks, on 11 December 2026, over a solid photocopy and a dot screen.)

   The grain is made by an SVG filter, not by the plants' WebGL pass, because a blob is also drawn on ordinary web pages.
   This file has no framework in it, because two things draw from it: the places page (React, in kit.tsx) and the
   script the extension runs on ordinary web pages (plain DOM, in src/extension/near.ts). */
import { BLOB_GRAIN, BLOB_GRAIN_SMALL, BLOB_RADIUS, BLOB_SOFT, BLOB_TONE, BLOB_UNEVEN } from "../config";

/** The ink of each kind of blob, taken from the garden's colour sets. Each reads on a white page and on the dark wall. */
export const BLOBS: string[] = [
  "#ff2f92", // pink
  "#2f6fed", // blue
  "#8a63ff", // violet
  "#1fb357", // green
  "#f2311d", // red
  "#ffb020", // amber
];
/** Which blob stands for a plant's owner: always the same one, so the blob by a kept passage, the blob reading a page and
    the blob on a plant are one person. (There are only a few inks, so two people can share one.) */
export const blobFor = (id: string) => { let h = 2166136261; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) >>> 7) % BLOBS.length; };
export const blobNo = (i: number) => ((Math.round(i) % BLOBS.length) + BLOBS.length) % BLOBS.length;
/** The one colour that stands for a blob where there is only room for a colour (the glow of a window with someone inside). */
export const blobTint = (i: number) => BLOBS[blobNo(i)];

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

/** What a blob's outline is filled with before it is printed: how much ink there is, from the middle out to the rim. */
export const BLOB_FILL = "url(#enc-blob-tone)";
/** The name of the print of blob `i`. `small` is for a blob drawn much smaller than usual (inside a window on the wall):
    its specks are made larger, so they don't vanish. `blobDefs` must be somewhere in the same document (or the same shadow tree). */
export const blobFilter = (i: number, small = false) => `url(#enc-blob-${small ? "s-" : ""}${blobNo(i)})`;
/** Takes one colour channel of a noise as how much there is of it. */
const amount = (from: string, to: string) => `<feColorMatrix in="${from}" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="${to}"/>`;
/** One print. The outline, soft at its edge, says how much ink there is; fine noise is taken away from that and the
    result cut hard, so each speck is wholly there or not; slower noise makes some parts heavier than others. */
function print(id: string, ink: string, seed: number, grain: number) {
  return `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">`
    + `<feGaussianBlur in="SourceAlpha" stdDeviation="${BLOB_SOFT}" result="tone"/>`
    + `<feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="2" seed="${3 + seed}" result="n"/>${amount("n", "fine")}`
    + `<feTurbulence type="fractalNoise" baseFrequency="${BLOB_UNEVEN}" numOctaves="2" seed="${11 + seed}" result="m"/>${amount("m", "slow")}`
    + `<feComposite in="tone" in2="fine" operator="arithmetic" k2="1" k3="-1.5" k4=".72" result="a"/>`
    + `<feComposite in="a" in2="slow" operator="arithmetic" k2="1" k3=".5" k4="-.25"/>`
    + `<feComponentTransfer><feFuncA type="linear" slope="16" intercept="-7.5"/></feComponentTransfer>`
    + `<feComposite in2="tone" operator="in" result="specks"/>`
    + `<feFlood flood-color="${ink}"/><feComposite in2="specks" operator="in"/></filter>`;
}
/** The prints, as SVG markup to put inside one <defs>. */
export function blobDefs() {
  const [mid, body, rim, lip] = BLOB_TONE;
  return `<radialGradient id="enc-blob-tone"><stop offset="0" stop-color="#fff" stop-opacity="${mid}"/><stop offset=".6" stop-color="#fff" stop-opacity="${body}"/><stop offset=".92" stop-color="#fff" stop-opacity="${rim}"/><stop offset="1" stop-color="#fff" stop-opacity="${lip}"/></radialGradient>`
    + BLOBS.map((ink, i) => print(`enc-blob-${i}`, ink, i, BLOB_GRAIN) + print(`enc-blob-s-${i}`, ink, i, BLOB_GRAIN * BLOB_GRAIN_SMALL)).join("");
}
/** A whole blob as SVG markup, for where there is no React. */
export function blobMarkup(i: number) {
  return `<g class="blob"><path class="body" d="${blobPath(i)}" fill="${BLOB_FILL}" filter="${blobFilter(i)}"/></g>`;
}
/** The slow breathing of a blob: it turns a little and swells a little, about its own middle. */
export const BLOB_CSS = `
.blob .body { transform-origin: 0 0; animation: enc-blob 9s ease-in-out infinite alternate; }
@keyframes enc-blob { from { transform: rotate(-12deg) scale(.95, 1.03); } to { transform: rotate(12deg) scale(1.05, .97); } }
@media (prefers-reduced-motion: reduce) { .blob .body { animation: none; } }
`;
