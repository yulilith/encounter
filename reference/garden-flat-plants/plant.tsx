/* Plants. One person is one plant, and each passage they kept is one branch of it: the oldest lowest, the newest at the
   top. Nothing here stands in for words you can't see. A branch ends where its label starts (the label is drawn by the
   page, from the tip this file gives it), so what a plant holds can be read off it.

   The look follows Lilith's reference of garden windows (11 December 2026): flat silhouettes in two or three unreal
   colours. Every plant is drawn fresh from numbers here; no picture is copied.

   A plant stands on (0, 0) and grows upward (negative y). The same person always gets the same plant: its shape comes
   from a seed made of their place's id. */
import type { ReactNode } from "react";
import { PLANT_BASE_H, PLANT_STEP } from "../config";

export type PlantColours = { stem: string; leaf: string; bloom: string; bud: string };
type P = [number, number];
/** One branch: where it leaves the plant, where it ends, which side it is on, and how far past the tip its leaves reach. */
export type Twig = { root: P; tip: P; side: 1 | -1; reach: number; node: ReactNode };
export type Grown = { height: number; body: ReactNode; twigs: Twig[] };

export const PLANTS = ["plum", "bamboo", "willow", "pine", "lotus", "fern", "moss"] as const;
export const plantNo = (i: number) => ((Math.round(i) % PLANTS.length) + PLANTS.length) % PLANTS.length;

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const n1 = (v: number) => Math.round(v * 10) / 10;
const rad = (deg: number) => (deg * Math.PI) / 180;
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const quad = (a: P, c: P, b: P, t: number): P => lerp(lerp(a, c, t), lerp(c, b, t), t);
const curve = (a: P, c: P, b: P) => `M${n1(a[0])} ${n1(a[1])}Q${n1(c[0])} ${n1(c[1])} ${n1(b[0])} ${n1(b[1])}`;
/** A direction on one side of the plant: 0 points straight out from it, a positive angle points down, a negative one up. */
const out = (side: number, deg: number) => (side > 0 ? rad(deg) : Math.PI - rad(deg));

/** A leaf or petal: a pointed lens from `at`, `len` long, toward `ang` (radians; 0 is right and positive is down). */
function blade(at: P, ang: number, len: number, wide: number) {
  const tip: P = [at[0] + Math.cos(ang) * len, at[1] + Math.sin(ang) * len], mx = (at[0] + tip[0]) / 2, my = (at[1] + tip[1]) / 2;
  const px = -Math.sin(ang) * wide, py = Math.cos(ang) * wide;
  return `M${n1(at[0])} ${n1(at[1])}Q${n1(mx + px)} ${n1(my + py)} ${n1(tip[0])} ${n1(tip[1])}Q${n1(mx - px)} ${n1(my - py)} ${n1(at[0])} ${n1(at[1])}Z`;
}
/** A five-petalled flower about (x, y). */
function blossom(key: string, x: number, y: number, r: number, c: PlantColours, turn: number) {
  return (
    <g key={key} className="bloom">
      {Array.from({ length: 5 }, (_, k) => { const a = turn + (k / 5) * Math.PI * 2; return <circle key={k} cx={n1(x + Math.cos(a) * r * 0.58)} cy={n1(y + Math.sin(a) * r * 0.58)} r={n1(r * 0.5)} fill={c.bloom} />; })}
      <circle cx={n1(x)} cy={n1(y)} r={n1(r * 0.3)} fill={c.bud} />
    </g>
  );
}

