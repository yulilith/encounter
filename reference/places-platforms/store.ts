/* What the places prototype knows: your own place, the sample places, other people's places, and who is where right now.

   Your place is kept in this browser (localStorage). It is shared with other people only while your window is open:
   then a copy is written to a public playhtml document, which anyone can read and anyone can change. So everything read
   back from there is treated as untrusted: checked, capped, shown as plain text, and never allowed to name a picture
   outside the ones this build ships with. The sample places are built in, made from real things with real links. */
import { playhtml } from "playhtml";
import type { PageDataChannel } from "playhtml";
import { useSyncExternalStore } from "react";
import { PLACE_BEAT_MS, PLACE_GONE_MS,
  KEEP_MIN_CHARS, MAP_SLOT, PLACE_MAX_THINGS, PLACE_NAME_MAX, PLACE_PRESENCE_MS, PLACE_PUBLISH_MS, PLACE_SPOT_TRIES, PLACE_SPREAD, PLACE_TEXT_MAX,
  PLACES_CONNECT_MS, PLACES_MAX_SHARED, PLACES_ROOM,
} from "../config";
import { BLOBS, HOLDERS, KINDS, PALETTES, WINDOWS } from "./kit";
import seeds from "./seeds.json";

export type Thing = {
  id: string; kind: string; x: number; y: number;
  /** What it holds, if anything: a passage someone kept, where it is from, and sometimes a picture. */
  title?: string; text?: string; site?: string; url?: string; img?: string;
  /** Whose place it was kept from, when it was not kept from the page itself. */
  from?: string; at?: number;
};
export type Place = { id: string; name: string; about?: string; shape: number; palette: number; things: Thing[]; mx: number; my: number; sample?: boolean };
/** Someone else, as far as anyone can tell: which view they are in, where their pointer is, and which blob they are drawn as (`p`). */
export type Person = { pid: string; v: string; x: number; y: number; p: number };
export type Kept = { id?: string; text: string; title?: string; url?: string; site?: string; img?: string; from?: string; at?: number };

/* ---------- Small tools ---------- */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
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
const FURNISH = ["swing", "willow", "pond", "bench", "slide", "gate", "bamboo", "rock", "stairs", "hammock", "seesaw", "lotus", "table", "ladder"];
const SAMPLE_LOOK = [[4, 5], [1, 0], [0, 6], [7, 1], [9, 2], [2, 4], [5, 3]]; // [window shape, colour set] for each sample, by hand
const samples: Place[] = (seeds as { id: string; name: string; about: string; things: Kept[] }[]).map((s, i) => {
  const rand = rng(hash(s.id)), things: Thing[] = [];
  const put = (t: Omit<Thing, "x" | "y">) => things.push({ ...t, ...freeSpot(things, rand) });
  for (let k = 0; k < 3; k++) put({ id: `${s.id}-f${k}`, kind: FURNISH[(i * 3 + k * 5 + Math.floor(rand() * 3)) % FURNISH.length] });
  s.things.forEach((t, j) => put({ ...t, id: `${s.id}-${j}`, kind: t.img && j % 2 === 0 ? "scroll" : HOLDERS[(i + j) % HOLDERS.length] }));
  return { id: s.id, name: s.name, about: s.about, shape: SAMPLE_LOOK[i][0], palette: SAMPLE_LOOK[i][1], things, sample: true, ...slot(i + 1, rand()) };
});

/* ---------- Your place ---------- */
const MINE = "encounter-place-mine", OPEN = "encounter-place-open", TAKEN = "encounter-place-taken";
function firstPlace(): Place {
  const id = "p" + newId(), rand = rng(hash(id)), things: Thing[] = [];
  for (const kind of ["willow", "bench", "pond"]) things.push({ id: newId(), kind, ...freeSpot(things, rand) });
  return { id, name: "", shape: Math.floor(rand() * WINDOWS.length), palette: Math.floor(rand() * PALETTES.length), things, ...slot(8 + (hash(id) % 28), rand()) };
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
      img: /^places\/\d+\.jpg$/.test(img) ? img : undefined, from: str(t.from, PLACE_NAME_MAX) || undefined, at: fin(t.at, 0, Date.now() + 864e5) || undefined,
    });
  }
  return { id, name: str(r.name, PLACE_NAME_MAX), shape: Math.round(fin(r.shape, 0, 99)), palette: Math.round(fin(r.palette, 0, 99)), things, mx: fin(r.mx, -1e4, 1e4), my: fin(r.my, -1e4, 1e4) };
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
export const nameOf = (p: Place) => (isMine(p) ? p.name || "your place" : p.name || "someone");

