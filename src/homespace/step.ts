/* One tick of your home space, and its ground. Called from the walk loop, which also steers: the same cursor, the
   same speed. Things there answer the way things in the field do: what you are near, or point at, comes clear.
   A page you kept lies tucked small on the ground and comes up when you come near. */
import {
  ENTER_RATE_REDUCED, FOCUS_RATE, HOMESPACE_ARRIVE_SCALE, HOMESPACE_GROUND, HOMESPACE_RATE, HOMESPACE_ROAM, KEPT_LIFT, KEPT_NEAR,
  KEPT_OPEN_AT, KEPT_REST_BLUR, KEPT_REST_OPACITY, KEPT_REST_SCALE, SHOW_CONTOURS, THING_NEAR, THING_OPACITY,
  THING_REST_OPACITY, THING_REST_SCALE, THING_SIZE, TUFT_COUNT, TUFT_OPACITY,
} from "../config";
import { clamp, mix, smooth } from "../engine/math";
import { reduce, S } from "../engine/state";
import { host } from "../host";
import { drawContours } from "../sketch/contours";
import { stamp } from "../sketch/ink";
import { seeded } from "../world/random";
import { THINGS, tuftSprites } from "./drawings";
import { HS, find, shownFor } from "./state";

let world: HTMLElement | null = null, visible = false;

/** Where a point of the screen lies in your space. */
export const toSpace = (sx: number, sy: number): [number, number] => [HS.cam.x + (sx - S.W / 2) / HS.z, HS.cam.y + (sy - S.H / 2) / HS.z];

/** Walking there: the walk loop hands over how far you went this tick. Your space has edges; the field beyond is for later. */
export function travelHome(rx: number, ry: number) {
  HS.cam.x = clamp(HS.cam.x + rx, -HOMESPACE_ROAM[0], HOMESPACE_ROAM[0]);
  HS.cam.y = clamp(HS.cam.y + ry, -HOMESPACE_ROAM[1], HOMESPACE_ROAM[1]);
}

