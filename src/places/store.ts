/* What the garden knows: your own plant, the sample plants, other people's plants, and who is where right now.
   (A person's plant, its window and its colours are together called their place here, from the earlier prototype.)

   Your place is kept in this browser (localStorage). It is shared with other people only while your window is open:
   then a copy is written to a public playhtml document, which anyone can read and anyone can change. So everything read
   back from there is treated as untrusted: checked, capped, shown as plain text, and never allowed to name a picture
   outside the ones this build ships with. The sample places are built in, made from real things with real links. */
import starter from "./starter.json";
import { playhtml } from "playhtml";
import type { PageDataChannel } from "playhtml";
import { useSyncExternalStore } from "react";
import { PLACE_BEAT_MS, PLACE_GONE_MS, KEPT_STORE, ME_STORE, PLANT_MAX_TWIGS, SEEN_STORE,
  KEEP_INK_MIN_CHROMA, KEEP_MIN_CHARS, IMAGES_STORE, MAP_SLOT, PLACE_MAX_THINGS, PLACE_NAME_MAX, PLACE_PRESENCE_MS, PLACE_PUBLISH_MS, PLACE_SPOT_TRIES, PLACE_SPREAD, PLACE_TEXT_MAX,
  PLACES_CONNECT_MS, PLACES_MAX_SHARED, PLACES_ROOM, STARTER_LINKS } from "../config";
import { HOLDERS, KINDS, PALETTES, WINDOWS, paletteOf, secondInk } from "./kit";
import { blobFor } from "./blob";
import { PLANTS, nextPlantNo } from "./plant";
import seeds from "./seeds.json";

export type Thing = {
  id: string; kind: string; x: number; y: number;
  /** What it holds, if anything: a passage someone kept and where it is from; or only where it is from, when a whole page
      was kept as a link; or an image kept from a page. An image you kept yourself is named "kept:" and its id: the
      picture itself stays in your browser (shots.ts), so other people see that branch as a link. */
  title?: string; text?: string; site?: string; url?: string; img?: string;
  /** Whose place it was kept from, when it was not kept from the page itself. */
  from?: string; at?: number;
};
export type Place = { id: string; name: string; about?: string; shape: number; palette: number; plant: number; things: Thing[]; mx: number; my: number; sample?: boolean };
/** Someone else, as far as anyone can tell: which view they are in, where their pointer is, and which blob they are drawn as (`p`). */
export type Person = { pid: string; v: string; x: number; y: number; p: number };
export type Kept = { id?: string; kind?: "link" | "image"; text: string; title?: string; url?: string; site?: string; img?: string; from?: string; at?: number };

/* ---------- Small tools ---------- */
export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A spot on the platform with the most room around it. Positions are in a circle of radius 1. */
function freeSpot(things: { x: number; y: number }[], rand: () => number = Math.random) {
  let best = { x: 0, y: 0 }, room = -1;
  for (let i = 0; i < PLACE_SPOT_TRIES; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * PLACE_SPREAD, x = r * Math.cos(a), y = r * Math.sin(a);
    const d = things.reduce((m, t) => Math.min(m, Math.hypot(t.x - x, t.y - y)), 2);
    if (d > room) { room = d; best = { x, y }; }
  }
  return best;
}
/** Where a place sits on the map. Slot 0 is the middle; the rest wind outward in rings of six, twelve, eighteen. */
function slot(i: number, jitter: number) {
  if (i === 0) return { mx: 0, my: 0 };
  let ring = 1, first = 1;
  while (i >= first + ring * 6) { first += ring * 6; ring++; }
  const a = ((i - first) / (ring * 6)) * Math.PI * 2 + ring * 0.5 + (jitter - 0.5) * 0.2;
  return { mx: Math.round(Math.cos(a) * ring * MAP_SLOT), my: Math.round(Math.sin(a) * ring * MAP_SLOT * 0.62) };
}

/* ---------- The sample places ---------- */
const TRY_PLANT = Number(new URLSearchParams(location.search).get("plant") ?? NaN);   // for trying a plant out: ?plant=11 on the address puts that plant in the last sample's window
const TRY_KEPT = Number(new URLSearchParams(location.search).get("kept") ?? NaN);     // for seeing a plant's stages: ?kept=2 gives every sample only its first two passages
const SAMPLE_PLANT = [7, 9, 10, 8, 4, 5, TRY_PLANT >= 0 && TRY_PLANT < PLANTS.length ? Math.floor(TRY_PLANT) : 11,   // pine, oak, acacia, maple, orchid, tulip, larkspur
  8, 7, 5, 9, 11, 6, 4, 10, 7, 5, 11, 9, 6];   // the later samples: maple, pine, tulip, oak, larkspur, foxglove, orchid, acacia, pine, tulip, larkspur, oak, foxglove
