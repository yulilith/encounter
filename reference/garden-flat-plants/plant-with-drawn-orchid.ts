/* Plants. One person is one tree, and each passage they kept is one twig of it, the oldest lowest and the newest at the
   top. A twig pokes out of the foliage and ends where its words start, so what a tree holds can be read off it.

   This file works out a tree's shape and draws it roughly, as a "plate": solid things (trunk, twigs, buds, grass, words)
   in the red channel and a soft cloud where the foliage is in the green channel. ink.ts then prints the plate, which is
   where the leaves, the holes and the grain come from. The tree is after natochi.cv's (Lilith, 11 December 2026): a thin
   straight trunk, lumps of foliage up it, fine twigs with buds, grass and a few wild flowers at its foot.

   One of the shapes is not a tree but an orchid, in the same print: strap leaves at the foot, one thin arching spike, a
   flower for each kept passage (the oldest lowest) with its words beside it, and unopened buds toward the tip.

   A tree stands on (0, 0) and grows upward (negative y), in drawing units. The same person always gets the same tree:
   its shape comes from a seed made of their place's id. */
import { PLANT_BASE_H, PLANT_LABEL_GAP_PX, PLANT_LABEL_PX, PLANT_STEP, ORCHID_BASE_H, ORCHID_FLOWER, ORCHID_SPAN, ORCHID_STEP, COMPOSE_LEAN, COMPOSE_OFF_MAX, COMPOSE_OFF_MIN, PRINT_ORCHID_LINES } from "../config";

export const PLANTS = ["tall", "round", "tiered", "slender", "orchid"] as const;
export const plantNo = (i: number) => ((Math.round(i) % PLANTS.length) + PLANTS.length) % PLANTS.length;
export const LABEL_FONT = `500 ${PLANT_LABEL_PX}px "Helvetica Neue", Helvetica, Arial, sans-serif`;

type P = [number, number];
type Lump = { x: number; y: number; r: number; born: number };
type Limb = { a: P; b: P; w: number; born: number };
/** `pad` is how far past its tip a twig's own things reach (an orchid's flower sits there), so its words start after them. */
export type Twig = { root: P; bend: P; tip: P; side: 1 | -1; buds: { u: number; off: number; r: number }[]; born: number; pad: number; turn?: number };
type Leaf = { a: P; c: P; b: P; wide: number; born: number };
type Orchid = { spike: P[]; at: number[]; leaves: Leaf[]; buds: { d: number; side: number; r: number }[]; roots: [P, P, P][]; r: number };
export type Tree = { height: number; top: number; lean: number; lumps: Lump[]; limbs: Limb[]; twigs: Twig[]; reach: number; orchid?: Orchid };

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const pop = (t: number) => { t = clamp01(t); const s = 1.4; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };   // overshoots a little, then settles
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const quad = (a: P, c: P, b: P, t: number): P => lerp(lerp(a, c, t), lerp(c, b, t), t);
const rad = (deg: number) => (deg * Math.PI) / 180;
export const spin = (p: P, a: number): P => (a ? [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)] : p);
/** The point a given way along a line of points (`at` says how far along each point is). */
function along(pts: P[], at: number[], d: number): P {
  if (d <= 0) return pts[0];
  for (let i = 1; i < pts.length; i++) if (at[i] >= d) return lerp(pts[i - 1], pts[i], (d - at[i - 1]) / (at[i] - at[i - 1] || 1));
  return pts[pts.length - 1];
}

