/* Faint topography lines over the colour field, behind the pages. The ground is shaped by the pages, not by chance:
   every found page is a summit, and the further along its path a page lies, the higher it stands, so more lines ring it.
   The page you stepped off is the low home ground in the middle. A little made-up roughness keeps the lines from
   looking machine-drawn. The lines belong to the world, not the screen: they stay put as you walk over them. */
import { createNoise2D } from "simplex-noise";
import {
  CONTOUR_CELL_PX, CONTOUR_HILL_SPREAD, CONTOUR_HOME_HEIGHT, CONTOUR_INTERVAL, CONTOUR_OPACITY, CONTOUR_PATCHY,
  CONTOUR_ROUGH, CONTOUR_TERRAIN_HEIGHT, CONTOUR_TERRAIN_SCALE, CONTOUR_WIDTH, INK, PAGE_SCALE_OUT,
} from "../config";
import { CARDS, S } from "../engine/state";
import { seeded } from "../world/random";
import { hillOf } from "../engine/kept";

const noise = createNoise2D(seeded("contours")), fade = createNoise2D(seeded("contour-fade"));
let field = new Float32Array(0);
const SHADES = 4;

/* `at` and `ground` say whose ground this is: the field's by default. With `pages` false no page shapes the lines (your home space). */
export function drawContours(g: CanvasRenderingContext2D, z: number, alpha: number, at: { x: number; y: number } = S.cam, ground: { x: number; y: number } = S.ground, pages = true) {
  const { W, H } = S, cam = at;
  const s = CONTOUR_CELL_PX, cols = Math.ceil(W / s) + 1, rows = Math.ceil(H / s) + 1;
  if (field.length !== cols * rows) field = new Float32Array(cols * rows);
  /* A hill is as wide as a page and a bit more, so its lines show around the page's edges. */
  const sx = W * PAGE_SCALE_OUT * CONTOUR_HILL_SPREAD, sy = H * PAGE_SCALE_OUT * CONTOUR_HILL_SPREAD;
  const halfW = W / z / 2 + sx * 3, halfH = H / z / 2 + sy * 3;
  const hills: number[] = pages ? [0, 0, S.homeHill ?? CONTOUR_HOME_HEIGHT] : [];
  if (pages) for (const c of CARDS) if (c.dir && !c.empty && Math.abs(c.x - cam.x) < halfW && Math.abs(c.y - cam.y) < halfH) hills.push(c.x, c.y, hillOf(c));
  const kx = 1 / (2 * sx * sx), ky = 1 / (2 * sy * sy), T = CONTOUR_TERRAIN_SCALE;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = cam.x + (i * s - W / 2) / z, y = cam.y + (j * s - H / 2) / z;
    /* The made-up ground is read where this spot lay in the first world of the session, so it never changes shape. */
    const gx = x + ground.x, gy = y + ground.y;
    let h = noise(gx / T, gy / T) * CONTOUR_TERRAIN_HEIGHT + noise(gx / T * 2.3 + 40, gy / T * 2.3) * CONTOUR_TERRAIN_HEIGHT * 0.36 + noise(gx / T * 9 - 17, gy / T * 9 + 5) * CONTOUR_ROUGH;
    for (let n = 0; n < hills.length; n += 3) { const dx = x - hills[n], dy = y - hills[n + 1]; h += hills[n + 2] * Math.exp(-(dx * dx * kx + dy * dy * ky)); }
    field[j * cols + i] = h / CONTOUR_INTERVAL;
  }
  /* One line wherever the ground crosses a whole number of intervals (marching squares, a cell at a time).
     Each stretch of line is drawn in one of a few strengths, chosen by where it is, so lines thin out and
     come back the way they do on a drawn map. */
  const paths = Array.from({ length: SHADES }, () => new Path2D());
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = field[j * cols + i], b = field[j * cols + i + 1], c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
    const lo = Math.ceil(Math.min(a, b, c, d)), hi = Math.floor(Math.max(a, b, c, d));
    if (lo > hi) continue;
    const wx = cam.x + ((i + 0.5) * s - W / 2) / z + ground.x, wy = cam.y + ((j + 0.5) * s - H / 2) / z + ground.y;
    for (let L = lo; L <= hi; L++) {
      const pts: number[] = [];
      if ((a < L) !== (b < L)) pts.push((i + (L - a) / (b - a)) * s, j * s);
      if ((b < L) !== (c < L)) pts.push((i + 1) * s, (j + (L - b) / (c - b)) * s);
      if ((d < L) !== (c < L)) pts.push((i + (L - d) / (c - d)) * s, (j + 1) * s);
      if ((a < L) !== (d < L)) pts.push(i * s, (j + (L - a) / (d - a)) * s);
      /* Each line has its own pattern of strong and faint stretches. */
      const t = (fade(wx / 900 + L * 7.3, wy / 900 - L * 3.1) + 1) / 2;
      const p = paths[Math.min(SHADES - 1, Math.floor(t * SHADES))];
      for (let q = 0; q + 3 < pts.length; q += 4) { p.moveTo(pts[q], pts[q + 1]); p.lineTo(pts[q + 2], pts[q + 3]); }
    }
  }
  g.lineWidth = CONTOUR_WIDTH;
  paths.forEach((p, n) => { g.strokeStyle = `rgba(${INK}, ${CONTOUR_OPACITY * alpha * (1 - CONTOUR_PATCHY * (1 - n / (SHADES - 1)))})`; g.stroke(p); });
  /* Behind the pages: no line is left under a page, even one that is still faint. */
  const pw = W * PAGE_SCALE_OUT * z, ph = H * PAGE_SCALE_OUT * z;
  if (pages) for (const c of CARDS) if (c.dir && c.vis && !c.empty) g.clearRect(W / 2 + (c.sx - cam.x) * z - pw / 2, H / 2 + (c.sy - cam.y) * z - ph / 2, pw, ph);
}
