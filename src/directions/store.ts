/* The walk you are on: the page you stepped off, the four directions made for it, and the real pages found
   along each direction and in each corner between two. Lives in the interface; the questions themselves are
   answered by the extension's background worker. */
import { useSyncExternalStore } from "react";
import { ARTICLE_STEPS, CORNER_STEPS, DIRECTION_LABEL_MAX_CHARS, PATH_EXTEND_STEPS } from "../config";
import { CARDS, lengthenPath, measureCards, type Card } from "../engine/state";
import { toast } from "../engine/actions";
import { host, type PageInfo } from "../host";
import { KEPT } from "../engine/kept";
import {
  OPPOSITE, PLACES, dirsOf, isCorner,
  type Answer, type Article, type Ask, type Dir, type Direction, type Directions, type Found, type PageBrief, type Place,
} from "./types";

export type DirState = "wait" | "ready" | "none" | "error";

const each = <T,>(v: () => T) => Object.fromEntries(PLACES.map(p => [p, v()])) as Record<Place, T>;

export const walk = {
  version: 0,
  /** Something the walker needs to know: no key yet, or what went wrong. */
  trouble: "" as "" | "nokey" | string,
  subject: "",
  /** Null until the directions for this page have come back. */
  dirs: null as Record<Dir, Direction> | null,
  /** What each pair of opposite directions disagrees about, in a few words. Empty once the walker has retyped either end,
      because the two are then no longer known to be opposite about that. */
  axes: { leftRight: "", upDown: "" },
  /** Directions the walker retyped whose new pages are still being looked for. */
  again: new Set<Dir>(),
  state: each<DirState>(() => "wait"),
  /** Why a place is empty, in a few words. */
  note: each(() => ""),
};