/* ---------- The orchid ---------- */
function orchid(rand: () => number, n: number): Tree {
  const R = ORCHID_FLOWER, H = ORCHID_BASE_H + Math.min(n * ORCHID_STEP, ORCHID_SPAN), dir = rand() < 0.5 ? 1 : -1;
  /* The spike: nearly straight up, then arching over to one side and dipping a little at its tip. */
  const c: P[] = [[0, -5], [-dir * 0.07 * H, -0.5 * H], [dir * 0.02 * H, -1.1 * H], [dir * (0.3 + rand() * 0.08) * H, -(0.88 + rand() * 0.05) * H]];
  const N = 72, spike: P[] = [], at: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = 1 - u, w = [a * a * a, 3 * a * a * u, 3 * a * u * u, u * u * u];
    const p: P = [w[0] * c[0][0] + w[1] * c[1][0] + w[2] * c[2][0] + w[3] * c[3][0], w[0] * c[0][1] + w[1] * c[1][1] + w[2] * c[2][1] + w[3] * c[3][1]];
    at.push(i ? at[i - 1] + Math.hypot(p[0] - spike[i - 1][0], p[1] - spike[i - 1][1]) : 0); spike.push(p);
  }
  /* Flowers go up the straight part, on alternate sides; what is left of the spike carries buds that hold nothing yet. */
  const L = at[N], d0 = 0.15 * L, step = n ? Math.min(ORCHID_STEP, (0.57 * L) / n) : 0, first = rand() < 0.5 ? 1 : -1;
  const twigs: Twig[] = [];
  for (let i = 0; i < n; i++) {
    const d = d0 + i * step, s = (i % 2 ? -first : first) as 1 | -1, root = along(spike, at, d);
    const tip: P = [root[0] + s * R * (0.98 + rand() * 0.12), root[1] - R * (0.05 + rand() * 0.2)];
    twigs.push({ root, bend: [root[0] + s * R * 0.3, root[1] + R * 0.12], tip, side: s, buds: [], born: 0.14 + 0.58 * (d / L), pad: R * 1.32, turn: (rand() - 0.5) * 0.5 });
  }
  const from = n ? d0 + (n - 1) * step + Math.max(step, R * 1.1) : 0.4 * L, m = Math.max(3, Math.min(7, Math.floor((L - from) / 30)));
  const buds = Array.from({ length: m }, (_, j) => ({ d: from + ((L - from) * j) / Math.max(1, m - 1), side: j % 2 ? 1 : -1, r: R * (0.3 - 0.19 * (j / Math.max(1, m - 1))) }));
  const leaves: Leaf[] = [];
  for (let j = 0, count = 4 + (n > 4 ? 1 : 0) + (rand() < 0.5 ? 1 : 0); j < count; j++) {
    const s = j % 2 ? 1 : -1, len = (150 + rand() * 80) * (1 + Math.min(n, 12) * 0.02), a = rad(14 + rand() * 40), sag = 0.3 + rand() * 0.5;
    leaves.push({ a: [s * 2, -2], c: [s * len * 0.42 * Math.cos(a), -len * Math.sin(a) * 1.05 - 8], b: [s * len * Math.cos(a), -len * Math.sin(a) * (1 - sag)], wide: 25 + rand() * 9, born: 0.02 + j * 0.035 });
  }
  const roots = Array.from({ length: 3 + Math.floor(rand() * 2) }, (_, j): [P, P, P] => { const s = j % 2 ? 1 : -1, far = 60 + rand() * 80; return [[s * 3, -4], [s * far * 0.5, -16 - rand() * 16], [s * far, -1 - rand() * 3]]; });
  const top = spike.reduce((most, p) => Math.max(most, -p[1]), 0) + R + 10;
  return { height: H, top, lean: 0, lumps: [], limbs: [], twigs, reach: twigs.reduce((most, t) => Math.max(most, Math.abs(t.tip[0]) + t.pad), 0), orchid: { spike, at, leaves, buds, roots, r: R } };
}
const SWAY = (v = 1) => `rgb(0,0,${Math.round(255 * v)})`;   // solid ink that moves with the wind (ink.ts): the blue channel
const GAP = "#000";                                          // a cut: paper showing through

/** One moth orchid flower, face on, drawn from a photograph of one: an upright sepal and two lower ones behind, two broad
    fan-shaped petals over them, and the small lip in a pale hollow at the middle. Every part has a thin gap round it, so
    flowers that overlap stay apart. */
