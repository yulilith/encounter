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
import { columnOf, wrapLabel } from "./label";
import { PLANT_BASE_H, PLANT_LABEL_GAP_PX, PLANT_BAR_LEADING, PLANT_BAR_PAD_PX, PLANT_BAR_PX, PLANT_LABEL_LEADING, PLANT_LABEL_PX, PLANT_STEP, COMPOSE_LEAN, COMPOSE_OFF_MAX, COMPOSE_OFF_MIN, PHOTO_SIZE_MIN, PHOTO_SIZE_CURVE, PHOTO_SPROUT, PHOTO_SPROUT_WIDTH, PHOTO_RISE_MARGIN_PX } from "../config";
import orchidUrl from "./orchid.png";
import tulipUrl from "./tulip.png";
import foxgloveUrl from "./foxglove.png";
import larkspurUrl from "./larkspur.png";
import pineUrl from "./pine.png";
import mapleUrl from "./maple.png";
import oakUrl from "./oak.png";
import acaciaUrl from "./acacia.png";
import shots from "./photo-plants.json";

export const PLANTS = ["tall", "round", "tiered", "slender", "orchid", "tulip", "foxglove", "pine", "maple", "oak", "acacia", "larkspur"] as const;
/* The first four are the drawn trees from before the photographs. Nobody is given one any more: a plant that was one becomes a photographed plant (oak, maple, pine, larkspur). */
const DRAWN_NOW = [9, 8, 7, 11];
export const plantNo = (i: number) => { const n = ((Math.round(i) % PLANTS.length) + PLANTS.length) % PLANTS.length; return n < DRAWN_NOW.length ? DRAWN_NOW[n] : n; };
export const nextPlantNo = (i: number) => { const n = plantNo(i) + 1; return n >= PLANTS.length ? DRAWN_NOW.length : n; };
export const BAR_FONT = `400 ${PLANT_BAR_PX}px "Overprint TM", "Helvetica Neue", Helvetica, Arial, sans-serif`;   // Overprint is read from the fonts installed on this computer; without it the words fall back to Helvetica
export const LABEL_FONT = `500 ${PLANT_LABEL_PX}px "Helvetica Neue", Helvetica, Arial, sans-serif`;

type P = [number, number];
type Lump = { x: number; y: number; r: number; born: number };
type Limb = { a: P; b: P; w: number; born: number };
/** `pad` is how far past its tip a twig's own things reach (an orchid's flower sits there), so its words start after them. */
export type Twig = { root: P; bend: P; tip: P; side: 1 | -1; buds: { u: number; off: number; r: number }[]; born: number; pad: number; turn?: number };
/** A photographed plant: which one, where the photograph sits in drawing units, how many of its flowers are open, and what a wall window looks at. */
type Photo = { name: string; box: [number, number, number, number]; shown: number; view: number[]; room?: number; size: number; rise: number };
export type Tree = { height: number; top: number; lean: number; lumps: Lump[]; limbs: Limb[]; twigs: Twig[]; reach: number; photo?: Photo };

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const pop = (t: number) => { t = clamp01(t); const s = 1.4; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };   // overshoots a little, then settles
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const quad = (a: P, c: P, b: P, t: number): P => lerp(lerp(a, c, t), lerp(c, b, t), t);
export const spin = (p: P, a: number): P => (a ? [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)] : p);

/* ---------- Photographed plants ----------
   Not drawn: photographs (made into plates by scripts/photo-plates.py; sources and credits are in photo-plants.json),
   which the print pushes through its screen of lines. The stem and leaves are always there; each kept passage opens one
   of the flowers, with its words at the end of a fine line beside it. A plant shows as many passages as its photograph
   has flowers. */