export function stepHome(dt: number) {
  HS.k += ((HS.on ? 1 : 0) - HS.k) * (1 - Math.exp(-dt * (reduce ? ENTER_RATE_REDUCED : HOMESPACE_RATE)));
  if (!world?.isConnected) { world = host.root.getElementById("homeWorld"); visible = false; }
  if (!world) return;
  const hk = HS.k, here = HS.on || hk > 0.004;
  if (here !== visible) { visible = here; world.style.visibility = here ? "visible" : "hidden"; }
  if (!here) return;
  const { W, H } = S, z = HS.z = mix(1, S.Zm, S.k) * mix(HOMESPACE_ARRIVE_SCALE, 1, hk);
  world.style.transform = `translate(${W / 2 - HS.cam.x * z}px, ${H / 2 - HS.cam.y * z}px) scale(${z})`;
  world.style.opacity = String(smooth(0.15, 0.95, hk));
  world.style.pointerEvents = HS.on ? "" : "none";

  /* Something you are carrying across the ground stays under the cursor. */
  const d = HS.drag, [px, py] = toSpace(S.ptr.x, S.ptr.y);
  if (d?.from === "ground" && d.moved) { const it = find(d.what, d.id); if (it) { it.x = px + d.ox; it.y = py + d.oy; } }

  const ease = Math.min(1, dt * FOCUS_RATE);
  const near = (x: number, y: number, range: [number, number]) =>
    1 - smooth(range[0], range[1], Math.min(Math.hypot(x - HS.cam.x, y - HS.cam.y), S.ptrSeen ? Math.hypot(x - px, y - py) : 1e9));

  for (const t of HS.things) {
    const s = shownFor(t.id);
    if (!s.el?.isConnected) { s.el = world.querySelector<HTMLElement>(`[data-thing="${t.id}"]`); s.lastR = -1; if (!s.el) continue; }
    const box = (THINGS[t.kind] ?? THINGS.tree).box, held = d?.from === "ground" && d.id === t.id;
    /* Measured from the drawing's middle, not its feet. */
    s.r += ((held ? 1 : near(t.x, t.y - box.oy * THING_SIZE / 2, THING_NEAR)) - s.r) * ease;
    if (Math.abs(s.r - s.lastR) < 0.004 && t.x === s.lastX && t.y === s.lastY) continue;
    s.lastR = s.r; s.lastX = t.x; s.lastY = t.y;
    s.el.style.transform = `translate(${t.x}px, ${t.y}px) scale(${mix(THING_REST_SCALE, 1, s.r).toFixed(4)})`;
    s.el.style.opacity = String(mix(THING_REST_OPACITY, THING_OPACITY, s.r));
    /* What stands lower on the ground stands in front. */
    s.el.style.zIndex = String(Math.round(t.y + 20000));
    s.el.style.visibility = "visible";
  }
  for (const kpt of HS.kept) {
    const s = shownFor(kpt.id);
    if (!s.el?.isConnected) { s.el = world.querySelector<HTMLElement>(`[data-kept="${kpt.id}"]`); s.lastR = -1; if (!s.el) continue; }
    const held = d?.from === "ground" && d.id === kpt.id;
    s.r += ((held || HS.hover === kpt.id ? 1 : near(kpt.x, kpt.y - 90, KEPT_NEAR)) - s.r) * ease;
    if (Math.abs(s.r - s.lastR) < 0.004 && kpt.x === s.lastX && kpt.y === s.lastY) continue;
    s.lastR = s.r; s.lastX = kpt.x; s.lastY = kpt.y;
    /* It comes up: it grows from where it lies and lifts off the ground. */
    s.el.style.transform = `translate(${kpt.x}px, ${kpt.y - KEPT_LIFT * s.r}px) scale(${mix(KEPT_REST_SCALE, 1, s.r).toFixed(4)})`;
    s.el.style.opacity = String(mix(KEPT_REST_OPACITY, 1, s.r));
    const blur = (1 - s.r) * KEPT_REST_BLUR;
    s.el.style.filter = blur < 0.4 ? "none" : `blur(${blur.toFixed(1)}px)`;
    s.el.classList.toggle("up", s.r > KEPT_OPEN_AT);
    /* Something that has come up lies over what is still tucked away. */
    s.el.style.zIndex = String(Math.round(kpt.y + 20000) + (s.r > 0.5 ? 40000 : 0));
    s.el.style.visibility = "visible";
  }
}

/** True when the cursor is on a kept page that has come up: a click there opens it, and the cursor opens to say so. */
export const overKept = () => HS.on && !HS.drag && !!HS.hover && shownFor(HS.hover).r > KEPT_OPEN_AT;

/* Tufts of grass, the same every time. */
let tufts: [number, number, number][] | null = null;
function tuftSpots() {
  if (tufts) return tufts;
  const rnd = seeded("homespace-tufts"), [rx, ry] = HOMESPACE_ROAM;
  return tufts = Array.from({ length: TUFT_COUNT }, () => [(rnd() * 2 - 1) * (rx + 1400), (rnd() * 2 - 1) * (ry + 900), Math.floor(rnd() * 3)]);
}

/** The ground of your space, drawn on the same canvas as the field's lines: its own topography lines and its grass. */
export function drawHomeGround(g: CanvasRenderingContext2D, alpha: number) {
  const { W, H } = S, z = HS.z, cam = HS.cam;
  if (SHOW_CONTOURS) drawContours(g, z, alpha, cam, HOMESPACE_GROUND, false);
  const sprites = tuftSprites();
  g.globalAlpha = alpha * TUFT_OPACITY;
  for (const [x, y, n] of tuftSpots()) {
    const sx = W / 2 + (x - cam.x) * z, sy = H / 2 + (y - cam.y) * z;
    if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
    stamp(g, sprites[n], sx, sy, z * 1.6);
  }
  g.globalAlpha = 1;
}