function flower(ctx: CanvasRenderingContext2D, at: P, r: number, side: number, turn: number, strong: number, hair: number, open: number) {
  if (open <= 0) return;
  /* Printed in lines, a flower has light and shade: the lines are thick where it is light. Otherwise it is one flat ink. */
  const shade = (v: number) => SWAY(strong * (PRINT_ORCHID_LINES ? v : 1));
  let ink: string | CanvasGradient = shade(0.62);
  const gap = Math.max(hair * 1.5, r * 0.07) / open;
  const part = (path: () => void) => { ctx.beginPath(); path(); ctx.closePath(); ctx.strokeStyle = GAP; ctx.lineWidth = gap; ctx.stroke(); ctx.fillStyle = ink; ctx.fill(); };
  ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(turn + side * 0.12); ctx.scale(open, open);
  ctx.lineJoin = "round";
  /* A sepal: widest a third of the way out, coming to a blunt point. */
  const sepal = (a: number, len: number, wide: number) => () => {
    const c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): P => [r * (c * u * len - s * v * wide), r * (s * u * len + c * v * wide)];
    const p1 = at(0.22, 1.25), p2 = at(0.86, 0.95), tip = at(1, 0), p3 = at(0.86, -0.95), p4 = at(0.22, -1.25);
    ctx.moveTo(0, 0); ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], tip[0], tip[1]); ctx.bezierCurveTo(p3[0], p3[1], p4[0], p4[1], 0, 0);
  };
  part(sepal(-Math.PI / 2, 1.2, 0.42));                              // the upright sepal
  part(sepal(Math.PI / 2 + 0.66, 1.2, 0.38));                        // the two lower ones
  part(sepal(Math.PI / 2 - 0.66, 1.2, 0.38));
  if (PRINT_ORCHID_LINES) { const g = ctx.createRadialGradient(0, r * 0.1, r * 0.1, 0, 0, r * 1.25); g.addColorStop(0, shade(0.3)); g.addColorStop(0.45, shade(1)); g.addColorStop(0.8, shade(0.92)); g.addColorStop(1, shade(0.6)); ink = g; } else ink = shade(1);
  for (const s of [-1, 1]) part(() => {                              // the petals: narrow at the middle, broad and round at the rim
    ctx.moveTo(s * r * 0.03, r * 0.04);
    ctx.bezierCurveTo(s * r * 0.1, -r * 0.95, s * r * 1.3, -r * 0.98, s * r * 1.26, -r * 0.2);
    ctx.bezierCurveTo(s * r * 1.22, r * 0.5, s * r * 0.36, r * 0.52, s * r * 0.03, r * 0.04);
  });
  ctx.fillStyle = GAP; ctx.beginPath(); ctx.ellipse(0, r * 0.2, r * 0.24, r * 0.33, 0, 0, 7); ctx.fill();
  ink = shade(1); ctx.fillStyle = ink;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * r * 0.125, r * 0.15, r * 0.05, r * 0.15, -s * 0.5, 0, 7); ctx.fill(); }   // the lip's side lobes
  ctx.beginPath(); ctx.moveTo(-r * 0.07, r * 0.26); ctx.quadraticCurveTo(0, r * 0.2, r * 0.07, r * 0.26); ctx.quadraticCurveTo(r * 0.05, r * 0.44, 0, r * 0.5); ctx.quadraticCurveTo(-r * 0.05, r * 0.44, -r * 0.07, r * 0.26); ctx.fill();   // its middle lobe
  ctx.beginPath(); ctx.arc(0, r * 0.03, r * 0.075, 0, 7); ctx.fill();                                                   // the column
  ctx.restore();
}

