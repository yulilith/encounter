import { WORLD_H, WORLD_W, WORLD_WRAPS } from "../config";
import { host } from "../host";

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (d: number, P: number) => (((d + P / 2) % P) + P) % P - P / 2;
/** Shortest way across the world along x (or y), going round the edge when the world wraps. */
/* In the extension the field does not wrap: going far one way must not bring you round to the opposite view. */
export const wrapX = (d: number) => (WORLD_WRAPS && !host.extension ? wrap(d, WORLD_W) : d);
export const wrapY = (d: number) => (WORLD_WRAPS && !host.extension ? wrap(d, WORLD_H) : d);
