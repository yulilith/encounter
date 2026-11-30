/* Colour that comes from the world, not from you: the crossings ahead and the crossings nearby. */
import { TINT_AHEAD_POW, TINT_AHEAD_RANGE, TINT_NEAR_RANGE } from "../config";
import { wrapX, wrapY } from "./math";
import { GLOWS, S } from "./state";

const GROUND_RGB = [238, 236, 232];

function blend(weight: (dx: number, dy: number, d: number) => number, x: number, y: number): number[] {
  let r = 0, g = 0, b = 0, w = 0;
  for (const h of GLOWS) {
    const dx = wrapX(h.x - x), dy = wrapY(h.y - y), a = weight(dx, dy, Math.hypot(dx, dy));
    r += h.colour[0] * a; g += h.colour[1] * a; b += h.colour[2] * a; w += a;
  }
  return w > 1e-6 ? [r / w, g / w, b / w] : GROUND_RGB;
}

/** The colour of what lies the way you are heading. */
export const tintAhead = (ux: number, uy: number) =>
  blend((dx, dy, d) => (d < 1 ? 1 : Math.pow(Math.max(0, (dx * ux + dy * uy) / d), TINT_AHEAD_POW) / (1 + d / TINT_AHEAD_RANGE)), S.cam.x, S.cam.y);

/** The colour of the ground at a spot, from the crossings around it. */
export const tintAt = (x: number, y: number) =>
  blend((_dx, _dy, d) => 1 / (1 + (d / TINT_NEAR_RANGE) ** 2), x, y);
