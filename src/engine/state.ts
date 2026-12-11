/* Everything the walk loop reads and writes each frame. Kept out of React on purpose:
   React builds the structure once, and the engine moves it. */
import {
  ARTICLE_SPACING, ARTICLE_STEPS, CORNER_STEPS, PATH_EXTEND_WITHIN, CROSSING_BLOB_COLOURS, DIRECTION_COLOURS, DIRECTION_MUTE, DIRECTION_GLOW_REACH, DROPS, PAGE_SCALE_OUT,
  DEPTH_GLOW_STEPS, FLAT_RING_SPACING, DEPTH_LAYERS, DEPTH_NEAREST, DEPTH_SPREAD,
} from "../config";
import { host } from "../host";
import { DIRS, PLACES, dirsOf, isCorner, type Dir, type Place } from "../directions/types";
import { seeded } from "../world/random";
import { scatter, type Spot } from "./scatter";
import { clearOfKept, KEPT } from "./kept";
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
  /** For an article: which direction (or corner between two) it lies in, and how many steps out. */
  dir?: Place | "kept"; step?: number;
  /** For a page kept from earlier in the session: how high its hill stands, so the ground keeps its shape. */
  hill?: number;
  /** For an empty place: a few words on why nothing is there. */
  note?: string;
  /** For an article's place: nothing is there (yet). While waiting, it shows that something is being looked for. */
  empty?: boolean; waiting?: boolean;
  /** For an article: its frame has been told to load. */
  soft?: string; loaded?: boolean;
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

/* el is missing for a moment on a place added mid-walk, until the interface has drawn it; the walk loop waits for it. */
const live = () => ({
  el: null as unknown as HTMLElement, w: 680, h: 400,
  r: 0, lastR: -1, vis: false, skip: false, seen: false, sx: 1e9, sy: 1e9, bloom: 0, trip: false, traced: 0, leftTrace: false,
});

export let CARDS: Card[] = [];
export let HUBS: Card[] = [];
export let byId: Record<string, Card> = {};
export let hubOf: Record<string, Card> = {};
/** Where the colour of the field comes from: the crossings, or in the extension the four directions. */
export let GLOWS: { x: number; y: number; colour: [number, number, number] }[] = [];

const NONE: [number, number, number] = [238, 236, 232];
const UNIT: Record<Dir, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/* The field is a loose grid, one cell the size of the page you stepped off plus a gap. The four directions run
   along its two axes; each corner runs out along a diagonal. */
export const cell = () => [innerWidth * PAGE_SCALE_OUT * ARTICLE_SPACING, innerHeight * PAGE_SCALE_OUT * ARTICLE_SPACING];

/** True when steps along a path are layers in depth, not places further out across the field. */
export const layered = () => DEPTH_LAYERS && host.extension;
/** How big a layer is drawn, this many layers away from the one you are on (negative: it has come past you). */
export const depthScale = (away: number) => 1 / Math.max(DEPTH_NEAREST, 1 + away * DEPTH_SPREAD);

/** A direction's colour as it is shown: its colour from the config, pulled toward a grey of the same lightness. */
export function directionColour(dir: Dir): [number, number, number] {
  const [r, g, b] = DIRECTION_COLOURS[dir], grey = 0.299 * r + 0.587 * g + 0.114 * b;
  return [r, g, b].map(v => Math.round(v + (grey - v) * DIRECTION_MUTE)) as [number, number, number];
}

/* The scattered spots of each layer, worked out once. The same layer always comes out the same. */
const spots = new Map<number, Spot[]>();
function spotsFor(i: number): Spot[] {
  let s = spots.get(i);
  if (!s) spots.set(i, s = scatter(PLACES.map(p => dirsOf(p).reduce<[number, number]>((v, d) => [v[0] + UNIT[d][0], v[1] + UNIT[d][1]], [0, 0])), 1 / ARTICLE_SPACING, seeded("layer-" + i)));
  return s;
}

/** One place for a page: the given number of steps out along a direction or corner. Where it sits never changes between visits. */
function placeAt(place: Place, i: number): Card {
  const [cellX, cellY] = cell();
  /* Its spot among the pages of its layer (or, in the flat field, of its ring). */
  const spot = spotsFor(i)[PLACES.indexOf(place)];
  /* In the flat field each next page of a path lies a step further out the same way. */
  let ux = 0, uy = 0;
  if (!DEPTH_LAYERS) for (const d of dirsOf(place)) { ux += UNIT[d][0] * i * FLAT_RING_SPACING; uy += UNIT[d][1] * i * FLAT_RING_SPACING; }
  const [x, y] = clearOfKept((spot.x + ux) * cellX, (spot.y + uy) * cellY);
  return {
    id: `${place}-${i}`, kind: "note", title: "", body: "", why: "", strands: [], members: [],
    /* In layers, every step of a path lies one step out sideways, and its number is how deep it is. */
    x, y, colour: NONE, ...live(), dir: place, step: i, empty: true, waiting: false,
  };
}

