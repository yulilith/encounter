/* The sketch layer: landmarks at crossings, your trail behind you, and you. */
import { getStroke } from "perfect-freehand";
import {
  INK_ROUGHNESS, INK_WIDTH, LANDMARK_GAP, PLANT_DROP, PLANT_OPACITY, PLANT_ROW, PLANT_SPACING, OTHER_FOLLOW_RATE, OTHER_OPACITY, OTHER_STILL_MS, LANDMARK_OPACITY, LANDMARK_SCALE, SPRITE_RES, TRAIL_OPACITY, TRAIL_SMOOTHING, TRAIL_STREAMLINE,
  TRAIL_TAPER, TRAIL_THINNING, TRAIL_VIEW_MARGIN, TRAIL_WIDTH, WALKER_ASIDE_GAP, WALKER_ASIDE_RATE, WALKER_BOB, WALKER_LEAN,
  WALKER_INK_WIDTH, WALKER_MOVING_AT, WALKER_OPACITY, WALKER_ROUGHNESS, WALKER_SIZE, WALKER_STRIDE, SHOW_WALKER,
} from "../config";
import { smooth, wrapX, wrapY } from "../engine/math";
import { byId, HUBS, reduce, S } from "../engine/state";
import { others, sharePresence } from "../shared/presence";
import { shared } from "../shared/store";
import { sprite, stamp, type Sprite } from "./ink";
import { LANDMARK_BOX, LANDMARKS, SPROUT_BOX, SPROUTS } from "./landmarks";
import { WALKER_BOX, WALKER_POSES } from "./walker";

/* ---------- Landmarks ---------- */
const landmarkSprites = new Map<string, Sprite>();
function landmarkFor(strand: string, kind: string | undefined): Sprite {
  let s = landmarkSprites.get(strand);
  if (!s) {
    const draw = LANDMARKS[kind ?? ""] ?? LANDMARKS.tree;
    if (!LANDMARKS[kind ?? ""] && import.meta.env.DEV) console.warn(`[sketch] strand "${strand}" names no known drawing ("${kind}"); using the tree`);
    const b = LANDMARK_BOX;
    s = sprite("landmark/" + strand, b.w, b.h, b.ox, b.oy, SPRITE_RES, INK_WIDTH, INK_ROUGHNESS, draw);
    landmarkSprites.set(strand, s);
  }
  return s;
}

export function drawLandmarks(ctx: CanvasRenderingContext2D, z: number, a: number) {
  const { W, H, cam } = S, scale = z * LANDMARK_SCALE;
  ctx.globalAlpha = a * LANDMARK_OPACITY;
  for (const h of HUBS) {
    const x = W / 2 + wrapX(h.x - cam.x) * z, y = H / 2 + (wrapY(h.y - cam.y) - h.h / 2 - LANDMARK_GAP) * z;
    if (x < -LANDMARK_BOX.w * scale || x > W + LANDMARK_BOX.w * scale || y < -20 || y > H + LANDMARK_BOX.h * scale) continue;
    stamp(ctx, landmarkFor(h.strands[0], h.sketch), x, y, scale);
  }
  ctx.globalAlpha = 1;
}

/* ---------- Plants: a sprout for every line someone left ---------- */
let sprouts: Sprite[] | null = null;
export function drawPlants(ctx: CanvasRenderingContext2D, z: number, a: number) {
  if (!shared.lines.length) return;
  const { W, H, cam } = S, b = SPROUT_BOX;
  sprouts ??= SPROUTS.map((draw, i) => sprite("sprout/" + i, b.w, b.h, b.ox, b.oy, SPRITE_RES * 1.5, INK_WIDTH, INK_ROUGHNESS * 0.6, draw));
  ctx.globalAlpha = a * PLANT_OPACITY;
  const beside = new Map<string, number>();
  for (const l of shared.lines) {
    /* A sprout stands under its thing's card, in a row with the others left there. The card grows
       as lines are added, so the row is measured from the card as it is now; the saved spot is
       only used if the thing is no longer in the world. */
    const c = byId[l.thing], n = beside.get(l.thing) ?? 0;
    beside.set(l.thing, n + 1);
    const wx = c ? c.x - c.w / 2 + 60 + (n % PLANT_ROW) * PLANT_SPACING : l.x, wy = c ? c.y + c.h / 2 + PLANT_DROP : l.y;
    const x = W / 2 + wrapX(wx - cam.x) * z, y = H / 2 + wrapY(wy - cam.y) * z;
    if (x < -40 || x > W + 40 || y < -10 || y > H + 60) continue;
    let pick = 0;
    for (let i = 0; i < l.id.length; i++) pick = (pick + l.id.charCodeAt(i)) % sprouts.length;
    stamp(ctx, sprouts[pick], x, y, z);
  }
  ctx.globalAlpha = 1;
}

