/* Where the pages of one layer sit. Not a grid: each page lies roughly in its direction, at its own distance and
   swung a little around the middle, and then pages that landed on top of each other are nudged apart.
   Distances here are in steps (one step is the old grid's spacing); the caller turns them into pixels. */
import { PAGE_GAP, PAGE_REACH, PAGE_REACH_CORNER, PAGE_REACH_MAX, PAGE_SWING_DEG } from "../config";

export type Spot = { x: number; y: number };

/** `units` are the directions' own vectors, a corner's being the sum of its two. `size` is a page's width and height in steps. */
export function scatter(units: [number, number][], size: number, rnd: () => number): Spot[] {
  const spots = units.map(([ux, uy]) => {
    const corner = ux !== 0 && uy !== 0, [near, far] = corner ? PAGE_REACH_CORNER : PAGE_REACH;
    const reach = near + rnd() * (far - near), swing = (rnd() * 2 - 1) * PAGE_SWING_DEG * Math.PI / 180;
    const c = Math.cos(swing), s = Math.sin(swing);
    return { x: (ux * c - uy * s) * reach, y: (ux * s + uy * c) * reach };
  });
  const need = size + PAGE_GAP;
  /* The page you stepped off sits in the middle and does not move. */
  const all: (Spot & { fixed?: boolean })[] = [{ x: 0, y: 0, fixed: true }, ...spots];
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y;
      const ox = need - Math.abs(dx), oy = need - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      moved = true;
      /* Apart along whichever way takes the smaller move. */
      const alongX = ox < oy, push = (alongX ? ox : oy) * (a.fixed ? 1 : 0.5) + 0.002, sign = (alongX ? dx : dy) >= 0 ? 1 : -1;
      if (alongX) { b.x += push * sign; if (!a.fixed) a.x -= push * sign; } else { b.y += push * sign; if (!a.fixed) a.y -= push * sign; }
    }
    for (const p of spots) { p.x = Math.max(-PAGE_REACH_MAX, Math.min(PAGE_REACH_MAX, p.x)); p.y = Math.max(-PAGE_REACH_MAX, Math.min(PAGE_REACH_MAX, p.y)); }
    if (!moved) break;
  }
  return spots;
}
