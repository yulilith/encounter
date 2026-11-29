/* Everything the walk loop reads and writes each frame. Kept out of React on purpose:
   React builds the structure once, and the engine moves it. */
import { CROSSING_BLOB_COLOURS, DROPS } from "../config";
import { setWorld, WORLD } from "../world";
import type { WorldContent } from "../world/types";

export type Card = {
  id: string;
  kind: "note" | "hub";
  title: string;
  body: string;
  why: string;
  src?: string;
  link?: string;
  landmark?: string;
  /** For a crossing: which drawing marks it. */
  sketch?: string;
  strands: string[];
  /** For a crossing: the things that share its strand. */
  members: Card[];
  x: number;
  y: number;
  /** For a crossing: the colour of its part of the field. */
  colour: [number, number, number];
  el: HTMLElement;
  /** Size of the card in world units, measured once it is on the page. */
  w: number; h: number;
  r: number; lastR: number; vis: boolean; skip: boolean; seen: boolean;
  sx: number; sy: number; bloom: number; trip: boolean; traced: number; leftTrace: boolean;
};

const live = () => ({
  el: null as unknown as HTMLElement, w: 680, h: 400,
  r: 0, lastR: -1, vis: false, skip: false, seen: false, sx: 1e9, sy: 1e9, bloom: 0, trip: false, traced: 0, leftTrace: false,
});

export let CARDS: Card[] = [];
export let HUBS: Card[] = [];
export let byId: Record<string, Card> = {};
export let hubOf: Record<string, Card> = {};

/** Called once, with the loaded content, before anything is drawn. */
export function initWorld(content: WorldContent) {
  setWorld(content);
  const none: [number, number, number] = [238, 236, 232];
  const things: Card[] = WORLD.things.map(t => ({ ...t, kind: "note", members: [], colour: none, ...live() }));
  const crossings: Card[] = WORLD.crossings.map((s, i) => ({
    id: "h-" + s.id, kind: "hub", title: s.title, body: s.body, sketch: s.sketch, strands: [s.id],
    members: things.filter(t => t.strands.includes(s.id)),
    why: "things on this strand gather here", x: s.x, y: s.y,
    colour: CROSSING_BLOB_COLOURS[i % CROSSING_BLOB_COLOURS.length], ...live(),
  }));
  CARDS = [...things, ...crossings];
  HUBS = crossings;
  byId = Object.fromEntries(CARDS.map(c => [c.id, c]));
  hubOf = Object.fromEntries(crossings.map(h => [h.strands[0], h]));
}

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
  myWalk: [[0, 0]] as [number, number][], walkSaved: 0, walkMet: [] as Card[], tracesLeft: 0,
};

export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const coarse = matchMedia("(pointer: coarse)").matches;

/** Card sizes in world units, so drawings can stand at a card's edge. Call again when a card's text changes. */
export function measureCards() {
  for (const c of CARDS) if (c.el) { c.w = c.el.offsetWidth || c.w; c.h = c.el.offsetHeight || c.h; }
}