/* ---------- Your trail ---------- */
/* A little unevenness in the line's weight, the same every time for the same step. */
const pressure = (i: number) => 0.5 + 0.22 * Math.sin(i * 1.7) + 0.12 * Math.sin(i * 0.53 + 1);

export function drawTrail(ctx: CanvasRenderingContext2D, z: number, a: number) {
  if (!S.mode || S.myWalk.length < 2) return;
  const { W, H, cam } = S, M = TRAIL_VIEW_MARGIN;
  const runs: number[][][] = [];
  let run: number[][] = [], px = 0, py = 0;
  const add = (x: number, y: number, i: number) => {
    const sx = W / 2 + wrapX(x - cam.x) * z, sy = H / 2 + wrapY(y - cam.y) * z;
    const inView = sx > -M && sx < W + M && sy > -M && sy < H + M;
    const jumped = run.length > 0 && (Math.abs(sx - px) > W * 0.8 || Math.abs(sy - py) > H * 0.8);
    if (!inView || jumped) { if (run.length > 1) runs.push(run); run = []; }
    if (inView) run.push([sx, sy, pressure(i)]);
    px = sx; py = sy;
  };
  S.myWalk.forEach(([x, y], i) => add(x, y, i));
  add(cam.x, cam.y, S.myWalk.length);
  const reachesYou = run.length > 1;
  if (reachesYou) runs.push(run);

  ctx.fillStyle = `rgba(35, 53, 143, ${TRAIL_OPACITY * a})`;
  runs.forEach((r, n) => {
    const outline = getStroke(r, {
      size: TRAIL_WIDTH, thinning: TRAIL_THINNING, smoothing: TRAIL_SMOOTHING, streamline: TRAIL_STREAMLINE,
      simulatePressure: false, last: true, end: { taper: reachesYou && n === runs.length - 1 ? TRAIL_TAPER : 0 },
    });
    if (outline.length < 3) return;
    ctx.beginPath(); ctx.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < outline.length; i++) {
      const [x0, y0] = outline[i], [x1, y1] = outline[(i + 1) % outline.length];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    ctx.closePath(); ctx.fill();
  });
}

/* ---------- The walker ---------- */
let poses: Record<keyof typeof WALKER_POSES, Sprite> | null = null;
function walkerPoses() {
  const b = WALKER_BOX, res = Math.max(2, S.DPR) * WALKER_SIZE;
  return poses ??= {
    idle: sprite("walker/idle", b.w, b.h, b.ox, b.oy, res, WALKER_INK_WIDTH, WALKER_ROUGHNESS, WALKER_POSES.idle),
    stride: sprite("walker/stride", b.w, b.h, b.ox, b.oy, res, WALKER_INK_WIDTH, WALKER_ROUGHNESS, WALKER_POSES.stride),
    pass: sprite("walker/pass", b.w, b.h, b.ox, b.oy, res, WALKER_INK_WIDTH, WALKER_ROUGHNESS, WALKER_POSES.pass),
  };
}

