/* The things a home space can be furnished with. For now it is a garden, drawn with the garden's own pen (pen.ts):
   few lines, soft closed shapes, single lines for thin things, after nendo's sketches.
   Each drawing stands on 0, 0 with up as negative y, inside its own box. To change one, edit its function. */
import { GARDEN_PEN, SPRITE_RES, THING_SIZE } from "../config";
import { sprite, type Pen, type Sprite } from "../sketch/ink";
import { bent, dot, loop, petal, ring, scribble, shape, stroke, type P } from "./pen";

type Box = { w: number; h: number; ox: number; oy: number };
const TALL: Box = { w: 280, h: 340, ox: 140, oy: 318 };
const between = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Petals around a middle, the first one pointing along `turn`. */
const flower = (p: Pen, x: number, y: number, len: number, n: number, turn: number) => { for (let i = 0; i < n; i++) petal(p, x, y, turn + i * 6.2832 / n, len, len * 0.62); };

export const THINGS: Record<string, { name: string; box: Box; draw: (p: Pen) => void; label?: P }> = {
  tree: {
    name: "a tree", box: TALL,
    draw(p) {
      loop(p, [[-4, -122], [-58, -136], [-86, -196], [-60, -258], [0, -284], [60, -260], [88, -198], [62, -138]], true);
      /* The trunk shows through, with one branch */
      stroke(p, [[0, 0], [-2, -70], [1, -172]]);
      stroke(p, [[0, -130], [14, -152], [30, -170]]);
      scribble(p, 16, 54);
    },
  },
  pine: {
    name: "a pine", box: TALL,
    draw(p) {
      shape(p, [[0, -296], [72, -72], [-72, -72]], true, 16);
      stroke(p, [[0, -72], [1, 0]]);
      scribble(p, 14, 48);
    },
  },
  birdhouse: {
    name: "a birdhouse", box: TALL,
    draw(p) {
      stroke(p, [[0, 0], [1, -150]]);
      shape(p, [[-44, -150], [-44, -226], [0, -272], [44, -226], [44, -150]], true, 8);
      ring(p, 0, -210, 13);
      stroke(p, [[-9, -178], [9, -178]]);
      /* Someone small, looking up at it */
      loop(p, [[46, -18], [52, -30], [66, -34], [78, -26], [80, -14], [68, -6], [54, -8]], true);
      stroke(p, [[47, -19], [34, -27]]);
      stroke(p, [[79, -25], [90, -23], [80, -19]]);
      dot(p, 71, -25, 1.7);
      stroke(p, [[60, -7], [60, 0]]); stroke(p, [[68, -6], [69, 0]]);
      scribble(p, -62, 44);
    },
  },
  blanket: {
    name: "a picnic blanket", box: { w: 430, h: 200, ox: 215, oy: 158 },
    draw(p) {
      const A: P = [-184, -28], B: P = [30, -94], C: P = [190, -40], D: P = [-28, 32];
      shape(p, [A, B, C, D], false, 10);
      for (const t of [1 / 3, 2 / 3]) { stroke(p, [between(A, B, t), between(D, C, t)]); stroke(p, [between(A, D, t), between(B, C, t)]); }
      /* A basket, and an apple that rolled out of it */
      shape(p, [[4, -64], [10, -30], [58, -30], [64, -64]], true, 6);
      stroke(p, [[8, -64], [13, -90], [34, -103], [55, -90], [60, -64]]);
      ring(p, -88, -24, 11, 11, true);
      stroke(p, [[-88, -35], [-84, -44]]);
    },
  },
  swing: {
    name: "a swing", box: { w: 320, h: 300, ox: 160, oy: 278 },
    draw(p) {
      bent(p, [[-102, 0], [-92, -236], [92, -236], [102, 0]], 20);
      /* One swing hanging still */
      stroke(p, [[-50, -236], [-50, -80]]); stroke(p, [[-18, -236], [-18, -80]]);
      shape(p, [[-60, -80], [-8, -80], [-8, -70], [-60, -70]], true, 4);
      /* and one that someone has just left */
      stroke(p, [[30, -236], [58, -94]]); stroke(p, [[60, -236], [88, -86]]);
      shape(p, [[48, -98], [98, -84], [95, -74], [45, -88]], true, 4);
      stroke(p, [[112, -104], [121, -86], [122, -66]]); stroke(p, [[128, -92], [133, -80], [133, -68]]);
      scribble(p, -36, 66);
    },
  },
  bench: {
    name: "a bench", box: { w: 270, h: 180, ox: 135, oy: 158 },
    draw(p) {
      shape(p, [[-90, -126], [90, -126], [90, -90], [-90, -90]], true, 8);
      stroke(p, [[-68, -90], [-68, -60]]); stroke(p, [[68, -90], [68, -60]]);
      shape(p, [[-102, -60], [102, -60], [102, -46], [-102, -46]], true, 6);
      stroke(p, [[-82, -46], [-86, 0]]); stroke(p, [[82, -46], [86, 0]]);
      scribble(p, -30, 58);
    },
  },
  flowers: {
    name: "flowers", box: { w: 160, h: 170, ox: 80, oy: 150 },
    draw(p) {
      stroke(p, [[0, 0], [-4, -48], [2, -108]]); flower(p, 2, -110, 24, 5, -Math.PI / 2);
      stroke(p, [[-8, 0], [-24, -34], [-36, -72]]); flower(p, -37, -74, 16, 5, -1.2);
      stroke(p, [[8, 0], [26, -30], [38, -58]]); flower(p, 39, -60, 15, 4, -0.9);
      petal(p, -2, -36, -0.5, 26, 13);
    },
  },
  /* The sign says whose space this is. Its words are written over the drawing, at `label`. */
  sign: {
    name: "a sign", box: { w: 280, h: 240, ox: 70, oy: 218 }, label: [62, -152],
    draw(p) {
      stroke(p, [[0, 0], [1, -126]]);
      shape(p, [[-24, -178], [150, -178], [176, -152], [150, -126], [-24, -126]], true, 8);
      scribble(p, 14, 48);
    },
  },
};
export type Kind = keyof typeof THINGS;
export const KINDS = Object.keys(THINGS).filter(k => k !== "sign");

