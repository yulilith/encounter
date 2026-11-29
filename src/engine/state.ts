/* Everything the walk loop reads and writes each frame. Kept out of React on purpose:
   React builds the structure once, and the engine moves it. */
import { DROPS } from "../config";
import { tracesFor } from "../shared/traces";
import { WORLD } from "../world";

export type Card = {
  id: string;
  kind: "note" | "hub";
  title: string;
  body: string;
  why: string;
  src?: string;
  link?: string;
  landmark?: string;
  strands: string[];
  /** For a crossing: the things that share its strand. */
  members: Card[];
  x: number;
  y: number;
  el: HTMLElement;
  r: number; lastR: number; vis: boolean; skip: boolean; seen: boolean;
  sx: number; sy: number; bloom: number; trip: boolean; traced: number; leftTrace: boolean;
};

const live = () => ({
  el: null as unknown as HTMLElement,
  r: 0, lastR: -1, vis: false, skip: false, seen: false, sx: 1e9, sy: 1e9, bloom: 0, trip: false, traced: 0, leftTrace: false,
});

const things: Card[] = WORLD.things.map(t => ({ ...t, kind: "note", members: [], ...live(), traced: tracesFor(t.id).length }));
const crossings: Card[] = WORLD.crossings.map(s => {
  const members = things.filter(t => t.strands.includes(s.id));
  return {
    id: "h-" + s.id, kind: "hub", title: s.title, body: s.body, strands: [s.id], members,
    why: members.length + " things share this strand", x: s.x, y: s.y, ...live(),
  };
});

export const CARDS: Card[] = [...things, ...crossings];
export const HUBS = crossings;
export const byId: Record<string, Card> = Object.fromEntries(CARDS.map(c => [c.id, c]));
export const hubOf: Record<string, Card> = Object.fromEntries(crossings.map(h => [h.strands[0], h]));

export type Hold = { x: number; y: number; speed: number; at: number };

export const S = {
  W: 1, H: 1, Zm: 0.5, DPR: 1,
  mode: false, k: 0, stickK: 0, moved: false, enteredByPress: false, pressAt: 0, lateral: 0, lateralAt: 0, enteredAt: 0,
  cam: { x: 0, y: 0 }, flow: { x: 0, y: 0 }, wheel: { x: 0, y: 0 }, ptr: { x: 0, y: 0 }, head: { x: 0, y: 1 },
  knob: { x: 0, y: 0, vx: 0, vy: 0 },
  drops: DROPS.map(d => ({ x: 0, y: 0, vx: 0, vy: 0, ...d })),
  headK: 0, jt: 0, stickT: 0,
  met: null as Card | null, metAt: 0, metDir: { x: 0, y: 0 }, relaxed: false,
  wake: [] as { x: number; y: number; t: number; c: number[] }[], lastStamp: { x: 0, y: 0 },
  touching: false, dragging: false, touchX: 0, touchY: 0, downX: 0, downY: 0,
  hold: null as Hold | null,
  stroke: { last: 0, n: 0, x: 0, y: 0, peak: 0, peakAt: 0, lastMag: 0, lifted: false, done: true },
  keys: new Set<string>(),
  myWalk: [[0, 0]] as [number, number][], walkMet: [] as Card[], tracesLeft: 0,
};

export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const coarse = matchMedia("(pointer: coarse)").matches;