type Shot = { box: number[]; foot: number[]; tall: number; view: number[]; room?: number; flowers: number[][]; sprout?: number[] };   // sprout: [how much of the width, how much of the height] shows with nothing kept, where the plant's own shape needs other than config's
const SHOTS = shots as unknown as Record<string, Shot>;
const URLS: Record<string, string> = { orchid: orchidUrl, tulip: tulipUrl, foxglove: foxgloveUrl, larkspur: larkspurUrl, pine: pineUrl, maple: mapleUrl, oak: oakUrl, acacia: acaciaUrl };
/** A photograph cut into pieces: the stem and leaves, and each flower by itself (`x`, `y` say where the piece sits). */
type Piece = { c: HTMLCanvasElement; x: number; y: number };
const cut: Record<string, { stem: Piece; flowers: Piece[] }> = {};
let arrived = 0; const waiting = new Set<() => void>();
/** How many photographs have arrived, and a way to hear when one does (returns how to stop listening). */
export const photosReady = () => arrived;
export const whenPhoto = (f: () => void) => { waiting.add(f); return () => { waiting.delete(f); }; };
function cutUp(name: string, img: HTMLImageElement) {
  const sh = SHOTS[name], w = img.naturalWidth, h = img.naturalHeight;
  const all = document.createElement("canvas"); all.width = w; all.height = h;
  const actx = all.getContext("2d", { willReadFrequently: true })!; actx.drawImage(img, 0, 0);
  const px = actx.getImageData(0, 0, w, h).data;
  const piece = (x0: number, y0: number, x1: number, y1: number, id: number): Piece => {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1));
    const c = document.createElement("canvas"); c.width = Math.max(1, x1 - x0); c.height = Math.max(1, y1 - y0);
    const out = new ImageData(c.width, c.height);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4, a = px[i + 3];
      if (a < 24 || Math.round(px[i + 1] / 20) !== id) continue;
      const o = ((y - y0) * c.width + (x - x0)) * 4; out.data[o + 2] = px[i + 2]; out.data[o + 3] = a;   // only the blue channel: ink printed in lines (ink.ts)
    }
    c.getContext("2d")!.putImageData(out, 0, 0);
    return { c, x: x0, y: y0 };
  };
  cut[name] = {
    stem: piece(0, 0, w, h, 0),
    flowers: sh.flowers.map(([x, y, rx, ry], i) => piece(x - sh.box[0] - rx, y - sh.box[1] - ry, x - sh.box[0] + rx + 1, y - sh.box[1] + ry + 1, i + 1)),
  };
  arrived++; waiting.forEach(f => f());
}
if (typeof Image !== "undefined") for (const name of Object.keys(URLS)) { const img = new Image(); img.onload = () => cutUp(name, img); img.src = URLS[name]; }