/* ---------- Plants with a trunk: plum, bamboo, willow, pine ---------- */
type TreeKind = "plum" | "bamboo" | "willow" | "pine";
const TREE = {
  plum:   { trunk: [15, 5], len: 150, rise: 28, jit: 16, w: 6, step: 56 },
  bamboo: { trunk: [12, 8], len: 76,  rise: 36, jit: 14, w: 3, step: 80 },
  willow: { trunk: [16, 5], len: 118, rise: 42, jit: 12, w: 5, step: 40 },
  pine:   { trunk: [17, 6], len: 138, rise: 8,  jit: 10, w: 6, step: 56 },
};
function tree(kind: TreeKind, rand: () => number, n: number, c: PlantColours): Grown {
  const S = TREE[kind], H = PLANT_BASE_H + n * PLANT_STEP, first = rand() < 0.5 ? 1 : -1, lean = (rand() - 0.5) * 2;
  const K = Math.max(3, Math.round(H / S.step));
  const line: P[] = Array.from({ length: K + 1 }, (_, k) => {
    const t = k / K;
    const x = kind === "plum" ? (k === 0 ? 0 : (k % 2 ? 1 : -1) * first * (8 + rand() * 14)) + lean * 24 * t
      : kind === "willow" ? Math.sin(t * 2.8 + lean) * 30 * t
      : lean * (kind === "bamboo" ? 20 : 14) * t;
    return [x, -H * t];
  });
  const at = (t: number): P => { const f = Math.min(K - 1e-6, Math.max(0, t * K)), k = Math.floor(f); return lerp(line[k], line[k + 1], f - k); };
  const body: ReactNode[] = [<ellipse key="ground" cx={0} cy={3} rx={60 + n * 3} ry={9} fill={c.stem} opacity={0.22} />];

  /* A stand of bamboo is more than one cane: a second, shorter one behind, with nothing kept on it. */
  if (kind === "bamboo") {
    const x = -first * 30, h = H * 0.66;
    body.push(<line key="cane2" x1={x} y1={0} x2={n1(x - first * 8)} y2={n1(-h)} stroke={c.stem} strokeWidth={7} opacity={0.75} />);
    for (const [k, deg] of [-70, -35, 0, 30].entries()) body.push(<path key={"cane2l" + k} d={blade([x - first * 8, -h], out(-first, deg), 48, 6)} fill={c.leaf} opacity={0.75} />);
  }
  for (let k = 0; k < K; k++) {
    const w = S.trunk[0] + (S.trunk[1] - S.trunk[0]) * (k / K), a = line[k], b = line[k + 1];
    if (kind === "bamboo") {
      const a2 = lerp(a, b, 0.03), b2 = lerp(a, b, 0.97);
      body.push(<line key={"t" + k} x1={n1(a2[0])} y1={n1(a2[1])} x2={n1(b2[0])} y2={n1(b2[1])} stroke={c.stem} strokeWidth={n1(w)} />);
      body.push(<ellipse key={"n" + k} cx={n1(b[0])} cy={n1(b[1])} rx={n1(w * 0.72)} ry={2.4} fill={c.bud} />);
    } else body.push(<line key={"t" + k} x1={n1(a[0])} y1={n1(a[1])} x2={n1(b[0])} y2={n1(b[1])} stroke={c.stem} strokeWidth={n1(w)} strokeLinecap="round" />);
  }

  const twigs: Twig[] = [];
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (0.62 * (i + 0.5)) / n, s = (i % 2 ? -first : first) as 1 | -1, root = at(t);
    const L = S.len * (1.08 - 0.5 * t) * (0.9 + rand() * 0.2), up = rad(S.rise + (rand() - 0.5) * S.jit);
    const tip: P = [root[0] + s * L * Math.cos(up), root[1] - L * Math.sin(up)], node: ReactNode[] = [];
    let reach = 30;
    if (kind === "plum") {
      const mid = lerp(root, tip, 0.52); mid[1] += 10 + rand() * 12;
      node.push(<polyline key="b" points={`${n1(root[0])},${n1(root[1])} ${n1(mid[0])},${n1(mid[1])} ${n1(tip[0])},${n1(tip[1])}`} fill="none" stroke={c.stem} strokeWidth={S.w} strokeLinecap="round" strokeLinejoin="round" />);
      const spur = lerp(mid, tip, 0.5);
      node.push(<line key="s" x1={n1(spur[0])} y1={n1(spur[1])} x2={n1(spur[0] + s * 6)} y2={n1(spur[1] - 26)} stroke={c.stem} strokeWidth={3} strokeLinecap="round" />);
      node.push(<circle key="bud" cx={n1(spur[0] + s * 6)} cy={n1(spur[1] - 30)} r={6} fill={c.bud} />);
      node.push(blossom("f1", mid[0], mid[1] - 3, 12, c, rand() * 6));
      node.push(blossom("f2", tip[0], tip[1], 19, c, rand() * 6));
      reach = 30;
    } else if (kind === "bamboo") {
      node.push(<line key="b" x1={n1(root[0])} y1={n1(root[1])} x2={n1(tip[0])} y2={n1(tip[1])} stroke={c.stem} strokeWidth={S.w} strokeLinecap="round" />);
      for (const [k, deg] of [-34, -8, 18, 44, 72].entries()) node.push(<path key={"l" + k} d={blade(tip, out(s, deg), 44 + rand() * 20, 6.5)} fill={c.leaf} />);
      reach = 64;
    } else if (kind === "willow") {
      const ctrl = lerp(root, tip, 0.5); ctrl[1] -= 24;
      node.push(<path key="b" d={curve(root, ctrl, tip)} fill="none" stroke={c.stem} strokeWidth={S.w} strokeLinecap="round" />);
      for (const [k, u] of [0.5, 0.78, 1].entries()) {
        const from = quad(root, ctrl, tip, u), len = 62 + rand() * 62, end: P = [from[0] + s * (6 + rand() * 16), from[1] + len], bend: P = [from[0] + s * 22, from[1] + len * 0.3];
        node.push(<path key={"h" + k} d={curve(from, bend, end)} fill="none" stroke={c.leaf} strokeWidth={2.2} strokeLinecap="round" />);
        for (let j = 1; j <= 5; j++) { const q = quad(from, bend, end, j / 5); node.push(<ellipse key={"hl" + k + j} cx={n1(q[0])} cy={n1(q[1])} rx={8} ry={2.8} fill={(j + k + i) % 5 === 0 ? c.bloom : c.leaf} transform={`rotate(${j % 2 ? 38 : 142} ${n1(q[0])} ${n1(q[1])})`} />); }
      }
      reach = 26;
    } else {
      const ctrl = lerp(root, tip, 0.5); ctrl[1] += 9;
      node.push(<path key="b" d={curve(root, ctrl, tip)} fill="none" stroke={c.stem} strokeWidth={S.w} strokeLinecap="round" />);
      const half = quad(root, ctrl, tip, 0.55);
      node.push(<ellipse key="p0" cx={n1(half[0])} cy={n1(half[1] - 8)} rx={30} ry={11} fill={c.leaf} />);
      node.push(<ellipse key="p1" cx={n1(tip[0])} cy={n1(tip[1] - 8)} rx={46} ry={16} fill={c.leaf} />);
      node.push(<ellipse key="p2" cx={n1(tip[0] - s * 12)} cy={n1(tip[1] - 22)} rx={30} ry={12} fill={c.leaf} />);
      node.push(<circle key="c1" cx={n1(tip[0] + s * 14)} cy={n1(tip[1] + 9)} r={5} fill={c.bloom} />);
      node.push(<circle key="c2" cx={n1(tip[0] - s * 8)} cy={n1(tip[1] + 10)} r={4} fill={c.bud} />);
      reach = 54;
    }
    twigs.push({ root, tip, side: s, reach, node });
  }

  /* The top of the plant, which holds nothing. */
  const top = line[K];
  if (kind === "plum") {
    const end: P = [top[0] - first * 16, top[1] - 36];
    body.push(<line key="crown" x1={n1(top[0])} y1={n1(top[1])} x2={n1(end[0])} y2={n1(end[1])} stroke={c.stem} strokeWidth={4} strokeLinecap="round" />);
    body.push(blossom("crownf", end[0], end[1], 15, c, 0.4));
    body.push(<circle key="crownb" cx={n1(top[0] + first * 12)} cy={n1(top[1] - 12)} r={6} fill={c.bud} />);
  } else if (kind === "bamboo") {
    for (const [k, [side, deg]] of ([[1, -62], [1, -24], [-1, -62], [-1, -24], [1, -90]] as [number, number][]).entries()) body.push(<path key={"crown" + k} d={blade(top, out(side, deg), 50, 6.5)} fill={c.leaf} />);
  } else if (kind === "willow") {
    for (const [k, side] of [1, -1, 1, -1].entries()) {
      const len = 70 + rand() * 50, from: P = [top[0], top[1]], end: P = [from[0] + side * (34 + k * 10), from[1] + len - 30], bend: P = [from[0] + side * (30 + k * 8), from[1] - 34];
      body.push(<path key={"crown" + k} d={curve(from, bend, end)} fill="none" stroke={c.leaf} strokeWidth={2.2} strokeLinecap="round" />);
      for (let j = 2; j <= 5; j++) { const q = quad(from, bend, end, j / 5); body.push(<ellipse key={"crownl" + k + j} cx={n1(q[0])} cy={n1(q[1])} rx={8} ry={2.8} fill={c.leaf} transform={`rotate(${j % 2 ? 38 : 142} ${n1(q[0])} ${n1(q[1])})`} />); }
    }
  } else {
    body.push(<ellipse key="crown0" cx={n1(top[0])} cy={n1(top[1] - 4)} rx={36} ry={14} fill={c.leaf} />);
    body.push(<ellipse key="crown1" cx={n1(top[0] + first * 6)} cy={n1(top[1] - 18)} rx={22} ry={10} fill={c.leaf} />);
  }
  return { height: H + 54, body, twigs };
}