/** Everything of an orchid but its flowers: roots, leaves, the spike and its buds. */
function paintOrchid(ctx: CanvasRenderingContext2D, oc: Orchid, g: number, thin: (w: number) => number) {
  const L = oc.at[oc.at.length - 1], ink = SWAY();
  ctx.globalCompositeOperation = "source-over"; ctx.lineCap = "round"; ctx.lineJoin = "round";
  /* Roots, feeling out along the ground. */
  const out = ease(g / 0.3);
  ctx.strokeStyle = ink; ctx.lineWidth = thin(3.4);
  for (const r of oc.roots) { const c = lerp(r[0], r[1], out), b = lerp(r[0], r[2], out); ctx.beginPath(); ctx.moveTo(r[0][0], r[0][1]); ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]); ctx.stroke(); }
  /* Leaves: broad straps arching out from the foot, each with a thin gap round it and down its middle. */
  for (const lf of oc.leaves) {
    const s = ease((g - lf.born) / 0.34); if (s <= 0) continue;
    const c = lerp(lf.a, lf.c, s), b = lerp(lf.a, lf.b, s), M = 16, one: P[] = [], other: P[] = [];
    for (let j = 0; j <= M; j++) {
      const t = j / M, q = quad(lf.a, c, b, t), q1 = quad(lf.a, c, b, Math.max(0, t - 0.02)), q2 = quad(lf.a, c, b, Math.min(1, t + 0.02));
      const dx = q2[0] - q1[0], dy = q2[1] - q1[1], len = Math.hypot(dx, dy) || 1, w = lf.wide * s * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.8))), 0.7);
      one.push([q[0] - (dy / len) * w, q[1] + (dx / len) * w]); other.push([q[0] + (dy / len) * w, q[1] - (dx / len) * w]);
    }
    ctx.beginPath(); one.forEach((p, j) => (j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); other.reverse().forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath();
    ctx.strokeStyle = GAP; ctx.lineWidth = thin(4.5); ctx.stroke(); ctx.fillStyle = PRINT_ORCHID_LINES ? SWAY(0.72) : ink; ctx.fill();
    ctx.strokeStyle = GAP; ctx.lineWidth = thin(2.4); ctx.beginPath();
    for (let j = 0; j <= 12; j++) { const q = quad(lf.a, c, b, 0.1 + (0.78 * j) / 12); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    ctx.stroke();
  }
  ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(0, -4, 13 * out, 8 * out, 0, 0, 7); ctx.fill();
  /* The spike, with a knuckle here and there, and the buds hanging from its far end. */
  const reached = L * ease((g - 0.1) / 0.62);
  if (reached > 0) {
    ctx.strokeStyle = ink; ctx.lineWidth = thin(3.6); ctx.beginPath(); ctx.moveTo(oc.spike[0][0], oc.spike[0][1]);
    for (let i = 1; i < oc.spike.length && oc.at[i] <= reached; i++) ctx.lineTo(oc.spike[i][0], oc.spike[i][1]);
    const end = along(oc.spike, oc.at, reached); ctx.lineTo(end[0], end[1]); ctx.stroke();
    ctx.fillStyle = ink;
    for (let d = 40; d < Math.min(reached, L * 0.2); d += 52) { const q = along(oc.spike, oc.at, d); ctx.beginPath(); ctx.arc(q[0], q[1], thin(3.2), 0, 7); ctx.fill(); }
    for (const b of oc.buds) {
      if (b.d > reached) continue;
      const q = along(oc.spike, oc.at, b.d), s = pop((reached - b.d) / 30), hang: P = [q[0] + b.side * 5, q[1] + 8 + b.r * 0.5];
      ctx.lineWidth = thin(2.2); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(hang[0], hang[1]); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(hang[0], hang[1] + b.r * 0.55 * s, b.r * 0.7 * s, b.r * s, b.side * 0.25, 0, 7); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "lighter";
}

/** Works out tree number `habit` for the place with this seed, with `n` twigs. */
export function grow(habit: number, seed: number, n: number): Tree {
  const kind = PLANTS[plantNo(habit)], rand = rng(seed * 7 + plantNo(habit) * 101);
  if (kind === "orchid") return orchid(rand, n);
  const H = (PLANT_BASE_H + n * PLANT_STEP) * (kind === "slender" ? 1.1 : kind === "round" ? 0.94 : 1);
  const lean = (rand() - 0.5) * 0.07 * H, first = rand() < 0.5 ? 1 : -1;
  const trunkX = (y: number) => lean * Math.min(1, -y / H);
  const born = (y: number) => 0.06 + 0.58 * clamp01(-y / H);
  const lumps: Lump[] = [], limbs: Limb[] = [];
  /* A lump of foliage is a few soft rounds huddled together, with a limb reaching it from the trunk. */
  const lump = (x: number, y: number, r: number, wide = 1.15, limb = true) => {
    const b = born(y);
    lumps.push({ x, y, r: r * 0.82, born: b });
    for (let j = 0, m = 2 + Math.floor(rand() * 3); j < m; j++) {
      const a = rand() * Math.PI * 2, d = r * (0.45 + rand() * 0.5);
      lumps.push({ x: x + Math.cos(a) * d * wide, y: y + Math.sin(a) * d * 0.8, r: r * (0.42 + rand() * 0.3), born: b + 0.025 * (j + 1) });
    }
    if (limb) { const from = Math.min(-8, y + r * (0.6 + rand() * 0.5)); limbs.push({ a: [trunkX(from), from], b: [x, y], w: 1.9, born: b - 0.04 }); }
  };

  if (kind === "round") {
    const R = Math.max(50, 0.27 * H), cy = -H + R * 0.92, C = Math.max(6, Math.round(H / 30));
    for (let i = 0; i < C; i++) {
      const a = i * 2.4 + rand(), d = R * Math.sqrt((i + 0.5) / C) * 0.86;
      lump(trunkX(cy) + Math.cos(a) * d * 1.12, cy + Math.sin(a) * d * 0.88, R * (0.3 + rand() * 0.14));
    }
  } else if (kind === "tiered") {
    const T = Math.max(2, Math.round(H / 88));
    for (let i = 0; i < T; i++) {
      const t = T === 1 ? 1 : i / (T - 1), y = -H * (0.4 + 0.56 * t), s = i % 2 ? -first : first, shrink = 1 - 0.38 * t, top = i === T - 1;
      const pads = top ? 3 : 3 + Math.floor(rand() * 2);
      for (let j = 0; j < pads; j++) {
        const x = trunkX(y) + (top ? (j - (pads - 1) / 2) * 24 * shrink : s * (14 + j * 27 * shrink));
        lump(x, y + (rand() - 0.5) * 8 - (top ? 0 : j * 3), (19 + rand() * 7) * shrink, 1.25, j === pads - 1 || top);
      }
      /* A smaller pad on the other side, lower down, so the trunk isn't bare on one side. */
      if (!top && rand() < 0.75) lump(trunkX(y) - s * (22 + rand() * 16), y + 22 + rand() * 14, (14 + rand() * 6) * shrink, 1.2);
    }
  } else {
    const slim = kind === "slender" ? 0.6 : 1, C = Math.max(3, Math.round(H / (kind === "slender" ? 44 : 54)));
    for (let i = 0; i < C; i++) {
      const t = (i + rand() * 0.6) / C, y = -H * (0.31 + 0.66 * t), s = i % 2 ? -first : first;
      const prof = 0.68 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.12));
      lump(trunkX(y) + s * (20 + rand() * 30) * prof * slim, y, (33 + rand() * 16) * prof * (slim * 0.35 + 0.65) * (H < 260 ? 0.8 : 1));
    }
    lump(trunkX(-H), -H * 0.99, 21 * (slim * 0.4 + 0.6), 1, false);
  }

  /* How far the foliage reaches out on one side at a height, so a twig can clear it. */
  const edge = (y: number, s: number) => {
    let m = 0;
    for (const l of lumps) { const dy = y - l.y; if (Math.abs(dy) < l.r) m = Math.max(m, (l.x - trunkX(y)) * s + Math.sqrt(l.r * l.r - dy * dy) * 0.86); }
    return m;
  };
  const [lo, hi] = kind === "round" ? [0.5, 0.94] : kind === "tiered" ? [0.36, 0.93] : [0.35, 0.93];
  const twigs: Twig[] = [];
  for (let i = 0; i < n; i++) {
    const t = lo + ((hi - lo) * (i + 0.5)) / n, y = -H * t, s = (i % 2 ? -first : first) as 1 | -1;
    const root: P = [trunkX(y), y], rise = 8 + rand() * 20;
    const out = Math.max(edge(y, s), edge(y - rise, s), edge(y - rise * 0.5, s), 16) + 44 + rand() * 30;
    const tip: P = [root[0] + s * out, y - rise], bend: P = [root[0] + s * out * 0.55, y - rise * 0.2 + (rand() - 0.5) * 9];
    const buds = Array.from({ length: 3 + Math.floor(rand() * 3) }, (_, j) => ({ u: 0.56 + j * 0.1 + rand() * 0.05, off: (j % 2 ? 1 : -1) * (1.6 + rand() * 2.2), r: 1.5 + rand() * 1.2 }));
    twigs.push({ root, bend, tip, side: s, buds, born: 0.24 + 0.56 * t, pad: 0 });
  }
  const top = lumps.reduce((m, l) => Math.max(m, -(l.y - l.r)), H);
  return { height: H, top, lean, lumps, limbs, twigs, reach: twigs.reduce((m, t) => Math.max(m, Math.abs(t.tip[0])), 0) };
}

