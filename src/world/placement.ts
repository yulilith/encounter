/* The system decides where things are (SPEC.md section 4). Deterministic and explainable:
   it reads only strands, the page's mentions and a fixed seed. No visitor data, no ranking. */
import {
  CENTRE_PULL, JITTER_ALONE, JITTER_BETWEEN, PAGE_CLEAR_X, PAGE_CLEAR_Y, RELAX_H, RELAX_PASSES, RELAX_STEP, RELAX_W,
  RING_ANGLE_JITTER, RING_RADIUS_JITTER, RING_RADIUS_X, RING_RADIUS_Y, RING_START, WORLD_SEED,
} from "../config";
import { mix } from "../engine/math";
import { seeded } from "./random";
import type { PlacedCrossing, PlacedThing, PlacedWorld, Strand, Thing, WorldContent } from "./types";

export const MENTIONED_WHY = "the page you were reading mentions this";

export function placeWorld({ page, strands, things }: WorldContent): PlacedWorld {
  /* 1. Crossings: one per strand, on a loose ring around the page, in the order the strands are written. */
  const crossings: PlacedCrossing[] = strands.map((s, i) => {
    const rnd = seeded(WORLD_SEED + "/strand/" + s.id);
    const ang = RING_START + (i / strands.length) * Math.PI * 2 + (rnd() * 2 - 1) * RING_ANGLE_JITTER;
    const reach = 1 + (rnd() * 2 - 1) * RING_RADIUS_JITTER;
    return { ...s, x: Math.cos(ang) * RING_RADIUS_X * reach, y: Math.sin(ang) * RING_RADIUS_Y * reach };
  });
  const byStrand = Object.fromEntries(crossings.map(c => [c.id, c]));
  const mentioned = new Set(page.mentions);

  /* 2. Things: at the average of their strands' crossings, plus a small seeded jitter.
     4. Things the page mentions get a small pull toward the centre, where the page is. */
  const placed: PlacedThing[] = things.map(t => {
    const hs = t.strands.map(s => byStrand[s]);
    let x = hs.reduce((a, h) => a + h.x, 0) / hs.length, y = hs.reduce((a, h) => a + h.y, 0) / hs.length;
    const rnd = seeded(WORLD_SEED + "/thing/" + t.id);
    const ang = rnd() * Math.PI * 2, r = (hs.length > 1 ? JITTER_BETWEEN : JITTER_ALONE) * mix(0.6, 1, rnd());
    x += Math.cos(ang) * r; y += Math.sin(ang) * r;
    if (mentioned.has(t.id)) { x *= 1 - CENTRE_PULL; y *= 1 - CENTRE_PULL; }
    return { ...t, x, y, why: t.why ?? whyLine(t, byStrand, mentioned) };
  });

  /* 3. Spacing: push card rectangles apart. Crossings and the page stay fixed. */
  type Box = { x: number; y: number; hw: number; hh: number; fixed: boolean };
  const card = { hw: RELAX_W / 2, hh: RELAX_H / 2 };
  const boxes: Box[] = [
    ...placed.map(t => ({ x: t.x, y: t.y, ...card, fixed: false })),
    ...crossings.map(c => ({ x: c.x, y: c.y, ...card, fixed: true })),
    { x: 0, y: 0, hw: PAGE_CLEAR_X - card.hw, hh: PAGE_CLEAR_Y - card.hh, fixed: true },
  ];
  for (let n = 0; n < RELAX_PASSES; n++) {
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j], dx = b.x - a.x, dy = b.y - a.y;
      const w = a.hw + b.hw, h = a.hh + b.hh;
      if (Math.abs(dx) >= w || Math.abs(dy) >= h || (a.fixed && b.fixed)) continue;
      /* Push the pair apart along the line between their centres, far enough to clear.
         (The reference pushed along one axis only, which jams when a card is squeezed
         between two fixed things; along the centre line it can slide out sideways.) */
      const nx = dx / w, ny = dy / h, m = Math.max(Math.abs(nx), Math.abs(ny));
      const px = m < 0.02 ? w : dx * (1 / m - 1), py = m < 0.02 ? 0 : dy * (1 / m - 1);
      const wa = a.fixed ? 0 : 1, wb = b.fixed ? 0 : 1, wsum = wa + wb;
      a.x -= px * RELAX_STEP * wa / wsum; a.y -= py * RELAX_STEP * wa / wsum;
      b.x += px * RELAX_STEP * wb / wsum; b.y += py * RELAX_STEP * wb / wsum;
    }
  }
  placed.forEach((t, i) => { t.x = boxes[i].x; t.y = boxes[i].y; });
  return { things: placed, crossings };
}

/* 5. Every thing says why it is where it is. */
function whyLine(t: Thing, byStrand: Record<string, Strand>, mentioned: Set<string>): string {
  if (mentioned.has(t.id)) return MENTIONED_WHY;
  const names = t.strands.map(s => byStrand[s].title.toLowerCase());
  return names.length === 1
    ? "on the strand of " + names[0]
    : "where " + names.slice(0, -1).join(", ") + " crosses " + names[names.length - 1];
}

/** Things to look at after changing content or placement numbers. Returns plain sentences; empty means fine. */
export function checkWorld(w: PlacedWorld): string[] {
  const out: string[] = [];
  const all = [...w.things, ...w.crossings];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (RELAX_W - Math.abs(a.x - b.x) > 1 && RELAX_H - Math.abs(a.y - b.y) > 1) out.push(`"${a.id}" and "${b.id}" overlap`);
  }
  for (const t of w.things) {
    if (Math.abs(t.x) < PAGE_CLEAR_X - 1 && Math.abs(t.y) < PAGE_CLEAR_Y - 1) out.push(`"${t.id}" sits on the page`);
    if (!t.why) out.push(`"${t.id}" has no why line`);
    if (t.strands.length < 2) continue;
    /* A thing on several strands should be nearer the middle of its own crossings than to any other crossing. */
    const own = w.crossings.filter(c => t.strands.includes(c.id));
    const mx = own.reduce((a, c) => a + c.x, 0) / own.length, my = own.reduce((a, c) => a + c.y, 0) / own.length;
    const toOwn = Math.hypot(t.x - mx, t.y - my);
    for (const c of w.crossings) if (!t.strands.includes(c.id) && Math.hypot(t.x - c.x, t.y - c.y) < toOwn) out.push(`"${t.id}" has drifted nearer to "${c.id}" than to the middle of its own strands`);
  }
  return out;
}