const subs = new Set<() => void>();
const changed = () => { walk.version++; subs.forEach(f => f()); requestAnimationFrame(measureCards); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useWalk = () => { useSyncExternalStore(subscribe, () => walk.version); return walk; };

const ask = async <T,>(msg: Ask): Promise<Answer<T>> =>
  (await host.ask?.(msg) as Answer<T> | undefined) ?? { ok: false, reason: "error", message: "the extension's background worker did not answer" };

const slots = (place: Place) => CARDS.filter(c => c.dir === place).sort((a, b) => (a.step ?? 0) - (b.step ?? 0));
const HOW_FAR = ["", "further ", "further still ", "far out "];
const firstSteps = (place: Place) => (isCorner(place) ? CORNER_STEPS : ARTICLE_STEPS);

/* The pages found so far along each path, nearest first, and whether more is being looked for beyond them.
   "done" means the last look beyond found nothing, so the path ends there. */
const paths = each<Article[]>(() => []);
const onward = each<"idle" | "wait" | "done">(() => "idle");

/** What a place is called, from the labels of the one or two directions it belongs to. */
export function nameOf(place: Place): string {
  if (!walk.dirs) return "";
  const [a, b] = dirsOf(place).map(d => `“${walk.dirs![d].label}”`);
  return b ? `between ${a} and ${b}` : `toward ${a}`;
}

function clear(c: Card, waiting: boolean, note = "") {
  c.empty = true; c.waiting = waiting; c.note = note; c.loaded = false;
  c.title = c.body = c.why = ""; c.src = c.link = undefined; c.seen = false; c.leftTrace = false;
}

function fill(place: Place) {
  const found = paths[place];
  lengthenPath(place, found.length);
  slots(place).forEach((c, i) => {
    const a = found[i];
    /* A page already lying there stays as it is, so its frame isn't loaded again. */
    if (a && !c.empty && c.link === a.url) return;
    /* A corner with nothing in it says so, once, where its first page would have been. */
    if (!a) { clear(c, false, !found.length && i === 0 && isCorner(place) ? `nothing found ${nameOf(place)}` : ""); return; }
    c.empty = false; c.waiting = false; c.note = ""; c.seen = false; c.loaded = false;
    c.title = a.title; c.src = a.source; c.body = a.summary; c.link = a.url;
    /* Under each page: one sentence on what it is about. Only if the search gave none does it say where it lies instead. */
    c.why = a.summary.trim() || HOW_FAR[Math.min(i, HOW_FAR.length - 1)] + nameOf(place);
  });
}

let page: PageBrief | null = null, run = 0;
/* One walk per page is remembered, so stepping off the same page twice doesn't search (or cost) twice. */
const remembered = new Map<string, { subject: string; dirs: Record<Dir, Direction>; axes: { leftRight: string; upDown: string }; found: Partial<Record<Place, Article[]>> }>();

/** Looks for the pages of a place. With further, it carries the path on from the pages already there, onto wider ground. */
async function search(place: Place, mine: number, further = false) {
  if (!page || !walk.dirs) return;
  const mineDirs = dirsOf(place).map(d => walk.dirs![d]), [direction, also] = mineDirs;
  const [first, second] = dirsOf(place), memory = remembered.get(page.url);
  if (!further) paths[place] = [];
  const have = paths[place], count = further ? PATH_EXTEND_STEPS : firstSteps(place);
  onward[place] = further ? "wait" : "idle";
  if (!further) { walk.state[place] = "wait"; walk.note[place] = ""; }
  lengthenPath(place, have.length + count);
  slots(place).forEach((c, i) => { if (i >= have.length) clear(c, i < have.length + count); });
  changed();
  const r = await ask<Found>({
    type: "articles", page, place, subject: walk.subject, count,
    direction, opposite: walk.dirs[OPPOSITE[first]],
    ...(also ? { also, alsoOpposite: walk.dirs[OPPOSITE[second]] } : {}),
    ...(have.length || KEPT.length ? { already: [...have, ...KEPT].map(a => ({ url: a.url, title: a.title })) } : {}),
  });
  /* Stale if you have stepped off another page, or this place has been looked for afresh, since asking. */
  if (mine !== run || !walk.dirs || paths[place] !== have || dirsOf(place).some((d, i) => walk.dirs![d] !== mineDirs[i])) return;
  if (further) {
    /* Nothing more, or something went wrong: the path ends where it is, and isn't asked about again on this walk. */
    const more = r.ok ? r.value.articles : [];
    if (!r.ok) walk.trouble = r.reason === "nokey" ? "nokey" : r.message;
    paths[place] = [...have, ...more];
    onward[place] = more.length ? "idle" : "done";
    fill(place);
    if (memory && more.length) memory.found[place] = paths[place];
  }
  else if (!r.ok) { walk.state[place] = "error"; walk.trouble = r.reason === "nokey" ? "nokey" : r.message; slots(place).forEach(c => clear(c, false)); }
  else {
    const f = r.value;
    paths[place] = f.articles;
    fill(place);
    walk.state[place] = f.articles.length ? "ready" : "none";
    if (!f.articles.length) walk.note[place] =
      f.stop === "max_tokens" ? "the answer was cut short"
      : !f.searches ? "no search was run"
      : !f.seen ? `${f.searches} searches returned nothing`
      : !f.offered ? `${f.searches} searches, nothing fitting`
      : `${f.offered} suggested, but none of their links came from the search`;
    /* Only a place that found something is remembered, so an empty one is tried again next time. */
    if (memory && f.articles.length) memory.found[place] = f.articles;
  }
  /* A direction the walker retyped has come back: say so, since its pages may lie out of sight. */
  if (!further && !isCorner(place) && walk.again.delete(place)) {
    const label = `“${walk.dirs[place].label}”`;
    toast(walk.state[place] === "ready" ? `new pages toward ${label} are here` : walk.state[place] === "none" ? `nothing was found toward ${label}` : `couldn't look toward ${label}`);
  }
  changed();
}

/** Called by the walk loop while you are close to a page on a path. If it is the last page there, more is looked for beyond it. */
export function nearing(c: Card) {
  const place = c.dir;
  /* A page kept from earlier in the session is on no path of this page's. */
  if (!place || place === "kept" || onward[place] !== "idle" || walk.state[place] !== "ready") return;
  if (c.step !== paths[place].length - 1) return;
  void search(place, run, true);
}

/** Called as you step off a page. */
export async function startWalk(info: PageInfo) {
  const mine = ++run;
  page = { title: info.title, site: info.site, url: info.url, text: info.text };
  walk.trouble = ""; walk.subject = ""; walk.dirs = null; walk.axes = { leftRight: "", upDown: "" }; walk.again.clear();
  for (const p of PLACES) { walk.state[p] = "wait"; walk.note[p] = ""; paths[p] = []; onward[p] = "idle"; slots(p).forEach((c, i) => clear(c, i < firstSteps(p))); }
  changed();

  const memory = remembered.get(page.url);
  if (memory) {
    walk.subject = memory.subject; walk.dirs = { ...memory.dirs }; walk.axes = { ...memory.axes };
    for (const p of PLACES) {
      const found = memory.found[p];
      if (found) { paths[p] = found; fill(p); slots(p).forEach((c, i) => { if (i >= found.length) clear(c, false); }); walk.state[p] = "ready"; } else void search(p, mine);
    }
    changed();
    return;
  }

  const r = await ask<Directions>({ type: "directions", page });
  if (mine !== run) return;
  if (!r.ok) {
    walk.trouble = r.reason === "nokey" ? "nokey" : r.message;
    for (const p of PLACES) { walk.state[p] = "error"; slots(p).forEach(c => clear(c, false)); }
    changed();
    return;
  }
  walk.subject = r.value.subject;
  walk.dirs = { left: r.value.left, right: r.value.right, up: r.value.up, down: r.value.down };
  walk.axes = { leftRight: r.value.leftRight ?? "", upDown: r.value.upDown ?? "" };
  remembered.set(page.url, { subject: walk.subject, dirs: { ...walk.dirs }, axes: { ...walk.axes }, found: {} });
  changed();
  for (const p of PLACES) void search(p, mine);
}

/** The walker retyped a direction. Its opposite stays as it was; that direction and the two corners beside it are looked for again. */
export function editDirection(dir: Dir, text: string) {
  const label = text.trim().slice(0, DIRECTION_LABEL_MAX_CHARS);
  if (!label || !walk.dirs || !page || label === walk.dirs[dir].label) return;
  walk.dirs = { ...walk.dirs, [dir]: { label, lean: "The reader named this perspective themselves; take the words as they are." } };
  walk.trouble = "";
  /* The axis this direction lies on is no longer the model's: its two ends may not be opposite any more. */
  walk.axes = { ...walk.axes, [dir === "left" || dir === "right" ? "leftRight" : "upDown"]: "" };
  walk.again.add(dir);
  toast(`looking again, toward “${label}”…`);
  const memory = remembered.get(page.url), touched = PLACES.filter(p => dirsOf(p).includes(dir));
  if (memory) { memory.dirs = { ...walk.dirs }; memory.axes = { ...walk.axes }; for (const p of touched) delete memory.found[p]; }
  for (const p of touched) void search(p, run);
}

export const openSettings = () => { void ask({ type: "settings" }); };