/* ---------- Plants that rise from the ground in a clump: lotus, fern, moss ---------- */
type ClumpKind = "lotus" | "fern" | "moss";
function stalk(kind: ClumpKind, base: P, ctrl: P, tip: P, s: number, i: number, c: PlantColours, small: number): ReactNode[] {
  const node: ReactNode[] = [];
  if (kind === "lotus") {
    node.push(<path key="b" d={curve(base, ctrl, tip)} fill="none" stroke={c.stem} strokeWidth={4 * small} strokeLinecap="round" />);
    if (i % 3 === 1) {
      for (const [k, deg] of [-150, -122, -58, -30, -106, -74, -90].entries()) node.push(<path key={"p" + k} d={blade([tip[0], tip[1] + 4], rad(deg), (k < 4 ? 30 : 40) * small, 10 * small)} fill={c.bloom} />);
      node.push(<circle key="c" cx={n1(tip[0])} cy={n1(tip[1] - 4)} r={6 * small} fill={c.bud} />);
    } else {
      node.push(<ellipse key="pad" cx={n1(tip[0])} cy={n1(tip[1])} rx={44 * small} ry={15 * small} fill={c.leaf} />);
      node.push(<path key="cut" d={`M${n1(tip[0])} ${n1(tip[1])}L${n1(tip[0] + s * 46 * small)} ${n1(tip[1] - 5 * small)}`} stroke={c.stem} strokeWidth={2} strokeLinecap="round" opacity={0.55} />);
      node.push(<ellipse key="shine" cx={n1(tip[0] - s * 14 * small)} cy={n1(tip[1] - 4 * small)} rx={13 * small} ry={3.4 * small} fill={c.bud} opacity={0.7} />);
    }
  } else if (kind === "fern") {
    node.push(<path key="b" d={curve(base, ctrl, tip)} fill="none" stroke={c.stem} strokeWidth={3 * small} strokeLinecap="round" />);
    for (let u = 0.22, k = 0; u <= 0.97; u += 0.065, k++) {
      const q = quad(base, ctrl, tip, u), q2 = quad(base, ctrl, tip, u + 0.01), dir = Math.atan2(q2[1] - q[1], q2[0] - q[0]), size = 38 * small * (1 - 0.72 * ((u - 0.22) / 0.75));
      node.push(<path key={"l" + k} d={blade(q, dir + rad(64), size, size * 0.2)} fill={c.leaf} />);
      node.push(<path key={"r" + k} d={blade(q, dir - rad(64), size, size * 0.2)} fill={c.leaf} />);
    }
    const q = quad(base, ctrl, tip, 0.98);
    node.push(<path key="tip" d={blade(q, Math.atan2(tip[1] - q[1], tip[0] - q[0]), 16 * small, 4 * small)} fill={c.bloom} />);
  } else {
    node.push(<path key="b" d={curve(base, ctrl, tip)} fill="none" stroke={c.stem} strokeWidth={2.2} strokeLinecap="round" />);
    const turn = (Math.atan2(tip[1] - ctrl[1], tip[0] - ctrl[0]) * 180) / Math.PI + 90;
    node.push(<ellipse key="cap" cx={n1(tip[0])} cy={n1(tip[1])} rx={7 * small} ry={12 * small} fill={c.bloom} transform={`rotate(${n1(turn)} ${n1(tip[0])} ${n1(tip[1])})`} />);
    node.push(<circle key="lid" cx={n1(tip[0] + Math.sin(rad(turn)) * 12 * small)} cy={n1(tip[1] - Math.cos(rad(turn)) * 12 * small)} r={3.4 * small} fill={c.bud} />);
  }
  return node;
}
function clump(kind: ClumpKind, rand: () => number, n: number, c: PlantColours): Grown {
  const H = PLANT_BASE_H + n * PLANT_STEP, first = rand() < 0.5 ? 1 : -1, body: ReactNode[] = [];
  if (kind === "lotus") {
    body.push(<ellipse key="w0" cx={0} cy={4} rx={96 + n * 4} ry={13} fill="none" stroke={c.leaf} strokeWidth={3} opacity={0.7} />);
    body.push(<ellipse key="w1" cx={6} cy={4} rx={52 + n * 2} ry={7} fill="none" stroke={c.leaf} strokeWidth={3} opacity={0.7} />);
  } else body.push(<ellipse key="ground" cx={0} cy={3} rx={70 + n * 3} ry={9} fill={c.stem} opacity={0.22} />);
  /* A few short stalks that hold nothing, so that even a new plant is a plant. */
  for (let k = 0; k < 4; k++) {
    const s = k % 2 ? -first : first, h = 46 + k * 15 + rand() * 12, base: P = [s * (6 + k * 5), 0], tip: P = [s * (58 + k * 16 + rand() * 10), -h];
    body.push(<g key={"x" + k} opacity={0.85}>{stalk(kind, base, [base[0] + s * 4, -h * 0.8], tip, s, k * 3, c, 0.62)}</g>);
  }
  if (kind === "moss") for (let k = 0; k < 9; k++) { const x = -112 + k * 28 + rand() * 10; body.push(<circle key={"m" + k} cx={n1(x)} cy={n1(-2 - rand() * 8)} r={n1(22 + rand() * 14)} fill={c.leaf} />); }
  const twigs: Twig[] = [];
  for (let i = 0; i < n; i++) {
    const s = (i % 2 ? -first : first) as 1 | -1, rank = n - 1 - i, h = 120 + ((H - PLANT_BASE_H) * (i + 1)) / n;
    const base: P = [s * (3 + rand() * 9), 0], tip: P = [s * (30 + rank * 19 + rand() * 8), -h], ctrl: P = [base[0] + s * 2, -h * 0.74];
    twigs.push({ root: base, tip, side: s, reach: kind === "lotus" ? (i % 3 === 1 ? 36 : 50) : kind === "fern" ? 18 : 16, node: stalk(kind, base, ctrl, tip, s, i, c, 1) });
  }
  return { height: (n ? 120 + H - PLANT_BASE_H : 110) + 50, body, twigs };
}

/** Grows plant number `species` for the place with this seed, with `n` branches. */
export function grow(species: number, seed: number, n: number, c: PlantColours): Grown {
  const kind = PLANTS[plantNo(species)], rand = rng(seed * 7 + plantNo(species));
  return kind === "lotus" || kind === "fern" || kind === "moss" ? clump(kind, rand, n, c) : tree(kind, rand, n, c);
}