const SAMPLE_LOOK = [[4, 5], [14, 0], [0, 6], [15, 1], [16, 8], [19, 4], [18, 3],
  [17, 2], [6, 4], [20, 8], [10, 3], [14, 7], [3, 0], [19, 5], [12, 1], [16, 6], [2, 3], [18, 2], [11, 8], [15, 4]]; // [window shape, colour set] for each sample, by hand
const samples: Place[] = (seeds as { id: string; name: string; about: string; things: Kept[] }[]).map((s, i) => {
  const rand = rng(hash(s.id)), things: Thing[] = [];
  const put = (t: Omit<Thing, "x" | "y">) => things.push({ ...t, ...freeSpot(things, rand) });
  s.things.slice(0, TRY_KEPT >= 0 ? TRY_KEPT : undefined).forEach((t, j) => put({ ...t, id: `${s.id}-${j}`, kind: t.img && j % 2 === 0 ? "scroll" : HOLDERS[(i + j) % HOLDERS.length] }));
  const plant = SAMPLE_PLANT[i] ?? i % PLANTS.length;
  return { id: s.id, name: s.name, about: s.about, shape: SAMPLE_LOOK[i][0], palette: SAMPLE_LOOK[i][1], plant, things, sample: true, ...slot(i + 1, rand()) };
});

/* ---------- Your place ---------- */
const MINE = "encounter-place-mine", OPEN = "encounter-place-open", TAKEN = "encounter-place-taken";
function firstPlace(): Place {
  const id = "p" + newId(), rand = rng(hash(id));
  return { id, name: "", shape: Math.floor(rand() * WINDOWS.length), palette: Math.floor(rand() * PALETTES.length), plant: Math.floor(rand() * PLANTS.length), things: [], ...slot(8 + (hash(id) % 28), rand()) };
}
function readMine(): Place {
  try { const p = clean(JSON.parse(localStorage.getItem(MINE) ?? "null")); if (p) return p; } catch { /* start again */ }
  const first = firstPlace();
  try { localStorage.setItem(MINE, JSON.stringify(first)); } catch { /* it lasts until the tab closes */ }
  return first;
}

/* ---------- Reading anything that came from outside: trust nothing ---------- */
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").slice(0, max).trim() : "");
const web = (v: unknown) => { const s = str(v, 600); try { const u = new URL(s); return u.protocol === "https:" || u.protocol === "http:" ? u.href : ""; } catch { return ""; } };
const fin = (v: unknown, a: number, b: number, or = 0) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or);
function clean(raw: unknown): Place | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>, id = str(r.id, 40);
  if (!/^p[a-z0-9]{6,20}$/.test(id) || !Array.isArray(r.things)) return null;
  const things: Thing[] = [];
  for (const t of (r.things as Record<string, unknown>[]).slice(0, PLACE_MAX_THINGS)) {
    if (!t || typeof t !== "object") continue;
    const kind = str(t.kind, 20); if (!KINDS.some(k => k.id === kind)) continue;
    let x = fin(t.x, -1, 1), y = fin(t.y, -1, 1); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    const img = str(t.img, 80);
    things.push({
      id: str(t.id, 40) || newId(), kind, x, y,
      title: str(t.title, 200) || undefined, text: str(t.text, PLACE_TEXT_MAX) || undefined, site: str(t.site, 200) || undefined, url: web(t.url) || undefined,
      img: /^(places\/\d+\.jpg|kept:[a-z0-9-]{6,40})$/.test(img) ? img : undefined, from: str(t.from, PLACE_NAME_MAX) || undefined, at: fin(t.at, 0, Date.now() + 864e5) || undefined,
    });
  }
  return { id, name: str(r.name, PLACE_NAME_MAX), shape: Math.round(fin(r.shape, 0, 99)), palette: Math.round(fin(r.palette, 0, 99)), plant: Math.round(fin(r.plant, 0, 99)), things, mx: fin(r.mx, -1e4, 1e4), my: fin(r.my, -1e4, 1e4) };
}