/** Carries a path on: makes sure it has at least this many places. The new ones are drawn the next time the interface updates. */
export function lengthenPath(place: Place, steps: number) {
  for (let i = CARDS.filter(c => c.dir === place).length; i < steps; i++) { const c = placeAt(place, i); CARDS.push(c); byId[c.id] = c; }
}

/** How near the walker must come to the last page of a path before the path is carried on. */
export const pathEndReach = () => Math.min(...cell()) * PATH_EXTEND_WITHIN;

/** The extension's world: no curated things, only places along the four directions where articles will appear. */
export function initDirections() {
  const places: Card[] = [];
  for (const place of PLACES) for (let i = 0; i < (isCorner(place) ? CORNER_STEPS : ARTICLE_STEPS); i++) places.push(placeAt(place, i));
  /* Pages kept from earlier in the session lie where they lay. They belong to no direction of the page you are on now. */
  KEPT.forEach((p, n) => places.push({
    id: "kept-" + n, kind: "note", title: p.title, body: "", why: p.why, src: p.src, link: p.url, strands: [], members: [],
    x: p.x, y: p.y, colour: NONE, ...live(), dir: "kept", hill: p.hill, empty: false, waiting: false,
  }));
  CARDS = places; HUBS = [];
  byId = Object.fromEntries(CARDS.map(c => [c.id, c])); hubOf = {};
  GLOWS = DIRS.map(dir => {
    const [ux, uy] = UNIT[dir], reach = (DEPTH_LAYERS ? DEPTH_GLOW_STEPS : ARTICLE_STEPS) * (ux ? innerWidth : innerHeight) * PAGE_SCALE_OUT * ARTICLE_SPACING * DIRECTION_GLOW_REACH;
    return { x: ux * reach, y: uy * reach, colour: directionColour(dir) };
  });
}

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
  GLOWS = crossings;
}

export type Hold = { x: number; y: number; speed: number; at: number };

export const S = {
  W: 1, H: 1, Zm: 0.5, ZmBase: 0.5, view: 1, viewTo: 1, DPR: 1,
  /* The page under the cursor that a click would enter, and how far the cursor has opened up over it (0 to 1). */
  over: null as Card | null, overK: 0,
  mode: false, k: 0, stickK: 0, moved: false, enteredByPress: false, pressAt: 0, lateral: 0, lateralAt: 0, enteredAt: 0,
  /** Which layer you are on (whole numbers at rest), which way you last scrolled, when, and how much of the other layers shows. */
  depth: 0, depthDir: 1, depthAt: -1e9, depthShow: 0,
  cam: { x: 0, y: 0 }, flow: { x: 0, y: 0 }, wheel: { x: 0, y: 0 }, ptr: { x: 0, y: 0 }, ptrSeen: false,
  /** The cursor is over a button, a label, the reading panel or the thing you met: pointing there is not walking. */
  overUi: false,
  /** After stepping off, the cursor does not steer until it has moved (ptrFresh) and come onto the page you started from (armed). */
  armed: true, ptrFresh: false,
  /** Where the start page is on screen right now. */
  pageBox: { x: 0, y: 0, w: 0, h: 0, scale: 1 }, head: { x: 0, y: 1 },
  knob: { x: 0, y: 0, vx: 0, vy: 0 },
  drops: DROPS.map(d => ({ x: 0, y: 0, vx: 0, vy: 0, ...d })),
  headK: 0, jt: 0, stickT: 0,
  /** The page in the field you clicked: it is growing to fill the screen, and then the tab goes there. */
  into: null as Card | null, gone: false,
  /* The world you come back to (see kept.ts): how far it has been carried, the hill and caption of the page you are on,
     and where the pages you actually entered lie, in order. The last one is the page you are on. */
  ground: { x: 0, y: 0 }, homeHill: null as number | null, homeWhy: "where you started", trail: [[0, 0]] as [number, number][],
  met: null as Card | null, metAt: 0, metDir: { x: 0, y: 0 }, relaxed: false,
  wake: [] as { x: number; y: number; t: number; c: number[] }[], lastStamp: { x: 0, y: 0 },
  touching: false, dragging: false, touchX: 0, touchY: 0, downX: 0, downY: 0,
  hold: null as Hold | null,
  /** Where a click on the minimap is carrying you, until you get there or steer away. */
  goTo: null as { x: number; y: number } | null,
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