function photographed(name: string, n: number): Tree {
  const sh = SHOTS[name], w = sh.box[2] - sh.box[0], h = sh.box[3] - sh.box[1], s = sh.tall / h;
  const at = (x: number, y: number): P => [(x - sh.foot[0]) * s, (y - sh.foot[1]) * s];
  const shown = Math.min(n, sh.flowers.length), twigs: Twig[] = [];
  for (let i = 0; i < shown; i++) {
    const [x, y, rx, ry, lx, ly, side] = sh.flowers[i], d = Math.hypot(lx - x, ly - y) || 1, r = Math.min(rx, ry) * 0.45;
    const root = at(x + ((lx - x) / d) * r, y + ((ly - y) / d) * r), tip = at(lx, ly);
    twigs.push({ root, bend: lerp(root, tip, 0.5), tip, side: side as 1 | -1, buds: [], born: growSpan(shown) * (0.25 + 0.75 * clamp01((sh.box[3] - y) / h)), pad: 0 });   /* its label comes as the rising plant reaches it */
  }
  const o = at(sh.box[0], sh.box[1]), total = sh.flowers.length;
  /* Its stage: how large it is, and how far up its stem or trunk has come, both from how many passages it holds. */
  const size = PHOTO_SIZE_MIN + (1 - PHOTO_SIZE_MIN) * Math.pow(shown / total, PHOTO_SIZE_CURVE);
  let rise = sh.sprout?.[1] ?? PHOTO_SPROUT;
  if (shown >= total) rise = 1;
  else if (shown > 0) { let top = h; for (let i = 0; i < shown; i++) top = Math.min(top, sh.flowers[i][1] - sh.flowers[i][3] - sh.box[1] - PHOTO_RISE_MARGIN_PX); rise = clamp01(Math.max(sh.sprout?.[1] ?? PHOTO_SPROUT, (h - top) / h)); }
  return { height: sh.tall, top: sh.tall + 8, lean: 0, lumps: [], limbs: [], twigs, reach: w * s, photo: { name, box: [o[0], o[1], w * s, h * s], shown, view: sh.view, room: sh.room, size, rise } };
}
/** How long a photographed plant takes to come up, in the measure growth is told in: longer the more it holds. */
const growSpan = (shown: number) => Math.min(1, 0.34 + 0.07 * shown);
let scratch: HTMLCanvasElement | null = null;
/** The photograph, as much of it as has grown: the stem and leaves from the ground up, everything below one rising line. */
function paintPhoto(ctx: CanvasRenderingContext2D, ph: Photo, g: number) {
  const parts = cut[ph.name]; if (!parts) return;
  const sh = SHOTS[ph.name], s = ph.box[2] / (sh.box[2] - sh.box[0]);
  const m = (scratch ??= document.createElement("canvas")), c = m.getContext("2d")!;
  const put = (pc: Piece, mask: null | ((w: number, h: number) => void)) => {
    const x = ph.box[0] + pc.x * s, y = ph.box[1] + pc.y * s, w = pc.c.width * s, h = pc.c.height * s;
    if (!mask) { ctx.drawImage(pc.c, x, y, w, h); return; }
    m.width = pc.c.width; m.height = pc.c.height; c.globalCompositeOperation = "source-over";
    mask(m.width, m.height); c.globalCompositeOperation = "source-in"; c.drawImage(pc.c, 0, 0);
    ctx.drawImage(m, x, y, w, h);
  };
  ctx.globalCompositeOperation = "lighter";
  /* It grows the way a plant does: from the ground up, all of it below one rising line, flowers and leaves with the stem.
     Nothing opens from its middle and nothing is left out below the line (Lilith, 11 December 2026). */
  const up = ease(g / growSpan(ph.shown)) * ph.rise, tall = sh.box[3] - sh.box[1];
  const line = tall * (1 - up * 1.12), fade = tall * 0.12;
  const below = (pc: Piece, column: boolean) => up >= 1 ? null : (w: number, h: number) => {
    const y = line - pc.y, soft = c.createLinearGradient(0, y, 0, y + fade); soft.addColorStop(0, "rgba(255,255,255,0)"); soft.addColorStop(1, "#fff");
    c.fillStyle = soft;
    /* With nothing kept it is a sprout: only what stands right over the foot, not the ends of boughs that happen to hang low. */
    if (column) { const fx = sh.foot[0] - sh.box[0] - pc.x, half = (sh.box[2] - sh.box[0]) * (sh.sprout?.[0] ?? PHOTO_SPROUT_WIDTH) / 2; c.fillRect(fx - half, 0, half * 2, h); }
    else c.fillRect(0, 0, w, h);
  };
  put(parts.stem, below(parts.stem, ph.shown === 0));
  if (ph.shown > 0) parts.flowers.forEach(pc => { if (pc.y + pc.c.height > line) put(pc, pc.y > line + fade ? null : below(pc, false)); });   /* all of it that stands below the line */
}