let toastTimer = 0;
export function toast(text: string) { state.toast = text; changed(); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { state.toast = ""; changed(); }, 3200); }

function changeMine(f: (p: Place) => void) {
  const next: Place = { ...state.mine, things: state.mine.things.map(t => ({ ...t })) };
  f(next); state.mine = next;
  try { localStorage.setItem(MINE, JSON.stringify(next)); } catch { /* full or blocked: it still works until the tab closes */ }
  changed(); publishSoon();
}
export const rename = (name: string) => changeMine(p => { p.name = name.slice(0, PLACE_NAME_MAX); });
export const nextWindow = () => changeMine(p => { p.shape = (p.shape + 1) % WINDOWS.length; });
export const nextColours = () => changeMine(p => { p.palette = (p.palette + 1) % PALETTES.length; });
export const moveThing = (id: string, x: number, y: number) => changeMine(p => {
  const t = p.things.find(t => t.id === id); if (!t) return;
  const d = Math.hypot(x, y), k = d > 0.94 ? 0.94 / d : 1; t.x = x * k; t.y = y * k;
});
export const setKind = (id: string, kind: string) => changeMine(p => { const t = p.things.find(t => t.id === id); if (t) t.kind = kind; });
export const removeThing = (id: string) => changeMine(p => { p.things = p.things.filter(t => t.id !== id); });
export function addThing(kind: string) {
  if (state.mine.things.length >= PLACE_MAX_THINGS) { toast("your place is full"); return; }
  changeMine(p => { p.things.push({ id: newId(), kind, ...freeSpot(p.things) }); });
}
/** Keeps a passage in your place. It is put in the next holder and stood where there is most room. Returns the new thing's id. */
export function keep(k: Kept): string | null {
  const text = k.text.replace(/\s+/g, " ").trim().slice(0, PLACE_TEXT_MAX);
  if (text.length < KEEP_MIN_CHARS && !k.img) return null;
  if (state.mine.things.length >= PLACE_MAX_THINGS) { toast("your place is full"); return null; }
  const id = newId(), held = state.mine.things.filter(t => t.text || t.img).length;
  changeMine(p => {
    p.things.push({
      id, kind: k.img ? "scroll" : HOLDERS[held % HOLDERS.length], ...freeSpot(p.things),
      text, title: k.title?.slice(0, 200), site: k.site?.slice(0, 200), url: web(k.url) || undefined, img: k.img, from: k.from, at: k.at ?? Date.now(),
    });
  });
  toast("kept in your place");
  return id;
}

/* ---------- Passages kept by the extension ----------
   The extension keeps what you highlight on any page. When this page opens it asks for them, and the extension's script
   on this page (and only on the addresses listed in config) answers. Each passage is taken in once. */
export function askExtension() {
  addEventListener("message", e => {
    if (e.source !== window || e.data?.type !== "encounter-places:kept" || !Array.isArray(e.data.items)) return;
    let taken: string[] = []; try { taken = JSON.parse(localStorage.getItem(TAKEN) ?? "[]"); } catch { /* none */ }
    let n = 0;
    for (const it of e.data.items as Kept[]) {
      const id = str(it?.id, 40); if (!id || taken.includes(id)) continue;
      taken.push(id);
      if (keep({ text: str(it.text, PLACE_TEXT_MAX), title: str(it.title, 200), url: str(it.url, 600), site: str(it.site, 200), at: fin(it.at, 0, Date.now()) || undefined })) n++;
    }
    localStorage.setItem(TAKEN, JSON.stringify(taken.slice(-2000)));
    if (n) toast(n === 1 ? "a passage you highlighted is in your place" : "passages you highlighted are in your place");
  });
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
  state.open = open; localStorage.setItem(OPEN, open ? "1" : "0"); changed(); publish();
  toast(open ? (state.online ? "your window is open: other people can visit" : "your window is open, but the shared room can't be reached right now") : "your window is closed: only you can see your place");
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
/** Which blob you are for this visit. It is not kept and has nothing to do with your place, so it doesn't say who you are. */
const myLight = Math.floor(Math.random() * BLOBS.length);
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