/* ---------- Other walkers, live ---------- */
let othersAt = 0;
/** Everyone else in the field, as fainter figures standing where they are in the world. */
export function drawOthers(ctx: CanvasRenderingContext2D, z: number, a: number) {
  const now = performance.now(), dt = Math.min(0.1, (now - othersAt) / 1000); othersAt = now;
  if (!others.size || !S.mode) return;
  const { W, H, cam } = S, p = walkerPoses(), f = 1 - Math.exp(-dt * OTHER_FOLLOW_RATE);
  for (const o of others.values()) {
    const dx = wrapX(o.tx - o.x) * f, dy = wrapY(o.ty - o.y) * f;
    o.x += dx; o.y += dy;
    const moving = now - o.heardAt < OTHER_STILL_MS || Math.hypot(wrapX(o.tx - o.x), wrapY(o.ty - o.y)) > 4;
    if (moving) o.phase += (Math.hypot(dx, dy) / WALKER_STRIDE) * Math.PI;
    const x = W / 2 + wrapX(o.x - cam.x) * z, y = H / 2 + wrapY(o.y - cam.y) * z;
    if (x < -40 || x > W + 40 || y < -40 || y > H + 60) continue;
    const swing = Math.sin(o.phase);
    const pose = !moving ? p.idle : reduce ? p.stride : Math.abs(swing) > 0.5 ? p.stride : p.pass;
    ctx.save();
    ctx.globalAlpha = a * OTHER_OPACITY;
    ctx.translate(x, y + (moving && !reduce ? -Math.abs(swing) * WALKER_BOB : 0));
    ctx.scale(o.face, 1);
    stamp(ctx, pose, 0, 0, WALKER_SIZE);
    ctx.restore();
  }
}

const walker = { x: 0, y: 0, face: 1, phase: 0, lastX: 0, lastY: 0, at: 0, placed: false };

export function drawWalker(ctx: CanvasRenderingContext2D, z: number) {
  const { W, H, cam, k, met } = S;
  ctx.setTransform(S.DPR, 0, 0, S.DPR, 0, 0); ctx.clearRect(0, 0, W, H);
  sharePresence(walker.face);
  if (!SHOW_WALKER) return;
  const show = smooth(0.6, 1, k);
  if (show < 0.01) { walker.placed = false; return; }
  const poses = walkerPoses();

  const now = performance.now(), dt = Math.min(0.1, (now - walker.at) / 1000); walker.at = now;
  /* You stand at the centre. When you meet something it settles on the centre too,
     so you step to its lower left corner and wait there. */
  let tx = W / 2, ty = H / 2;
  if (met) {
    tx = W / 2 + (wrapX(met.x - cam.x) - met.w / 2) * z - WALKER_ASIDE_GAP;
    ty = H / 2 + (wrapY(met.y - cam.y) + met.h / 2) * z;
  }
  if (!walker.placed) { walker.x = tx; walker.y = ty; walker.placed = true; walker.lastX = cam.x; walker.lastY = cam.y; }
  const f = 1 - Math.exp(-dt * WALKER_ASIDE_RATE);
  walker.x += (tx - walker.x) * f; walker.y += (ty - walker.y) * f;

  /* Steps are counted from the ground you cover, so the bob keeps time with your speed. */
  const moved = Math.hypot(wrapX(cam.x - walker.lastX), wrapY(cam.y - walker.lastY));
  walker.lastX = cam.x; walker.lastY = cam.y;
  const moving = S.jt > WALKER_MOVING_AT && !met;
  if (moving) walker.phase += (moved / WALKER_STRIDE) * Math.PI;
  if (Math.abs(S.head.x) > 0.2 && moving) walker.face = S.head.x < 0 ? -1 : 1;
  const swing = Math.sin(walker.phase);
  const pose = !moving ? poses.idle : reduce ? poses.stride : Math.abs(swing) > 0.5 ? poses.stride : poses.pass;
  const bob = moving && !reduce ? -Math.abs(swing) * WALKER_BOB : 0;

  ctx.save();
  ctx.globalAlpha = show * WALKER_OPACITY;
  ctx.translate(walker.x, walker.y + bob);
  ctx.scale(walker.face, 1);
  ctx.rotate(moving && !reduce ? WALKER_LEAN * Math.min(1, S.jt * 2) : 0);
  stamp(ctx, pose, 0, 0, WALKER_SIZE);
  ctx.restore();
}