/* ---------- The store ---------- */
const state = {
  mine: readMine(),
  open: localStorage.getItem(OPEN) === "1",
  shared: [] as Place[],
  people: [] as Person[],
  online: false,
  toast: "",
  version: 0,
};
const listeners = new Set<() => void>();
const changed = () => { state.version++; listeners.forEach(f => f()); };
export const usePlaces = () => { useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f); }; }, () => state.version); return state; };
export const allPlaces = () => [state.mine, ...state.shared.filter(p => p.id !== state.mine.id), ...samples];
export const placeById = (id: string) => allPlaces().find(p => p.id === id);
export const isMine = (p: Place) => p.id === state.mine.id;
export const nameOf = (p: Place) => (isMine(p) ? p.name || "your plant" : p.name || "someone");
/** Whether a thing holds something kept: a passage, or a page or image kept without one. */
export const held = (t: Thing) => !!(t.text || t.url);
/** What a plant shows as branches: the newest kept things it has room for, oldest first (so the newest is at the top). */
export const keptOf = (p: Place) => p.things.filter(held).sort((a, b) => (a.at ?? 0) - (b.at ?? 0)).slice(-PLANT_MAX_TWIGS);
/** When something was last kept on a plant, or 0 if that isn't known (the samples). */
/** When the last thing was kept, for showing under a window. A sample has no real times, so it is given a made-up one
    that stays put: between about twenty minutes and six days ago, fixed by which sample it is. */
export const lastKeptAt = (p: Place) => p.sample ? (p.things.length ? Date.now() - (20 + (hash(p.id) % 8600)) * 60000 : 0) : grewAt(p);
export const grewAt = (p: Place) => p.things.reduce((m, t) => Math.max(m, held(t) ? t.at ?? 0 : 0), 0);

/* When you last looked at each plant, so that what has grown since can be shown as new. Kept in this browser only. */
let looked: Record<string, number> = {};
try { looked = JSON.parse(localStorage.getItem(SEEN_STORE) ?? "{}") ?? {}; } catch { /* none */ }
export const seenAt = (id: string) => looked[id] ?? 0;
export function markSeen(id: string) {
  looked[id] = Date.now();
  try { localStorage.setItem(SEEN_STORE, JSON.stringify(looked)); } catch { /* it lasts until the tab closes */ }
}
/** How long ago, in plain words. */
export function ago(at: number, now = Date.now()) {
  const m = Math.round((now - at) / 60000);
  if (m < 2) return "just now";
  if (m < 55) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 2) return "an hour ago";
  if (h < 22) return `${h} hours ago`;
  const d = Math.round(h / 24);
  if (d < 2) return "yesterday";
  if (d < 12) return `${d} days ago`;
  const w = Math.round(d / 7);
  if (w < 8) return `${w} weeks ago`;
  const mo = Math.round(d / 30);
  return mo < 12 ? `${mo} months ago` : "over a year ago";
}

let toastTimer = 0;
export function toast(text: string) { state.toast = text; changed(); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { state.toast = ""; changed(); }, 3200); }