/** The moment (in the same measure as growth: 1 is a grown tree) at which everything has arrived, late twigs included. */
export const grownAt = (tree: Tree, late: boolean[] = []) => 1.25 + 0.34 * tree.twigs.filter((_, i) => late[i]).length;

export type Label = { text: string; wear: number; fresh: boolean; on: boolean };
export type Plate = {
  w: number; h: number;       // the size of the picture, in screen pixels
  dpr: number;                // canvas pixels to a screen pixel
  k: number;                  // screen pixels to a drawing unit
  tilt?: number;              // the whole plant leans by this much about its foot (radians, to the right if positive)
  ox: number; oy: number;     // where the foot of the tree is, in screen pixels
  g: number;                  // how far it has grown: 0 nothing, 1 a grown tree, more while late twigs arrive
  seed: number;
  labels?: Label[];           // the words at the end of each twig, if they are to be drawn
};

/** Draws the plate for a tree: red where there is solid ink, green where there is foliage. */
export function paint(ctx: CanvasRenderingContext2D, tree: Tree, o: Plate) {
  const { dpr, k, ox, oy, g } = o;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalCompositeOperation = "lighter";
  const solid = (v = 1) => `rgb(${Math.round(255 * v)},0,0)`;

  /* ----- The ground: grass along the whole width, and a wild flower here and there ----- */
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const gs = Math.min(1.15, Math.max(0.5, k)), cell = 22 * gs, up = ease(g / 0.3);
  ctx.fillStyle = solid(); ctx.strokeStyle = solid(); ctx.lineCap = "round";
  ctx.fillRect(0, oy - 1.2 * gs, o.w, 2.6 * gs);
  for (let c = Math.floor(-ox / cell) - 1; c <= Math.ceil((o.w - ox) / cell) + 1; c++) {
    const r = rng(o.seed * 13 + c * 7919), x0 = ox + c * cell, near = Math.abs(c * cell) < 70 * gs;
    for (let j = 0, m = 4 + Math.floor(r() * 5) + (near ? 3 : 0); j < m; j++) {
      const x = x0 + r() * cell, h = (7 + r() * 20 + (r() < 0.12 ? 12 : 0)) * gs * up, tilt = (r() - 0.5) * h * 0.9, w = (0.9 + r() * 0.9) * gs;
      ctx.beginPath(); ctx.moveTo(x - w, oy);
      ctx.quadraticCurveTo(x + tilt * 0.25 - w * 0.4, oy - h * 0.6, x + tilt, oy - h);
      ctx.quadraticCurveTo(x + tilt * 0.35 + w, oy - h * 0.5, x + w, oy); ctx.fill();
    }
    if (r() < 0.2 && Math.abs(c * cell) > 16 * gs) {
      const x = x0 + r() * cell, h = (30 + r() * 46) * gs * up, tilt = (r() - 0.5) * 16 * gs, kind = Math.floor(r() * 3);
      const tipX = x + tilt, tipY = oy - h, at = (u: number): P => quad([x, oy], [x + tilt * 0.2, oy - h * 0.6], [tipX, tipY], u);
      ctx.lineWidth = 1.1 * gs; ctx.beginPath(); ctx.moveTo(x, oy); ctx.quadraticCurveTo(x + tilt * 0.2, oy - h * 0.6, tipX, tipY); ctx.stroke();
      if (up > 0.6) {
        if (kind === 0) for (let j = 0; j < 7; j++) { const q = at(1 - j * 0.07); ctx.beginPath(); ctx.ellipse(q[0] + (j % 2 ? 2.2 : -2.2) * gs, q[1], 2 * gs, 1.3 * gs, j % 2 ? 0.6 : -0.6, 0, 7); ctx.fill(); }
        else if (kind === 1) { ctx.beginPath(); ctx.arc(tipX, tipY, (2.6 + r() * 1.6) * gs, 0, 7); ctx.fill(); const q = at(0.55); ctx.beginPath(); ctx.ellipse(q[0] + 3 * gs, q[1], 3.4 * gs, 1.2 * gs, -0.7, 0, 7); ctx.fill(); }
        else for (let j = 0; j < 3; j++) { const q = at(1 - j * 0.16), s = j % 2 ? 1 : -1; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + s * 5 * gs, q[1] - 5 * gs); ctx.stroke(); ctx.beginPath(); ctx.arc(q[0] + s * 5 * gs, q[1] - 5 * gs, 1.7 * gs, 0, 7); ctx.fill(); }
      }
    }
  }

  /* ----- The tree, in its own units ----- */
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
  if (o.tilt) ctx.rotate(o.tilt);
  const thin = (w: number) => Math.max(w, 1.15 / k);        // nothing thinner than about a pixel
  const H = tree.height, rise = ease(g / 0.7), topY = -H * rise, trunkX = (y: number) => tree.lean * Math.min(1, -y / H);
  const w0 = thin(4.2 + H / 110), w1 = thin(2.2);
  if (tree.orchid) paintOrchid(ctx, tree.orchid, g, thin);
  ctx.fillStyle = solid();
  ctx.beginPath();
  if (!tree.orchid) {
  ctx.moveTo(-w0 / 2 - 5, 0); ctx.quadraticCurveTo(-w0 / 2 - 0.5, -3, -w0 / 2, -16 * rise);
  ctx.lineTo(trunkX(topY) - w1 / 2, topY); ctx.lineTo(trunkX(topY) + w1 / 2, topY);
  ctx.lineTo(w0 / 2, -16 * rise); ctx.quadraticCurveTo(w0 / 2 + 0.5, -3, w0 / 2 + 5, 0);
  ctx.closePath(); ctx.fill();
  }

  for (const l of tree.limbs) {
    const p = ease((g - l.born) / 0.16); if (p <= 0) continue;
    const to = lerp(l.a, l.b, p);
    ctx.strokeStyle = solid(); ctx.lineWidth = thin(l.w); ctx.beginPath(); ctx.moveTo(l.a[0], l.a[1]); ctx.lineTo(to[0], to[1]); ctx.stroke();
  }
  /* Foliage: each round is densest at its middle. Where rounds overlap the denser one counts (they don't add up), so a
     crown stays a huddle of separate lumps with thin places between them, which the print opens into gaps. */
  ctx.globalCompositeOperation = "lighten";
  for (const l of tree.lumps) {
    const s = pop((g - l.born) / 0.22); if (g <= l.born || s <= 0) continue;
    const r = l.r * s, grad = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
    grad.addColorStop(0, "rgb(0,255,0)"); grad.addColorStop(0.55, "rgb(0,215,0)"); grad.addColorStop(1, "rgb(0,0,0)");
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(l.x, l.y, r, 0, 7); ctx.fill();
  }
  ctx.globalCompositeOperation = "lighter";

  /* ----- Twigs, and the words they end in ----- */
  let late = 0;
  const words: { x: number; y: number; side: number; label: Label; show: number }[] = [];
  tree.twigs.forEach((t, i) => {
    const label = o.labels?.[i], born = label?.fresh ? 1.02 + 0.34 * late++ : t.born;
    const p = ease((g - born) / 0.17); if (p <= 0) return;
    const strong = label ? 0.58 + 0.42 * label.wear : 1, ink = tree.orchid ? SWAY(strong) : solid(strong);
    if (tree.orchid) ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = thin(tree.orchid ? 2.6 : 1.45);
    ctx.beginPath(); ctx.moveTo(t.root[0], t.root[1]);
    for (let j = 1; j <= 14; j++) { const q = quad(t.root, t.bend, t.tip, (p * j) / 14); ctx.lineTo(q[0], q[1]); }
    ctx.stroke();
    for (const b of t.buds) {
      if (b.u > p) continue;
      const q = quad(t.root, t.bend, t.tip, Math.min(1, b.u)), size = Math.max(b.r, 1.3 / k) * pop((p - b.u) / 0.2 + 0.4);
      ctx.beginPath(); ctx.ellipse(q[0], q[1] + b.off, size * 1.25, size * 0.85, t.side * -0.5, 0, 7); ctx.fill();
    }
    if (tree.orchid) { flower(ctx, t.tip, tree.orchid.r, t.side, t.turn ?? 0, strong, thin(0.8), pop((p - 0.4) / 0.6)); ctx.globalCompositeOperation = "lighter"; }
    else if (p >= 1) { ctx.beginPath(); ctx.arc(t.tip[0], t.tip[1], Math.max(1.9, 1.4 / k), 0, 7); ctx.fill(); }
    const end = spin(t.tip, o.tilt ?? 0);
    if (label) words.push({ x: ox + (end[0] + t.side * t.pad) * k + t.side * PLANT_LABEL_GAP_PX, y: oy + end[1] * k, side: t.side, label, show: clamp01((g - born - 0.17) / 0.14) });
  });

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = LABEL_FONT; ctx.textBaseline = "middle";
  for (const w of words) {
    if (w.show <= 0) continue;
    /* A word that would run off the page is cut short. */
    let said = w.label.text; const room = (w.side > 0 ? o.w - w.x : w.x) - 10;
    while (said.length > 4 && ctx.measureText(said).width > room) said = said.slice(0, -2).trimEnd().replace(/…$/, "") + "…";
    const width = ctx.measureText(said).width, x0 = w.side > 0 ? w.x : w.x - width, ink = solid(0.6 + 0.4 * w.label.wear);
    ctx.save();
    /* The words arrive as if written: from their first letter on. */
    ctx.beginPath(); ctx.rect(x0 - 14, w.y - PLANT_LABEL_PX, (width + 28) * w.show, PLANT_LABEL_PX * 2); ctx.clip();
    ctx.fillStyle = ink; ctx.textAlign = "left"; ctx.fillText(said, x0, w.y + 0.5);
    /* A branch that grew since you last looked carries a small mark. */
    if (w.label.fresh) { const mx = w.side > 0 ? x0 + width + 9 : x0 - 9; ctx.beginPath(); ctx.arc(mx, w.y, 3, 0, 7); ctx.fill(); }
    /* The one under your pointer is underlined by hand. */
    if (w.label.on) {
      ctx.strokeStyle = solid(); ctx.lineWidth = 1.5; ctx.lineCap = "round"; ctx.beginPath();
      const uy = w.y + PLANT_LABEL_PX * 0.72;
      ctx.moveTo(x0 - 2, uy + 0.6); ctx.quadraticCurveTo(x0 + width * 0.35, uy - 1.6, x0 + width * 0.62, uy + 0.4); ctx.quadraticCurveTo(x0 + width * 0.85, uy + 1.6, x0 + width + 3, uy - 0.6); ctx.stroke();
    }
    ctx.restore();
  }
}

