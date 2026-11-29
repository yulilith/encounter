/* Path wear (SPEC.md section 6). Every saved walk is laid onto a coarse grid, and each cell's wear
   fades with a half-life, so the ground grows back. Wear is drawn as texture, never as a number:
   flattened grass where a few have walked, a dotted path where more have, a pale solid path with
   a little gravel where many have. It reads only the shared walks: the same for everyone. */
import { getStroke } from "perfect-freehand";
import { createNoise2D } from "simplex-noise";
import {
  INK, WEAR_CELL, WEAR_DOT_OPACITY, WEAR_GRASS_OPACITY, WEAR_HALF_LIFE_MS, WEAR_HIGH, WEAR_LOW, WEAR_MEDIUM, WEAR_NEIGHBOUR,
  WEAR_PATH_OPACITY, WEAR_PATH_WIDTH, WEAR_REFRESH_MS, WORLD_H, WORLD_SEED, WORLD_W, WORLD_WRAPS,
} from "../config";
import { wrapX, wrapY } from "../engine/math";
import { S } from "../engine/state";
import { shared, type Walk } from "../shared/store";
import { seeded } from "../world/random";

type Cell = { w: number; sx: number; sy: number; n: number; dx: number; dy: number; gx: number; gy: number };
type Solid = { path: Path2D; cx: number; cy: number; r: number };

const noise = createNoise2D(seeded(WORLD_SEED + "/wear"));
const mod = (v: number, P: number) => (WORLD_WRAPS ? ((v % P) + P) % P : v);
const cellOf = (x: number, y: number) => [Math.floor(mod(x, WORLD_W) / WEAR_CELL), Math.floor(mod(y, WORLD_H) / WEAR_CELL)];
const key = (gx: number, gy: number) => gx + "," + gy;

let grass: number[] = []; // x, y, dx, dy
let dots: number[] = []; // x, y, r
let solids: Solid[] = [];
let builtVersion = -1, builtAt = 0;

/** How worn each cell is right now. Exported so it can be checked. */
export function wearGrid(walks: Walk[], now: number): Map<string, Cell> {
  const grid = new Map<string, Cell>();
  for (const walk of walks) {
    const weight = Math.pow(0.5, Math.max(0, now - walk.at) / WEAR_HALF_LIFE_MS);
    if (weight < 0.02) continue;
    /* Each walk wears a cell once, however much it wandered inside it. */
    const mine = new Map<string, { m: number; sx: number; sy: number; n: number; dx: number; dy: number; gx: number; gy: number }>();
    for (let i = 1; i < walk.pts.length; i++) {
      const [ax, ay] = walk.pts[i - 1], [bx, by] = walk.pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      if (len > WORLD_W / 2) continue; // not a real step
      const ux = len ? (bx - ax) / len : 0, uy = len ? (by - ay) / len : 0;
      for (let t = 0; t <= len; t += WEAR_CELL / 2) {
        const x = ax + ux * t, y = ay + uy * t, [gx, gy] = cellOf(x, y);
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const k = key(gx + ox, gy + oy), centre = !ox && !oy;
          let c = mine.get(k);
          if (!c) mine.set(k, c = { m: 0, sx: 0, sy: 0, n: 0, dx: 0, dy: 0, gx: gx + ox, gy: gy + oy });
          c.m = Math.max(c.m, centre ? 1 : WEAR_NEIGHBOUR);
          if (centre) { c.sx += mod(x, WORLD_W); c.sy += mod(y, WORLD_H); c.n++; }
          const same = c.dx * ux + c.dy * uy >= 0 ? 1 : -1; // a path has no forward or back
          c.dx += ux * same; c.dy += uy * same;
        }
      }
    }
    for (const [k, c] of mine) {
      let g = grid.get(k);
      if (!g) grid.set(k, g = { w: 0, sx: 0, sy: 0, n: 0, dx: 0, dy: 0, gx: c.gx, gy: c.gy });
      g.w += c.m * weight; g.sx += c.sx; g.sy += c.sy; g.n += c.n;
      const same = g.dx * c.dx + g.dy * c.dy >= 0 ? 1 : -1;
      g.dx += c.dx * same; g.dy += c.dy * same;
    }
  }
  return grid;
}

