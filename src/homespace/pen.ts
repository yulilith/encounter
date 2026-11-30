/* The garden's pen: one even, unhurried line, after the sketches nendo publish with their projects.
   Nothing is doubled, shaded or hatched. A shape is closed in one go, cleanly; a thin
   thing (a stem, a pole, a rope) is a single line; and there is a lot of air around everything.
   Its numbers are GARDEN_PEN in config.ts. The scratchier pen of the field's landmarks stays in sketch/ink.ts. */
import { GARDEN_PEN as G } from "../config";
import type { Pen } from "../sketch/ink";
import { seeded } from "../world/random";

export type P = [number, number];

/* Each drawing has its own run of chance, started from its seed, so it is the same drawing every time. */
const chances = new WeakMap<Pen, () => number>();
function chance(p: Pen) {
  let f = chances.get(p);
  if (!f) chances.set(p, f = seeded("garden-pen/" + p.o.seed));
  return f;
}

const far = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** A smooth line through the points, cut into short pieces. */
function through(pts: P[], closed: boolean): P[] {
  const n = pts.length, out: P[] = [];
  const at = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), steps = Math.max(2, Math.ceil(far(b, c) / G.step));
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)) as P);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

/** Straight sides with rounded corners, cut into short pieces. */
function cornered(pts: P[], r: number, closed: boolean): P[] {
  const n = pts.length, out: P[] = [];
  const toward = (a: P, b: P, d: number): P => { const l = far(a, b) || 1; return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; };
  const straight = (a: P, b: P) => { const l = far(a, b); for (let s = 0; s < l; s += G.step) out.push(toward(a, b, s)); };
  /* Where the line leaves each side for the corner, and where it joins the next side. */
  const turns = pts.map((v, i): [P, P] => {
    if (!closed && (i === 0 || i === n - 1)) return [v, v];
    const before = pts[(i + n - 1) % n], after = pts[(i + 1) % n];
    return [toward(v, before, Math.min(r, far(v, before) / 2)), toward(v, after, Math.min(r, far(v, after) / 2))];
  });
  for (let i = 0; i < n; i++) {
    const [a, b] = turns[i], v = pts[i];
    if (a !== b) for (let s = 0; s < 6; s++) { const t = s / 6, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * v[0] + t * t * b[0], u * u * a[1] + 2 * u * t * v[1] + t * t * b[1]]); }
    if (closed || i < n - 1) straight(b, turns[(i + 1) % n][0]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

/** Puts the line down. The hand drifts a little off it, but a closed shape comes back exactly to where it began,
    and an open line begins and ends exactly where it was told to, so lines meet cleanly. */
function ink(p: Pen, pts: P[], closed: boolean, hide = false) {
  const n = pts.length;
  if (n < 2) return;
  const r = chance(p), { ctx } = p;
  const at = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let length = 0;
  for (let i = 1; i < (closed ? n + 1 : n); i++) length += far(at(i - 1), at(i));
  length ||= 1;
  /* Small things are drawn with a steadier hand, or they would lose their shape. */
  const drift = G.wobble * Math.min(1, length / (G.wave * 4));
  /* Round a closed shape the drift makes a whole number of waves, so the end lands on the start. */
  const pace = (wave: number) => (closed ? Math.max(1, Math.round(length / (6.2832 * wave))) * 6.2832 / length : 1 / wave);
  const w1 = pace(G.wave), w2 = pace(G.wave * 0.41), f1 = r() * 6.283, f2 = r() * 6.283, ease = Math.min(G.wave, length / 2);
  let s = 0;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = at(i - 1), b = at(i + 1), v = pts[i], l = far(a, b) || 1;
    if (i) s += far(pts[i - 1], v);
    const hold = closed ? 1 : Math.max(0, Math.min(1, s / ease, (length - s) / ease));
    const off = hold * drift * (Math.sin(s * w1 + f1) + G.tremor * Math.sin(s * w2 + f2));
    const x = v[0] - (b[1] - a[1]) / l * off, y = v[1] + (b[0] - a[0]) / l * off;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  if (closed) ctx.closePath();
  if (hide) { ctx.save(); ctx.globalCompositeOperation = "destination-out"; ctx.fill(); ctx.restore(); }
  ctx.strokeStyle = p.o.stroke!; ctx.lineWidth = p.o.strokeWidth!;
  ctx.stroke();
}

/** One line through the points. Two points make a straight line. */
export const stroke = (p: Pen, pts: P[]) => ink(p, through(pts, false), false);
/** A soft closed shape through the points. With `hide`, it covers what was drawn behind it. */
export const loop = (p: Pen, pts: P[], hide = false) => ink(p, through(pts, true), true, hide);
/** A closed shape with straight sides and rounded corners. */
export const shape = (p: Pen, pts: P[], hide = false, r = G.corner) => ink(p, cornered(pts, r, true), true, hide);
/** One line with straight runs and rounded bends. */
export const bent = (p: Pen, pts: P[], r = G.corner) => ink(p, cornered(pts, r, false), false);
/** A circle, or an oval if it is given two sizes. */
export function ring(p: Pen, x: number, y: number, rx: number, ry = rx, hide = false) {
  loop(p, Array.from({ length: 10 }, (_, i): P => [x + Math.cos(i * 0.6283) * rx, y + Math.sin(i * 0.6283) * ry]), hide);
}
/** A filled dot: an eye. */
export function dot({ ctx, o }: Pen, x: number, y: number, r: number) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = o.stroke!; ctx.fill(); }

/** A petal or a leaf: out from x, y and back to it in one go. */
export function petal(p: Pen, x: number, y: number, angle: number, len: number, wide: number) {
  const c = Math.cos(angle), s = Math.sin(angle), at = (l: number, w: number): P => [x + c * l - s * w, y + s * l + c * w];
  ink(p, through([[x, y], at(len * 0.5, wide / 2), at(len, 0), at(len * 0.5, -wide / 2), [x, y]], false).slice(0, -1), true);
}

/** A quick flat scribble of ground or shadow, beginning at x and running right. */
export function scribble(p: Pen, x: number, wide: number) {
  stroke(p, ([[0, 2], [0.15, -5], [0.2, 3], [0.37, -5], [0.42, 3], [0.58, -4], [0.65, 2], [1, -1]] as P[]).map(([t, y]): P => [x + wide * t, y]));
}
