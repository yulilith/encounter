/* What people leave in the shared world: the walks they took and the lines they planted.
   Saved through playhtml (https://playhtml.fun), which keeps one public document per room on its
   own server. Anyone can read and write it, so everything read back is treated as untrusted:
   checked, capped and shown as plain text. If the server can't be reached, the same store
   keeps things in memory so the field still works. No names are stored. */
import { playhtml } from "playhtml";
import type { PageDataChannel } from "playhtml";
import { useSyncExternalStore } from "react";
import {
  LINES_KEPT, SHARED_CONNECT_MS, SHARED_ROOM, TRACE_MAX_CHARS, WALK_SAVE_POINTS, WALKS_KEPT, WEAR_FORGET_HALF_LIVES, WEAR_HALF_LIFE_MS,
} from "../config";

export type Walk = { pts: [number, number][]; at: number };
export type Line = { id: string; thing: string; x: number; y: number; text: string; at: number };

/* As stored: flat, small values. A walk's points are packed into one string, "x,y x,y …". */
type StoredWalk = { at: number; p: string };
type Stored<T> = { list: T[] };

export const shared = { walks: [] as Walk[], lines: [] as Line[], version: 0, online: false };

const listeners = new Set<() => void>();
const changed = () => { shared.version++; listeners.forEach(f => f()); };
export const onSharedChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
/** Re-renders a component whenever walks or lines change. */
export const useSharedVersion = () => useSyncExternalStore(onSharedChange, () => shared.version);

export const linesFor = (thing: string) => shared.lines.filter(l => l.thing === thing).sort((a, b) => b.at - a.at);

/* ---------- Connecting ---------- */
let connecting: Promise<boolean> | null = null;
/** Connects to playhtml once. Resolves false if it can't be reached. */
export function connect(): Promise<boolean> {
  return connecting ??= (async () => {
    try {
      playhtml.init({ room: SHARED_ROOM, onError: () => { shared.online = false; } });
      const ok = await Promise.race([
        playhtml.ready.then(() => true),
        new Promise<boolean>(r => setTimeout(() => r(false), SHARED_CONNECT_MS)),
      ]);
      shared.online = ok;
      return ok;
    } catch (err) {
      console.warn("[shared] other walkers' traces can't be reached right now", err);
      return false;
    }
  })();
}

let walksCh: PageDataChannel<Stored<StoredWalk>> | null = null;
let linesCh: PageDataChannel<Stored<Line>> | null = null;

export async function startShared() {
  if (!(await connect())) return;
  walksCh = playhtml.createPageData<Stored<StoredWalk>>("walks", { list: [] });
  linesCh = playhtml.createPageData<Stored<Line>>("lines", { list: [] });
  /* playhtml hands back live shared objects, not plain arrays, so copy them to plain data before checking. */
  const plain = <T,>(d: T): T | null => { try { return JSON.parse(JSON.stringify(d)); } catch { return null; } };
  const readWalks = (d: Stored<StoredWalk>) => { shared.walks = parseWalks(plain(d)); changed(); };
  const readLines = (d: Stored<Line>) => { shared.lines = parseLines(plain(d)); changed(); };
  walksCh.onUpdate(readWalks); linesCh.onUpdate(readLines);
  readWalks(walksCh.getData()); readLines(linesCh.getData());
}

/* ---------- Reading: trust nothing ---------- */
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e7;
const time = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

function parseWalks(d: Stored<StoredWalk> | null | undefined): Walk[] {
  const out: Walk[] = [], now = Date.now();
  for (const w of Array.isArray(d?.list) ? d.list.slice(-WALKS_KEPT) : []) {
    if (!w || !time(w.at) || typeof w.p !== "string" || w.p.length > WALK_SAVE_POINTS * 24) continue;
    const pts: [number, number][] = [];
    for (const pair of w.p.split(" ").slice(0, WALK_SAVE_POINTS + 1)) {
      const [x, y] = pair.split(",").map(Number);
      if (num(x) && num(y)) pts.push([x, y]);
    }
    if (pts.length > 1) out.push({ pts, at: Math.min(w.at, now) });
  }
  return out;
}

function parseLines(d: Stored<Line> | null | undefined): Line[] {
  const out: Line[] = [], now = Date.now(), seen = new Set<string>();
  for (const l of Array.isArray(d?.list) ? d.list.slice(-LINES_KEPT) : []) {
    if (!l || typeof l.id !== "string" || typeof l.thing !== "string" || typeof l.text !== "string" || !num(l.x) || !num(l.y) || !time(l.at)) continue;
    const text = l.text.trim().slice(0, TRACE_MAX_CHARS);
    if (!text || seen.has(l.id)) continue;
    seen.add(l.id);
    out.push({ id: l.id.slice(0, 40), thing: l.thing.slice(0, 80), x: l.x, y: l.y, text, at: Math.min(l.at, now) });
  }
  return out;
}

/* ---------- Writing ---------- */
export function saveWalk(pts: [number, number][]) {
  if (pts.length < 2) return;
  const at = Date.now(), kept = pts.slice(-WALK_SAVE_POINTS - 1).map(([x, y]) => [Math.round(x), Math.round(y)] as [number, number]);
  if (walksCh) {
    const forget = at - WEAR_HALF_LIFE_MS * WEAR_FORGET_HALF_LIVES;
    walksCh.setData(d => {
      d.list.push({ at, p: kept.map(p => p.join(",")).join(" ") });
      /* The ground grows back: walks too old to show are dropped, and only the most recent are kept. */
      while (d.list.length > 1 && (d.list.length > WALKS_KEPT || d.list[0].at < forget)) d.list.splice(0, 1);
    });
  } else { shared.walks = [...shared.walks, { pts: kept, at }].slice(-WALKS_KEPT); changed(); }
}

export function leaveLine(thing: string, x: number, y: number, text: string): boolean {
  const clean = text.trim().slice(0, TRACE_MAX_CHARS);
  if (!clean) return false;
  const line: Line = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), thing, x: Math.round(x), y: Math.round(y), text: clean, at: Date.now() };
  if (linesCh) {
    linesCh.setData(d => {
      d.list.push(line);
      while (d.list.length > LINES_KEPT) d.list.splice(0, 1);
    });
  } else { shared.lines = [...shared.lines, line].slice(-LINES_KEPT); changed(); }
  return true;
}

export function ago(t: number): string {
  const s = (Date.now() - t) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return Math.round(s / 60) + " minutes ago";
  if (s < 86400) return Math.round(s / 3600) + " hours ago";
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : d + " days ago";
}