/* A tuft of grass, a few of which are scattered over the ground. Three, so they don't look stamped. */
export const TUFT_BOX: Box = { w: 40, h: 30, ox: 20, oy: 26 };
const TUFTS: ((p: Pen) => void)[] = [
  p => stroke(p, [[-12, 0], [-8, -12], [-4, -1], [0, -17], [4, -1], [9, -12], [13, 0]]),
  p => { stroke(p, [[-6, 0], [-7, -7], [-10, -13]]); stroke(p, [[0, 0], [0, -9], [2, -18]]); stroke(p, [[6, 0], [8, -6], [12, -12]]); },
  p => stroke(p, [[-9, -1], [-5, -14], [-1, 0], [4, -11], [8, -1]]),
];

/* Each drawing is made once per variant and kept. A few variants per kind, so two trees are not the same tree. */
const VARIANTS = 3;
const made = new Map<string, Sprite>();
export function thingSprite(kind: string, variant: number): Sprite {
  const t = THINGS[kind] ?? THINGS.tree, key = `homespace/${kind}/${variant % VARIANTS}`;
  let s = made.get(key);
  /* Drawn finer and with a thinner pen than its numbers say, because it is shown larger: the line keeps its weight on screen. */
  if (!s) made.set(key, s = sprite(key, t.box.w, t.box.h, t.box.ox, t.box.oy, SPRITE_RES * THING_SIZE, GARDEN_PEN.width / THING_SIZE, 0, t.draw));
  return s;
}
let tufts: Sprite[] | null = null;
export const tuftSprites = () => tufts ??= TUFTS.map((draw, i) => sprite("homespace/tuft/" + i, TUFT_BOX.w, TUFT_BOX.h, TUFT_BOX.ox, TUFT_BOX.oy, SPRITE_RES * 2, GARDEN_PEN.width * 0.8, 0, draw));

/** Which of a kind's variants a thing gets, from its id, so it is the same drawing every time. */
export function variantOf(id: string): number { let n = 0; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0; return n % VARIANTS; }

/** A drawing made small for the shelf, with a pen thick enough to still be a line at that size. */
export function paintSmall(cv: HTMLCanvasElement | null, kind: string, px: number) {
  if (!cv || cv.dataset.done === kind) return;
  const t = THINGS[kind] ?? THINGS.tree, fit = px / Math.max(t.box.w, t.box.h), res = fit * Math.max(2, devicePixelRatio || 1);
  const s = sprite("homespace/small/" + kind, t.box.w, t.box.h, t.box.ox, t.box.oy, res, 1.25 / fit, 0, t.draw);
  cv.width = s.cv.width; cv.height = s.cv.height; cv.dataset.done = kind;
  cv.style.width = t.box.w * fit + "px"; cv.style.height = t.box.h * fit + "px";
  cv.getContext("2d")!.drawImage(s.cv, 0, 0);
}

/** Puts a drawing into a canvas element of the interface. (A canvas, not a picture, so a site's rules about pictures can't block it.) */
export function paint(cv: HTMLCanvasElement | null, kind: string, variant: number) {
  if (!cv || cv.dataset.done === kind + variant) return;
  const s = thingSprite(kind, variant);
  cv.width = s.cv.width; cv.height = s.cv.height; cv.dataset.done = kind + variant;
  cv.getContext("2d")!.drawImage(s.cv, 0, 0);
}
