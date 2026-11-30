/* Your home space: a place of your own, apart from the field. It holds the things you chose to keep from what you met,
   and whatever you furnish it with (for now, a garden). This is a mock for trying the interaction: it is kept in this
   browser only, and nobody else can come by yet. Like the walk, it lives outside React; the engine moves its elements. */
import { useSyncExternalStore } from "react";
import { HOMESPACE_STARTER, HOMESPACE_STORE, SHELF_KEEPS } from "../config";
import { host } from "../host";

/** Something furnishing the space: a drawing, standing with its feet at x, y. */
export type Thing = { id: string; kind: string; x: number; y: number };
/** A page you met in the field at some point. Always a real page: it is only ever written down from one that was there. */
export type Met = { url: string; title: string; src: string; why: string; at: number };
/** A page you chose to keep, set down in your space. keptAt is when you put it there. */
export type Kept = Met & { id: string; x: number; y: number; keptAt: number };

/** What the engine keeps beside each element it moves. */
export type Shown = { el: HTMLElement | null; r: number; lastR: number; lastX: number; lastY: number };
const shown = new Map<string, Shown>();
export const shownFor = (id: string): Shown => { let s = shown.get(id); if (!s) shown.set(id, s = { el: null, r: 0, lastR: -1, lastX: 1e9, lastY: 1e9 }); return s; };

export type Drag =
  | { from: "ground"; what: "thing" | "kept"; id: string; sx: number; sy: number; px: number; py: number; ox: number; oy: number; moved: boolean; backX: number; backY: number }
  | { from: "shelf"; what: "thing"; kind: string; sx: number; sy: number; px: number; py: number; moved: boolean }
  | { from: "shelf"; what: "kept"; met: Met; sx: number; sy: number; px: number; py: number; moved: boolean };

export const HS = {
  /** True while you are in your space, and how far the field has given way to it (0 to 1). */
  on: false, k: 0, z: 0.5, visited: false,
  cam: { x: 0, y: 0 },
  things: [] as Thing[], kept: [] as Kept[], met: [] as Met[],
  drag: null as Drag | null,
  /** The kept page the cursor is on, if any. */
  hover: null as string | null,
  version: 0,
};

const subs = new Set<() => void>();
export const changed = () => { HS.version++; subs.forEach(f => f()); };
export const useHomespace = () => { useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => HS.version); return HS; };

let n = 0;
const newId = (what: string) => `${what}-${Date.now().toString(36)}-${(n++).toString(36)}`;

/* ---------- Kept between visits, in this browser only. The web app uses its own storage; the extension uses the
   extension's storage, never the storage of the site you happen to be on. ---------- */
type Saved = { things: Thing[]; kept: Kept[]; met: Met[] };
let loaded = false, fresh = true;

function save() {
  if (!loaded) return;
  const data: Saved = { things: HS.things, kept: HS.kept, met: HS.met };
  try {
    if (host.extension) { if (typeof chrome !== "undefined" && chrome.storage?.local) void chrome.storage.local.set({ [HOMESPACE_STORE]: data }); }
    else localStorage.setItem(HOMESPACE_STORE, JSON.stringify(data));
  } catch (err) { console.warn("[encounter] your space could not be saved", err); }
}

/** Reads your space back, or lays out the starter garden the first time. */
export async function loadHomespace() {
  if (loaded) return;
  let data: Saved | null = null;
  try {
    if (host.extension) { if (typeof chrome !== "undefined" && chrome.storage?.local) data = (await chrome.storage.local.get(HOMESPACE_STORE))[HOMESPACE_STORE] ?? null; }
    else data = JSON.parse(localStorage.getItem(HOMESPACE_STORE) ?? "null");
  } catch (err) { console.warn("[encounter] your space could not be read", err); }
  /* Anything met in the moment before the read came back is kept. */
  const early = HS.met;
  if (data && Array.isArray(data.things)) { HS.things = data.things; HS.kept = data.kept ?? []; HS.met = data.met ?? []; fresh = false; }
  else HS.things = HOMESPACE_STARTER.map(([kind, x, y], i) => ({ id: "start-" + i, kind, x, y }));
  loaded = true;
  early.forEach(m => remember({ link: m.url, title: m.title, src: m.src, why: m.why }));
  changed();
}

/** Web app only: with nothing met yet, a few real things from the curated set wait on the shelf, so the mock can be tried at once. */
export function standIns(list: { link?: string; title: string; src?: string; why: string }[]) {
  if (!loaded || !fresh || HS.met.length || HS.kept.length) return;
  [...list].reverse().forEach(remember);
}

/** Called when you meet a page in the field: it goes on the shelf of things you have met. Newest first; nothing is counted. */
export function remember(c: { link?: string; title: string; src?: string; why: string }) {
  if (!c.link || !c.title) return;
  if (HS.met.some(m => m.url === c.link)) return;
  HS.met.unshift({ url: c.link, title: c.title, src: c.src ?? "", why: c.why, at: Date.now() });
  /* The oldest are let go. A page you kept is not lost with them: it lies in your space. */
  HS.met = HS.met.slice(0, SHELF_KEEPS);
  save(); changed();
}

/** The pages you met that are not set down in your space: these wait on the shelf. */
export const onShelf = () => HS.met.filter(m => !HS.kept.some(k => k.url === m.url));

export function addThing(kind: string, x: number, y: number) { HS.things.push({ id: newId(kind), kind, x, y }); save(); changed(); }
export function keep(m: Met, x: number, y: number) {
  if (HS.kept.some(k => k.url === m.url)) return;
  HS.kept.push({ ...m, id: newId("kept"), x, y, keptAt: Date.now() }); save(); changed();
}
/** Takes something out of your space. A kept page goes back to the shelf; a drawing is simply gone. */
export function takeOut(what: "thing" | "kept", id: string) {
  if (what === "thing") HS.things = HS.things.filter(t => t.id !== id);
  else {
    const k = HS.kept.find(k => k.id === id);
    HS.kept = HS.kept.filter(k => k.id !== id);
    if (k && !HS.met.some(m => m.url === k.url)) HS.met.unshift({ url: k.url, title: k.title, src: k.src, why: k.why, at: k.at });
  }
  shown.delete(id); if (HS.hover === id) HS.hover = null;
  save(); changed();
}
export const find = (what: "thing" | "kept", id: string) => (what === "thing" ? HS.things : HS.kept).find(t => t.id === id);
/** Call after something on the ground has been moved. */
export const moved = () => { save(); changed(); };