function rebuild() {
  const now = Date.now(), grid = wearGrid(shared.walks, now);
  grass = []; dots = []; solids = [];
  for (const c of grid.values()) {
    if (c.w < WEAR_LOW) continue;
    const x = c.n ? c.sx / c.n : (c.gx + 0.5) * WEAR_CELL, y = c.n ? c.sy / c.n : (c.gy + 0.5) * WEAR_CELL;
    const dl = Math.hypot(c.dx, c.dy) || 1, ux = c.dx / dl, uy = c.dy / dl;
    const rnd = seeded(WORLD_SEED + "/wear/" + c.gx + "," + c.gy);
    if (c.w < WEAR_MEDIUM) {
      /* Flattened grass: a few short strokes lying the way people walked */
      const blades = 2 + Math.round(((c.w - WEAR_LOW) / (WEAR_MEDIUM - WEAR_LOW)) * 2);
      for (let i = 0; i < blades; i++) {
        const along = (rnd() - 0.5) * WEAR_CELL * 0.9, across = (rnd() - 0.5) * WEAR_CELL * 0.7;
        const bx = x + ux * along - uy * across, by = y + uy * along + ux * across;
        const lean = noise(bx / 300, by / 300) * 0.6, len = 14 + rnd() * 14;
        const cs = Math.cos(lean), sn = Math.sin(lean);
        grass.push(bx, by, (ux * cs - uy * sn) * len, (uy * cs + ux * sn) * len);
      }
    } else if (c.w < WEAR_HIGH) {
      /* A dotted path */
      for (const along of [-WEAR_CELL / 4, WEAR_CELL / 4]) {
        const across = (rnd() - 0.5) * 12;
        dots.push(x + ux * along - uy * across, y + uy * along + ux * across, 3 + rnd() * 1.5);
      }
    } else {
      /* A little gravel beside the solid path */
      for (let i = 0; i < 3; i++) {
        const along = (rnd() - 0.5) * WEAR_CELL, across = (rnd() < 0.5 ? -1 : 1) * (WEAR_PATH_WIDTH * 0.55 + rnd() * 12);
        dots.push(x + ux * along - uy * across, y + uy * along + ux * across, 1.2 + rnd() * 1.6);
      }
    }
  }
  /* The solid path itself: a freehand stroke along each walk, wherever the ground under it is worn through */
  for (const walk of shared.walks) {
    let run: number[][] = [];
    const flush = () => {
      if (run.length > 1) {
        const outline = getStroke(run, { size: WEAR_PATH_WIDTH, thinning: 0.35, smoothing: 0.7, streamline: 0.5, simulatePressure: false, last: true });
        if (outline.length > 2) {
          const path = new Path2D();
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          path.moveTo(outline[0][0], outline[0][1]);
          for (let i = 1; i < outline.length; i++) {
            const [ax, ay] = outline[i], [bx, by] = outline[(i + 1) % outline.length];
            path.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
            x0 = Math.min(x0, ax); y0 = Math.min(y0, ay); x1 = Math.max(x1, ax); y1 = Math.max(y1, ay);
          }
          path.closePath();
          solids.push({ path, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2 });
        }
      }
      run = [];
    };
    walk.pts.forEach(([x, y], i) => {
      const [gx, gy] = cellOf(x, y), worn = (grid.get(key(gx, gy))?.w ?? 0) >= WEAR_HIGH;
      if (worn) run.push([x, y, 0.5 + 0.2 * Math.sin(i * 1.3)]); else flush();
    });
    flush();
  }
  builtVersion = shared.version; builtAt = now;
}

export function drawWear(ctx: CanvasRenderingContext2D, z: number, a: number) {
  if (builtVersion !== shared.version || Date.now() - builtAt > WEAR_REFRESH_MS) rebuild();
  const { W, H, cam } = S, M = 40;

  ctx.fillStyle = `rgba(252, 250, 243, ${WEAR_PATH_OPACITY * a})`;
  for (const s of solids) {
    const dx = wrapX(s.cx - cam.x), dy = wrapY(s.cy - cam.y), r = s.r * z;
    if (Math.abs(dx) * z > W / 2 + r || Math.abs(dy) * z > H / 2 + r) continue;
    ctx.save();
    ctx.translate(W / 2 + (dx - s.cx) * z, H / 2 + (dy - s.cy) * z); ctx.scale(z, z);
    ctx.fill(s.path);
    ctx.restore();
  }

  ctx.strokeStyle = `rgba(${INK}, ${WEAR_GRASS_OPACITY * a})`; ctx.lineWidth = 1.2; ctx.setLineDash([]);
  ctx.beginPath();
  for (let i = 0; i < grass.length; i += 4) {
    const x = W / 2 + wrapX(grass[i] - cam.x) * z, y = H / 2 + wrapY(grass[i + 1] - cam.y) * z;
    if (x < -M || x > W + M || y < -M || y > H + M) continue;
    ctx.moveTo(x, y); ctx.lineTo(x + grass[i + 2] * z, y + grass[i + 3] * z);
  }
  ctx.stroke();

  ctx.fillStyle = `rgba(${INK}, ${WEAR_DOT_OPACITY * a})`;
  ctx.beginPath();
  for (let i = 0; i < dots.length; i += 3) {
    const x = W / 2 + wrapX(dots[i] - cam.x) * z, y = H / 2 + wrapY(dots[i + 1] - cam.y) * z;
    if (x < -M || x > W + M || y < -M || y > H + M) continue;
    ctx.moveTo(x + dots[i + 2] * z, y); ctx.arc(x, y, dots[i + 2] * z, 0, Math.PI * 2);
  }
  ctx.fill();
}
