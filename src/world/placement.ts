/* Where a thing sits: between the strands it belongs to, then nudged apart so nothing overlaps.
   Ported as is from the reference. Deterministic: no randomness, no visitor data. */
import { JITTER_ALONE, JITTER_ANGLE, JITTER_BETWEEN, LANE_CLAMP, RELAX_H, RELAX_PASSES, RELAX_W } from "../config";
import { clamp } from "../engine/math";
import type { PlacedCrossing, PlacedThing, PlacedWorld, Strand, Thing } from "./types";

export function placeWorld(things: Thing[], strands: Strand[], crossingAt: Record<string, [number, number]>): PlacedWorld {
  const crossings: PlacedCrossing[] = strands.map(s => ({ ...s, x: crossingAt[s.id][0], y: crossingAt[s.id][1] }));
  const byStrand = Object.fromEntries(crossings.map(c => [c.id, c]));

  const placed: PlacedThing[] = things.map((t, i) => {
    const hs = t.strands.map(s => byStrand[s]);
    const mx = hs.reduce((a, h) => a + h.x, 0) / hs.length;
    const my = hs.reduce((a, h) => a + h.y, 0) / hs.length;
    const ang = i * JITTER_ANGLE, r = hs.length > 1 ? JITTER_BETWEEN : JITTER_ALONE;
    return { ...t, x: mx + Math.cos(ang) * r, y: my + Math.sin(ang) * r, why: t.why ?? whyLine(t, byStrand) };
  });

  /* Push card rectangles apart. Crossings stay fixed. */
  const all: { x: number; y: number }[] = [...placed, ...crossings];
  const fixed = new Set<object>(crossings);
  for (let n = 0; n < RELAX_PASSES; n++) {
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y;
      const ox = RELAX_W - Math.abs(dx), oy = RELAX_H - Math.abs(dy);
      if (ox > 0 && oy > 0) {
        const wa = fixed.has(a) ? 0 : 1, wb = fixed.has(b) ? 0 : 1, wsum = wa + wb || 1;
        if (ox < oy) { const p = ox * Math.sign(dx || 1) * 0.5; a.x -= p * wa / wsum * 2; b.x += p * wb / wsum * 2; }
        else { const p = oy * Math.sign(dy || 1) * 0.5; a.y -= p * wa / wsum * 2; b.y += p * wb / wsum * 2; }
      }
    }
    /* The reference keeps everything on the right of the page. Milestone 2 removes this clamp. */
    for (const t of placed) { t.x = clamp(t.x, LANE_CLAMP.x0, LANE_CLAMP.x1); t.y = clamp(t.y, LANE_CLAMP.y0, LANE_CLAMP.y1); }
  }
  return { things: placed, crossings };
}

/* Every thing says why it is where it is. */
function whyLine(t: Thing, byStrand: Record<string, Strand>): string {
  const names = t.strands.map(s => byStrand[s].title.toLowerCase());
  return names.length === 1
    ? "on the strand of " + names[0]
    : "where " + names.slice(0, -1).join(", ") + " crosses " + names[names.length - 1];
}