function changeMine(f: (p: Place) => void) {
  const next: Place = { ...state.mine, things: state.mine.things.map(t => ({ ...t })) };
  f(next); state.mine = next;
  try { localStorage.setItem(MINE, JSON.stringify(next)); } catch { /* full or blocked: it still works until the tab closes */ }
  changed(); publishSoon();
}
export const rename = (name: string) => { changeMine(p => { p.name = name.slice(0, PLACE_NAME_MAX); }); tellExtension(); };
export const nextWindow = () => changeMine(p => { p.shape = (p.shape + 1) % WINDOWS.length; });
export const nextColours = () => { changeMine(p => { p.palette = (p.palette + 1) % PALETTES.length; }); tellExtension(); };
export const nextPlant = () => changeMine(p => { p.plant = nextPlantNo(p.plant); });
export const moveThing = (id: string, x: number, y: number) => changeMine(p => {
  const t = p.things.find(t => t.id === id); if (!t) return;
  const d = Math.hypot(x, y), k = d > 0.94 ? 0.94 / d : 1; t.x = x * k; t.y = y * k;
});
export const setKind = (id: string, kind: string) => changeMine(p => { const t = p.things.find(t => t.id === id); if (t) t.kind = kind; });
export const removeThing = (id: string) => {
  /* A passage taken off your plant is also taken out of what the extension keeps, so the page it came from stops showing
     it to other readers (the next time you have that page open). */
  const gone = state.mine.things.find(t => t.id === id), store = ext();
  if (gone && held(gone) && store) void store.get([KEPT_STORE, IMAGES_STORE]).then((got: Record<string, unknown>) => {
    const all = (got[KEPT_STORE] ?? []) as Kept[], pic = gone.img?.startsWith("kept:") ? gone.img.slice(5) : "";
    /* The same page and the same words; a kept image is told from a kept link by its own id. */
    const left = all.filter(k => !(pic ? k.id === pic : k.kind !== "image" && k.url === gone.url && (k.text ?? "").replace(/\s+/g, " ").trim() === (gone.text ?? "")));
    const pics = { ...((got[IMAGES_STORE] ?? {}) as Record<string, unknown>) }; if (pic) delete pics[pic];
    if (left.length !== all.length || pic) return store.set({ [KEPT_STORE]: left, [IMAGES_STORE]: pics });
  }).catch(() => { /* cut off from the extension */ });
  changeMine(p => { p.things = p.things.filter(t => t.id !== id); });
};
export function addThing(kind: string) {
  if (state.mine.things.length >= PLACE_MAX_THINGS) { toast("your place is full"); return; }
  changeMine(p => { p.things.push({ id: newId(), kind, ...freeSpot(p.things) }); });
}
/** Keeps a passage in your place, or a page as a link (kind "link"), or an image. It is put in the next holder and stood
    where there is most room. Returns the new thing's id. */
export function keep(k: Kept, quiet = false): string | null {
  const text = k.text.replace(/\s+/g, " ").trim().slice(0, PLACE_TEXT_MAX);
  const words = text.length >= KEEP_MIN_CHARS;
  if (!words && !k.img && !(k.kind === "link" && web(k.url))) return null;
  if (state.mine.things.length >= PLACE_MAX_THINGS) { toast("your plant can't hold any more"); return null; }
  const id = newId(), holding = state.mine.things.filter(t => held(t) || t.img).length;
  changeMine(p => {
    p.things.push({
      id, kind: k.img ? "scroll" : HOLDERS[holding % HOLDERS.length], ...freeSpot(p.things),
      text: words || !k.kind ? text : undefined, title: k.title?.slice(0, 200), site: k.site?.slice(0, 200), url: web(k.url) || undefined, img: k.img, from: k.from, at: k.at ?? Date.now(),
    });
  });
  if (!quiet) toast("your plant grew a branch");
  return id;
}

/* ---------- Passages kept by the extension ----------
   The extension keeps what you highlight on any page (chrome.storage.local). Each passage is taken in once and becomes a
   branch. When this page is the extension's own (the new tab page) it reads them itself; when it is an ordinary web
   page (in development) it asks, and the extension's script on that page answers. */
const ext = () => { try { return typeof chrome !== "undefined" && chrome.storage?.local ? chrome.storage.local : null; } catch { return null; } };
function takeIn(items: unknown) {
  if (!Array.isArray(items)) return;
  let taken: string[] = []; try { taken = JSON.parse(localStorage.getItem(TAKEN) ?? "[]"); } catch { /* none */ }
  let n = 0;
  for (const it of items as Kept[]) {
    const id = str(it?.id, 40); if (!id || taken.includes(id)) continue;
    taken.push(id);
    const kind = it.kind === "image" || it.kind === "link" ? it.kind : undefined;
    if (keep({ kind, img: kind === "image" ? "kept:" + id : undefined, text: kind ? "" : str(it.text, PLACE_TEXT_MAX), title: str(it.title, 200), url: str(it.url, 600), site: str(it.site, 200), at: fin(it.at, 0, Date.now()) || undefined }, true)) n++;
  }
  localStorage.setItem(TAKEN, JSON.stringify(taken.slice(-2000)));
  if (n) toast(n === 1 ? "your plant grew a branch from what you kept" : "your plant grew branches from what you kept");
}
/** The ink your highlights are made in on web pages: your plant's print ink (its second ink, if the print ink is nearly
    grey), and whichever of the colour set's ink and paper reads better on it for the words. */
