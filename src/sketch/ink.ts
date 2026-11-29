/* Hand-drawn ink. Each drawing is made once, with its own fixed seed, and kept as a small image,
   so every visitor sees the same lines and they don't shimmer from frame to frame. */
import rough from "roughjs";
import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";
import { INK, INK_BOWING } from "../config";
import { seeded } from "../world/random";

export type Pen = { rc: RoughCanvas; o: Options; ctx: CanvasRenderingContext2D };
/** A finished drawing: an image, its size, and where its feet are inside it. All in drawing units. */
export type Sprite = { cv: HTMLCanvasElement; w: number; h: number; ox: number; oy: number };

/** Draws once into an off-screen image. `ox, oy` is the point the drawing stands on. */
export function sprite(key: string, w: number, h: number, ox: number, oy: number, res: number, width: number, roughness: number, draw: (pen: Pen) => void): Sprite {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w * res); cv.height = Math.ceil(h * res);
  const ctx = cv.getContext("2d")!;
  ctx.scale(res, res); ctx.translate(ox, oy);
  ctx.lineCap = ctx.lineJoin = "round";
  const o: Options = {
    stroke: `rgb(${INK})`, strokeWidth: width, roughness, bowing: INK_BOWING,
    seed: Math.floor(seeded("ink/" + key)() * 2147483646) + 1, disableMultiStroke: true,
  };
  draw({ rc: rough.canvas(cv), o, ctx });
  return { cv, w, h, ox, oy };
}

/** Stamps a drawing with its feet at x, y. */
export function stamp(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, scale: number) {
  ctx.drawImage(s.cv, x - s.ox * scale, y - s.oy * scale, s.w * scale, s.h * scale);
}