/** Where a twig's words start (or end, on the left side), in screen pixels. */
export const labelAt = (t: Twig, o: { k: number; ox: number; oy: number; tilt?: number }) => { const end = spin(t.tip, o.tilt ?? 0); return { x: o.ox + (end[0] + t.side * t.pad) * o.k + t.side * PLANT_LABEL_GAP_PX, y: o.oy + end[1] * o.k }; };

/* ---------- Where a plant stands in its picture ----------
   No two gardens are laid out alike (Lilith, 11 December 2026: "more spread out and free form and not necessarily so
   centered and symmetrical"). Each plant has its own place to stand, to one side or the other, and leans in from there;
   in its window on the wall it is also drawn larger than the window, so the frame cuts it where it will. */
export type Stand = { at: number; tilt: number; zoom: number; sink: number };
export function compose(seed: number, habit: number): Stand {
  const rand = rng(seed * 13 + 5), side = rand() < 0.5 ? -1 : 1, off = COMPOSE_OFF_MIN + rand() * (COMPOSE_OFF_MAX - COMPOSE_OFF_MIN);
  const soft = PLANTS[plantNo(habit)] === "orchid" ? 0.55 : 1;       // an orchid arches by itself already
  return { at: 0.5 + side * off, tilt: -side * off * COMPOSE_LEAN * soft * (0.7 + rand() * 0.6) + (rand() - 0.5) * 0.12, zoom: rand(), sink: rand() };
}
/** How far a leaning plant reaches left, right and up from its foot, in drawing units. */
export function span(tree: Tree, tilt: number) {
  let left = 0, right = 0, up = 0;
  const take = (p: P, r = 0) => { const q = spin(p, tilt); left = Math.max(left, -q[0] + r); right = Math.max(right, q[0] + r); up = Math.max(up, -q[1] + r); };
  take([0, -tree.top]);
  for (const l of tree.lumps) take([l.x, l.y], l.r);
  for (const t of tree.twigs) take(t.tip, t.pad);
  if (tree.orchid) { for (const q of tree.orchid.spike) take(q, 8); for (const l of tree.orchid.leaves) take(l.b); }
  return { left, right, up };
}