export function grow(habit: number, seed: number, n: number): Tree {
  const kind = PLANTS[plantNo(habit)], rand = rng(seed * 7 + plantNo(habit) * 101);
  if (kind in URLS) return photographed(kind, n);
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

export type Label = { text: string; wear: number; fresh: boolean; on: boolean; bar?: boolean; plain?: boolean };   // bar: the words are knocked out of a solid bar of ink. plain (with bar): the same words in ink, with no bar
export type Plate = {
  w: number; h: number;       // the size of the picture, in screen pixels
  dpr: number;                // canvas pixels to a screen pixel
  k: number;                  // screen pixels to a drawing unit
  tilt?: number;              // the whole plant leans by this much about its foot (radians, to the right if positive)
  ox: number; oy: number;     // where the foot of the tree is, in screen pixels
  g: number;                  // how far it has grown: 0 nothing, 1 a grown tree, more while late twigs arrive
  seed: number;
  labels?: Label[];           // the words at the end of each twig, if they are to be drawn
  bare?: boolean;             // a photographed plant without the lines that lead to its words (a window on the wall has no words)
};

/** Draws the plate for a tree: red where there is solid ink, green where there is foliage. */
export function paint(ctx: CanvasRenderingContext2D, tree: Tree, o: Plate) {
  const { dpr, k, ox, oy, g } = o;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalCompositeOperation = "lighter";
  const solid = (v = 1) => `rgb(${Math.round(255 * v)},0,0)`;

  /* ----- The ground: grass along the whole width, and a wild flower here and there. No line under it (Lilith, 11 December 2026). ----- */
  /* A photographed plant has no ground: its photograph runs off the bottom of the page. */
  if (!tree.photo) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const gs = Math.min(1.15, Math.max(0.5, k)), cell = 22 * gs, up = ease(g / 0.3);
  ctx.fillStyle = solid(); ctx.strokeStyle = solid(); ctx.lineCap = "round";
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
  }

  /* ----- The tree, in its own units ----- */
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
  if (o.tilt) ctx.rotate(o.tilt);
  const thin = (w: number) => Math.max(w, 1.15 / k);        // nothing thinner than about a pixel
  const H = tree.height, rise = ease(g / 0.7), topY = -H * rise, trunkX = (y: number) => tree.lean * Math.min(1, -y / H);
  const w0 = thin(4.2 + H / 110), w1 = thin(2.2);
  const open: number[] = [];
  ctx.fillStyle = solid();
  ctx.beginPath();
  if (!tree.photo) {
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
    if (o.bare && tree.photo) { open[i] = clamp01((g - born) / 0.3); return; }
    const strong = label ? 0.58 + 0.42 * label.wear : 1, ink = solid(strong);
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = thin(tree.photo ? 1.1 : 1.45);
    ctx.beginPath(); ctx.moveTo(t.root[0], t.root[1]);
    for (let j = 1; j <= 14; j++) { const q = quad(t.root, t.bend, t.tip, (p * j) / 14); ctx.lineTo(q[0], q[1]); }
    ctx.stroke();
    for (const b of t.buds) {
      if (b.u > p) continue;
      const q = quad(t.root, t.bend, t.tip, Math.min(1, b.u)), size = Math.max(b.r, 1.3 / k) * pop((p - b.u) / 0.2 + 0.4);
      ctx.beginPath(); ctx.ellipse(q[0], q[1] + b.off, size * 1.25, size * 0.85, t.side * -0.5, 0, 7); ctx.fill();
    }
    if (tree.photo) open[i] = clamp01((g - born) / 0.3);
    if (p >= 1) { ctx.beginPath(); ctx.arc(t.tip[0], t.tip[1], Math.max(1.9, 1.4 / k), 0, 7); ctx.fill(); }
    const end = spin(t.tip, o.tilt ?? 0);
    if (label) words.push({ x: ox + (end[0] + t.side * t.pad) * k + t.side * PLANT_LABEL_GAP_PX, y: oy + end[1] * k, side: t.side, label, show: clamp01((g - born - 0.17) / 0.14) });
  });

  if (tree.photo) paintPhoto(ctx, tree.photo, g);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = LABEL_FONT; ctx.textBaseline = "middle";
  for (const w of words) {
    if (w.show <= 0) continue;
    if (w.label.bar) {
      /* Set as a diagram is annotated: each line is a solid bar of ink with the words left out of it, so the paper shows
         through them. The one under your pointer is turned inside out: an outlined bar with the words in ink. */
      ctx.save(); ctx.font = BAR_FONT; (ctx as unknown as { letterSpacing: string }).letterSpacing = `${PLANT_BAR_PX * 0.05}px`;
      const room = (w.side > 0 ? o.w - w.x : w.x) - 10 - PLANT_BAR_PAD_PX * 2, lines = wrapLabel(w.label.text.toUpperCase(), columnOf(room), s => ctx.measureText(s).width);
      const lead = PLANT_BAR_PX * PLANT_BAR_LEADING, tall = PLANT_BAR_PX + 5.5, ink = solid(0.72 + 0.28 * w.label.wear);
      /* A branch that grew since you last looked carries a small mark after its last word. */
      if (w.label.fresh && lines.length) lines[lines.length - 1] += "\u00a0●";
      lines.forEach((said, n) => {
        const shown = clamp01(w.show * lines.length - n); if (shown <= 0) return;
        const width = ctx.measureText(said).width + PLANT_BAR_PAD_PX * 2, x0 = w.side > 0 ? w.x : w.x - width, y = w.y + (n - (lines.length - 1) / 2) * lead;
        ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, y - lead / 2, (width + 4) * shown, lead); ctx.clip();
        ctx.globalCompositeOperation = "source-over"; ctx.textAlign = "left";
        if (w.label.on) { ctx.fillStyle = "rgb(0,0,0)"; ctx.fillRect(x0, y - tall / 2, width, tall); ctx.strokeStyle = solid(); ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 0.75, y - tall / 2 + 0.75, width - 1.5, tall - 1.5); ctx.fillStyle = solid(); }
        else if (w.label.plain) ctx.fillStyle = ink;
        else { ctx.fillStyle = ink; ctx.fillRect(x0, y - tall / 2, width, tall); ctx.fillStyle = "rgb(0,0,0)"; }
        ctx.fillText(said, x0 + PLANT_BAR_PAD_PX, y + 0.5);
        ctx.restore();
      });
      ctx.restore();
      continue;
    }
    /* The words are set in a short column: what would run off the page goes to the next line, and past the last line it is cut. */
    const room = (w.side > 0 ? o.w - w.x : w.x) - 10, lines = wrapLabel(w.label.text, columnOf(room), s => ctx.measureText(s).width);
    const lead = PLANT_LABEL_PX * PLANT_LABEL_LEADING, ink = solid(0.6 + 0.4 * w.label.wear);
    lines.forEach((said, n) => {
      /* The words arrive as if written: from their first letter on, a line at a time. */
      const shown = clamp01(w.show * lines.length - n); if (shown <= 0) return;
      const width = ctx.measureText(said).width, x0 = w.side > 0 ? w.x : w.x - width, y = w.y + (n - (lines.length - 1) / 2) * lead;
      ctx.save();
      ctx.beginPath(); ctx.rect(x0 - 14, y - lead / 2, (width + 28) * shown, lead); ctx.clip();
      ctx.fillStyle = ink; ctx.textAlign = "left"; ctx.fillText(said, x0, y + 0.5);
      /* A branch that grew since you last looked carries a small mark. */
      if (w.label.fresh && n === 0) { const mx = w.side > 0 ? x0 + width + 9 : x0 - 9; ctx.beginPath(); ctx.arc(mx, y, 3, 0, 7); ctx.fill(); }
      /* The one under your pointer is underlined by hand. */
      if (w.label.on) {
        ctx.strokeStyle = solid(); ctx.lineWidth = 1.5; ctx.lineCap = "round"; ctx.beginPath();
        const uy = y + PLANT_LABEL_PX * 0.56;
        ctx.moveTo(x0 - 2, uy + 0.6); ctx.quadraticCurveTo(x0 + width * 0.35, uy - 1.6, x0 + width * 0.62, uy + 0.4); ctx.quadraticCurveTo(x0 + width * 0.85, uy + 1.6, x0 + width + 3, uy - 0.6); ctx.stroke();
      }
      ctx.restore();
    });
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
  const soft = PLANTS[plantNo(habit)] in URLS ? 0.55 : 1;            // a photographed plant has its own lean already
  return { at: 0.5 + side * off, tilt: -side * off * COMPOSE_LEAN * soft * (0.7 + rand() * 0.6) + (rand() - 0.5) * 0.12, zoom: rand(), sink: rand() };
}
/** How far a leaning plant reaches left, right and up from its foot, in drawing units. */
export function span(tree: Tree, tilt: number) {
  let left = 0, right = 0, up = 0;
  const take = (p: P, r = 0) => { const q = spin(p, tilt); left = Math.max(left, -q[0] + r); right = Math.max(right, q[0] + r); up = Math.max(up, -q[1] + r); };
  take([0, -tree.top]);
  for (const l of tree.lumps) take([l.x, l.y], l.r);
  for (const t of tree.twigs) take(t.tip, t.pad);
  if (tree.photo) { const [x, y, w] = tree.photo.box; take([x, y]); take([x + w, y]); take([x, 0]); take([x + w, 0]); }
  return { left, right, up };
}