export function highlightInk(palette: number) {
  const p = paletteOf(palette), v = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const chroma = (h: string) => { const c = v(h); return Math.max(...c) - Math.min(...c); }, lum = (h: string) => { const c = v(h); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
  const ink = chroma(p.print) >= KEEP_INK_MIN_CHROMA ? p.print : secondInk(p);
  return { ink, on: Math.abs(lum(p.ink) - lum(ink)) >= Math.abs(lum(p.paper) - lum(ink)) ? p.ink : p.paper };
}
/** Tells the extension's page script which plant is yours and whether your window is open, so that someone who meets
    your blob on a web page can look in, and what ink your plant is printed in, so that what you highlight on a page is
    in your plant's colour. Nothing else about you is put there. */
function tellExtension() {
  /* Not from inside a frame on someone else's page: if the browser gave that frame a storage of its own, the plant in it
     would not be the real one. */
  if (window.top !== window) return;
  try { void ext()?.set({ [ME_STORE]: { id: state.mine.id, open: state.open, ...highlightInk(state.mine.palette), ...(state.open && state.mine.name ? { name: state.mine.name } : {}) } }); } catch { /* not in the extension */ }
}
export function askExtension() {
  /* Lilith's own links (starter.json) go onto the plant once, like passages kept by the extension, so that her plant
     is not bare in the demo. Each is taken in one time only: pruned, it stays gone. */
  if (STARTER_LINKS || new URLSearchParams(location.search).get("starter") === "1") takeIn(starter);   // only hers: off for everyone, on for a garden page opened with ?starter=1
  const store = ext();
  if (store) {
    const read = async () => { try { takeIn((await store.get(KEPT_STORE))[KEPT_STORE]); } catch { /* cut off from the extension */ } };
    try { chrome.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => { if (area === "local" && KEPT_STORE in changes) void read(); }); } catch { /* cut off */ }
    void read(); tellExtension();
    return;
  }
  addEventListener("message", e => { if (e.source === window && e.data?.type === "encounter-places:kept") takeIn(e.data.items); });
  postMessage({ type: "encounter-places:hello" }, location.origin);
}

/* ---------- Other people: their places, and where they are right now ---------- */
type Stored = { by: Record<string, unknown> };
let channel: PageDataChannel<Stored> | null = null;
let people: typeof playhtml.people | null = null;
let publishTimer = 0;

function publish() {
  if (!channel) return;
  const mine = state.mine, open = state.open;
  channel.setData(d => {
    if (!d.by) d.by = {};
    if (open) d.by[mine.id] = JSON.parse(JSON.stringify({ ...mine, at: Date.now() }));
    else if (mine.id in d.by) delete d.by[mine.id];
  });
}
function publishSoon() { clearTimeout(publishTimer); publishTimer = window.setTimeout(publish, PLACE_PUBLISH_MS); }
/** Opens or closes your window. Closed, your place is only in this browser. Open, other people can find it and walk in. */
export function setOpen(open: boolean) {
  state.open = open; localStorage.setItem(OPEN, open ? "1" : "0"); changed(); publish(); tellExtension();
  toast(open ? (state.online ? "your window is open: other people can look in" : "your window is open, but the shared room can't be reached right now") : "your window is closed: only you can see your plant");
}

/* Who is here right now. A blob should mean "someone is here now", so it can't rest on the shared room alone: the room
   keeps a person's last word for a long time after their page has gone, and a page left open in a hidden tab would sit
   in a place for ever. So each page sends a beat while it is on screen, takes itself out when it is hidden, and everyone
   else drops a person whose beat has stopped. */
const seen = new Map<string, { sig: string; at: number }>();
let everyoneNow: { pid: string; isMe: boolean; presence: Record<string, unknown> }[] = [];
function readPeople() {
  const now = Date.now(), next: Person[] = [], pids = new Set<string>();
  for (const p of everyoneNow) {
    const v = p.presence?.where as Record<string, unknown> | undefined;
    if (p.isMe || !v || typeof v.v !== "string") continue;
    pids.add(p.pid);
    const sig = JSON.stringify(v), was = seen.get(p.pid);
    if (!was || was.sig !== sig) seen.set(p.pid, { sig, at: now });
    if (now - seen.get(p.pid)!.at > PLACE_GONE_MS) continue;
    next.push({ pid: p.pid, v: v.v.slice(0, 40), x: fin(v.x, -1e4, 1e4), y: fin(v.y, -1e4, 1e4), p: Math.round(fin(v.p, 0, 99)) });
  }
  for (const pid of seen.keys()) if (!pids.has(pid)) seen.delete(pid);
  if (JSON.stringify(next) !== JSON.stringify(state.people)) { state.people = next; changed(); }
}

function join() {
  state.online = true;
  channel = playhtml.createPageData<Stored>("places", { by: {} });
  const read = (d: Stored) => {
    let plain: Stored | null = null; try { plain = JSON.parse(JSON.stringify(d)); } catch { /* unreadable */ }
    state.shared = Object.values(plain?.by ?? {}).slice(0, PLACES_MAX_SHARED).map(p => clean(p)).filter((p): p is Place => !!p);
    changed();
  };
  channel.onUpdate(read); read(channel.getData());
  publish();
  people = playhtml.people;
  people.onChange("where", everyone => { everyoneNow = everyone as typeof everyoneNow; readPeople(); });
  const say = () => { if (lastWhere) people?.setMyPresence("where", document.hidden ? null : { ...lastWhere, n: ++beat }); };
  setInterval(() => { if (!document.hidden) say(); readPeople(); }, PLACE_BEAT_MS);
  document.addEventListener("visibilitychange", say);
  addEventListener("pagehide", () => people?.setMyPresence("where", null));
  addEventListener("pageshow", say);
  say();
  changed();
}

export async function startShared() {
  try {
    playhtml.init({ room: PLACES_ROOM, onError: () => { state.online = false; changed(); } });
    /* If the room is slow to answer, the page carries on alone, and joins whenever the room does answer. */
    let joined = false;
    const ready = playhtml.ready.then(() => { if (!joined) { joined = true; join(); } return true; });
    await Promise.race([ready, new Promise<boolean>(r => setTimeout(() => r(false), PLACES_CONNECT_MS))]);
  } catch (err) {
    console.warn("[places] other people can't be reached right now", err);
  }
}

let lastWhere: { v: string; x: number; y: number; p: number } | null = null, sentAt = 0, beat = 0;
/** Which blob you are: the one that goes with your plant, here and on web pages (blob.ts). */
export const myLight = blobFor(state.mine.id);
/** Tells everyone which view you are in and where your pointer is there, so that you show up to them as a blob.
    `v` is "windows", "map" or a place's id. */
export function iAmAt(v: string, x: number, y: number, now = false) {
  const next = { v, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, p: myLight };
  const t = performance.now();
  if (!now && lastWhere?.v === v && t - sentAt < PLACE_PRESENCE_MS) return;
  lastWhere = next; sentAt = t;
  if (!document.hidden) people?.setMyPresence("where", { ...next, n: beat });
}
export const peopleIn = (v: string) => state.people.filter(p => p.v === v);

/* ---------- The same page on different plants ----------
   Two people's passages are from the same page when the addresses agree once the bits that differ for no reason are
   taken off: "www.", a trailing slash, the fragment, and the query parts that only track where a click came from
   (as the extension does when it puts two readers of one page in one room). */
export function pageOf(url?: string): string {
  if (!url) return "";
  try {
    const u = new URL(url), q = new URLSearchParams(u.search);
    for (const k of [...q.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|ref$|ref_|igshid$|si$)/i.test(k)) q.delete(k);
    q.sort();
    const rest = q.toString();
    return u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/+$/, "") + (rest ? "?" + rest : "");
  } catch { return ""; }
}
let pagesAt = -1, pages = new Map<string, { place: Place; thing: Thing }[]>();
function pageIndex() {
  if (pagesAt === state.version) return pages;
  pagesAt = state.version; pages = new Map();
  for (const place of allPlaces()) for (const thing of place.things) {
    const k = held(thing) ? pageOf(thing.url) : ""; if (!k) continue;
    const list = pages.get(k) ?? []; pages.set(k, list);
    /* One passage a person for a page: their newest. */
    const had = list.findIndex(o => o.place.id === place.id);
    if (had < 0) list.push({ place, thing }); else if ((thing.at ?? 0) >= (list[had].thing.at ?? 0)) list[had] = { place, thing };
  }
  return pages;
}
/** Everyone else who has kept from the page a passage is from, each with what they kept there. They are in no order that
    means anything, and they are never counted. */
export const alsoKept = (place: Place, thing: Thing) => (pageIndex().get(pageOf(thing.url)) ?? []).filter(o => o.place.id !== place.id);
/** Whether two people have kept from any one page. */
export const sharePage = (a: Place, b: Place) => a.id !== b.id && a.things.some(t => t.url && alsoKept(a, t).some(o => o.place.id === b.id));
