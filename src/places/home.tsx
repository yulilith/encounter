/* The home screen's three views, and the switch between them (asked for on 11 December 2026):
     windows  your wall: your own plant and the ones you have added (the wall itself is Garden, in App.tsx)
     leaves   what other people have kept since you last looked, friends and strangers alike. One leaf is one passage,
              and it is a whole leaf or petal of that person's kind of plant (an orchid's petal, a maple leaf, a sprig
              of pine), made here and printed in the plant's ink on its own sky. They fall, and come to rest in a pile along the bottom. Point at one for its first words; click
              to read it.
     map      everyone's windows, friends and strangers, standing on topography lines printed in the same ink as the
              plants. It has no edge: drag to wander.
   Nothing here is ordered or sized by how much it is looked at. Leaves fall newest first; the map's places are fixed. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createNoise2D } from "simplex-noise";
import {
  HOME_VIEW_STORE, LEAF_EVERY_MS, LEAF_FALL_PX_S, LEAF_FLOOR_PX, LEAF_PILE_BIN_PX, LEAF_PILE_RISE_PX, LEAF_SIZE_PX, LEAF_SWAY_HZ, LEAF_SWAY_PX, LEAF_TAG_WORDS,
  LEAF_BEND, LEAF_BLOTCH, LEAF_HOLES, LEAF_KINDS_EACH, LEAF_PLATE_PX, LEAF_ROUGH, LEAF_SPECKS, LEAF_TURN, LEAF_WOBBLE, LEAVES_MAX, LEAVES_SKY, LEAVES_SEEN_STORE, LEAVES_STANDIN, LEAVES_WAIT_MS, MAP_CONTOUR_CELL_PX, MAP_CONTOUR_INTERVAL, MAP_CONTOUR_OPACITY, MAP_CONTOUR_WIDTH_PX, MAP_HILL_HEIGHT, MAP_INK,
  MAP_HILL_SPREAD, MAP_KEY_STEP_PX, MAP_PLANT_PX, MAP_SLOT, MAP_TERRAIN_SCALE, MAP_ZOOM_MAX, MAP_ZOOM_MIN, MAP_ZOOM_START, PRINT_LEAF, PRINT_LEAF_MIN_PX, RISO_GRAIN, RISO_PATCHY, RISO_SHIFT_PX, WINDOW_ADDED_WORDS,
} from "../config";
import { seeded } from "../world/random";
import { WindowOn } from "./App";
import { isFriend, setFriend, useFriends } from "./friends";
import { Ink } from "./ink";
import { PLANTS, plantNo } from "./plant";
import { Blob, paletteOf, type Palette } from "./kit";
import { ago, allPlaces, hash, iAmAt, isMine, keep, keptOf, nameOf, peopleIn, usePlaces, type Place, type Thing } from "./store";
import "./home.css";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const between = ([a, b]: [number, number], t: number) => a + (b - a) * t;
const openPlant = (id: string) => { location.hash = `/p/${id}`; };
/** The first few words of a passage. */
export function firstWords(text: string, n: number) {
  const words = text.trim().split(/\s+/), cut = words.slice(0, n).join(" ").replace(/[.,;:!?"'’”)\]]+$/, "");
  return cut + (words.length > n ? "…" : "");
}
/** What was last added to a plant, in its own first words. Empty when nothing has been. */
export function addedOf(place: Place) {
  const last = keptOf(place).at(-1);
  return last?.text ? `“${firstWords(last.text, WINDOW_ADDED_WORDS)}”` : "";
}

/* ---------- Which of the three you are in: kept in the address, and remembered for the next time you open it ---------- */
const TABS = ["windows", "leaves", "map"] as const;
export type Tab = (typeof TABS)[number];
const isTab = (v: unknown): v is Tab => TABS.includes(v as Tab);
const lastTab = (): Tab => { try { const v = localStorage.getItem(HOME_VIEW_STORE); return isTab(v) ? v : "windows"; } catch { return "windows"; } };
const readTab = (): Tab => { const h = location.hash.replace(/^#\/?/, ""); return isTab(h) ? h : lastTab(); };
function setTab(t: Tab) { try { localStorage.setItem(HOME_VIEW_STORE, t); } catch { /* not remembered */ } location.hash = "/" + t; }
/** Back to the home screen, in the view you left it in. */
export const goHome = () => { location.hash = "/" + lastTab(); };

export function Home({ wall }: { wall: ReactNode }) {
  const [tab, set] = useState<Tab>(readTab);
  useEffect(() => { const f = () => set(readTab()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return (
    <>
      <div className="views" role="tablist" aria-label="ways to look at the garden">
        {TABS.map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === "windows" ? wall : tab === "leaves" ? <Leaves /> : <PlantMap />}
    </>
  );
}

/** On someone else's plant: put it on your wall, or take it down. */
export function WallButton({ place }: { place: Place }) {
  useFriends();
  const on = isFriend(place.id);
  return <button type="button" className={"wall-btn" + (on ? " on" : "")} aria-pressed={on} onClick={() => setFriend(place.id, !on)}>{on ? "on your wall · take down" : "add to my wall"}</button>;
}

/* ---------- Leaves ---------- */
type Item = { thing: Thing; place: Place };
type Fall = Item & {
  pal: Palette; size: number; x0: number; x: number; y: number; vy: number; amp: number; hz: number; ph: number;
  rot: number; lie: number; from: number; landed: boolean;
};
/* ---------- A whole leaf or petal for each kind of plant ----------
   Nothing is cut out of a plant's picture. Each kind of plant has its own whole leaf or petal (an orchid's petal, a
   tulip's petal, a maple leaf, an oak leaf, a sprig of pine needles, a frond of acacia, a foxglove bell), drawn here in
   tones: dense toward its base and its folds, lighter toward its edge, with its veins left open. The print (ink.ts) then
   pushes it through the same screen of lines as the photographs, in the plant's ink, over a flat layer of the
   plant's sky, like a two-colour risograph. So it is printed like the plants without being a piece of one. */
const B = (v: number) => `rgb(0,0,${Math.round(clamp(v, 0, 1) * 255)})`;   // a tone: the print's lines are thick where this is high
type Rand = () => number;
const randOf = (seed: number): Rand => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** A blade: an outline to fill, how it is shaded, and its veins (each a run of points). Units: the leaf is about 1 long, stalk down. */
type Blade = { body: Path2D; veins: number[][]; stalk?: number[]; from: [number, number]; spots?: number[][] };
const oval = (w: number, tip: number, low = 0.42): Path2D => { const p = new Path2D(); p.moveTo(0, low); p.bezierCurveTo(w * 1.3, low - 0.2, w * tip, -0.25, 0, -0.5); p.bezierCurveTo(-w * tip, -0.25, -w * 1.3, low - 0.2, 0, low); p.closePath(); return p; };
const feather = (w: number, n: number, low = 0.36): number[][] => { const v: number[][] = [[0, low, 0, -0.44]]; for (let i = 0; i < n; i++) { const y = low - 0.08 - (i / n) * 0.62, r = w * (0.95 - 0.5 * Math.abs(i / n - 0.35)); v.push([0, y, r * 0.5, y - 0.1, r, y - 0.13], [0, y, -r * 0.5, y - 0.1, -r, y - 0.13]); } return v; };
function blade(kind: string, rand: Rand): Blade | null {
  if (kind === "orchid") {   // a broad round petal, veined like a fan from its narrow foot
    const p = new Path2D(); p.moveTo(0, 0.46); p.bezierCurveTo(0.16, 0.4, 0.62, 0.12, 0.46, -0.26); p.bezierCurveTo(0.36, -0.5, 0.1, -0.5, 0, -0.44); p.bezierCurveTo(-0.1, -0.5, -0.36, -0.5, -0.46, -0.26); p.bezierCurveTo(-0.62, 0.12, -0.16, 0.4, 0, 0.46); p.closePath();
    const veins: number[][] = []; for (let i = -6; i <= 6; i++) { const a = i * 0.17; veins.push([0, 0.44, Math.sin(a) * 0.34, 0.1 - Math.cos(a) * 0.1, Math.sin(a * 1.25) * 0.5, 0.0 - Math.cos(a) * 0.46]); }
    return { body: p, veins, from: [0, 0.46] };
  }
  if (kind === "tulip" || kind === "larkspur") {   // a cupped petal, pointed, veined along its length
    const w = kind === "tulip" ? 0.36 : 0.3, p = new Path2D(); p.moveTo(0, 0.48); p.bezierCurveTo(w * 1.25, 0.34, w * 1.15, -0.22, 0.02, -0.5); p.bezierCurveTo(-w * 1.15, -0.22, -w * 1.25, 0.34, 0, 0.48); p.closePath();
    const veins: number[][] = []; for (let i = -4; i <= 4; i++) veins.push([0, 0.46, i * 0.105 * (w / 0.36), 0.05, i * 0.03, -0.42]);
    return { body: p, veins, from: [0, 0.48] };
  }
  if (kind === "foxglove") {   // one bell, spotted at its mouth
    const p = new Path2D(); p.moveTo(-0.11, -0.48); p.lineTo(0.11, -0.48); p.bezierCurveTo(0.2, -0.1, 0.3, 0.2, 0.42, 0.34); p.quadraticCurveTo(0.2, 0.52, 0, 0.46); p.quadraticCurveTo(-0.2, 0.52, -0.42, 0.34); p.bezierCurveTo(-0.3, 0.2, -0.2, -0.1, -0.11, -0.48); p.closePath();
    const spots: number[][] = []; for (let i = 0; i < 16; i++) spots.push([(rand() - 0.5) * 0.44, 0.08 + rand() * 0.3, 0.012 + rand() * 0.02]);
    return { body: p, veins: [[-0.05, -0.46, -0.12, 0, -0.2, 0.4], [0.05, -0.46, 0.12, 0, 0.2, 0.4], [0, -0.46, 0, 0, 0, 0.44]], from: [0, -0.48], spots };
  }
  if (kind === "maple") {   // five pointed lobes, toothed, on a long stalk
    const tips = [[0, 0.5, 27], [50, 0.45, 25], [-50, 0.45, 25], [104, 0.3, 24], [-104, 0.3, 24]], p = new Path2D(), cy = 0.1;
    for (let d = -180; d <= 180; d += 1.2) {
      let r = 0.1;
      for (const [at, len, wide] of tips) { const off = Math.abs(d - at) / wide; if (off < 1) r = Math.max(r, len * (1 - Math.pow(off, 1.25)) + 0.1); }
      r *= 1 + 0.045 * Math.sin(d * 0.62) * (r > 0.14 ? 1 : 0);
      const a = (d * Math.PI) / 180, x = Math.sin(a) * r, y = cy - Math.cos(a) * r;
      if (d === -180) p.moveTo(x, y); else p.lineTo(x, y);
    }
    p.closePath();
    const veins = tips.map(([at, len]) => { const a = (at * Math.PI) / 180; return [0, cy + 0.06, Math.sin(a) * (len + 0.06), cy - Math.cos(a) * (len + 0.06)]; });
    for (const [at, len] of tips.slice(0, 3)) for (const side of [-1, 1]) { const a = (at * Math.PI) / 180, b = ((at + side * 28) * Math.PI) / 180, m = len * 0.5; veins.push([Math.sin(a) * m, cy - Math.cos(a) * m, Math.sin(a) * m + Math.sin(b) * 0.16, cy - Math.cos(a) * m - Math.cos(b) * 0.16]); }
    return { body: p, veins, stalk: [0, cy + 0.08, 0.03, 0.34, -0.02, 0.5], from: [0, cy + 0.08] };
  }
  if (kind === "oak") {   // long, with round lobes down both sides
    const half = (t: number) => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.02)), 0.6) * (0.62 + 0.38 * Math.cos(Math.PI * 2 * 4 * t + 0.6)), p = new Path2D(), N = 90, yOf = (t: number) => 0.4 - t * 0.9;
    p.moveTo(0, 0.4); for (let i = 1; i <= N; i++) p.lineTo(half(i / N), yOf(i / N)); for (let i = N; i >= 0; i--) p.lineTo(-half(i / N), yOf(i / N)); p.closePath();
    const veins: number[][] = [[0, 0.4, 0, -0.48]]; for (let k = 0; k < 4; k++) { const t = (k + 0.42) / 4, y = yOf(t); veins.push([0, y + 0.07, half(t) * 0.9, y], [0, y + 0.07, -half(t) * 0.9, y]); }
    return { body: p, veins, stalk: [0, 0.4, 0.01, 0.46, -0.01, 0.52], from: [0, 0.4] };
  }
  if (kind === "pine" || kind === "acacia") return null;   // not one blade: see sprig()
  /* The drawn trees: a plain leaf, each kind its own width. */
  const w = kind === "slender" ? 0.17 : kind === "round" ? 0.42 : kind === "tiered" ? 0.24 : 0.31;
  return { body: oval(w, kind === "round" ? 1.25 : 1.05), veins: feather(w, kind === "slender" ? 7 : 5), stalk: [0, 0.4, 0.02, 0.5, -0.02, 0.58], from: [0, 0.42] };
}
/** Pine and acacia shed more than one blade at a time: a sprig of needles, a frond of small leaflets. */
function sprig(g: CanvasRenderingContext2D, kind: string, rand: Rand) {
  g.lineCap = "round"; g.strokeStyle = g.fillStyle = B(1);
  if (kind === "pine") {
    g.lineWidth = 0.034; g.beginPath(); g.moveTo(0, 0.5); g.quadraticCurveTo(0.03, 0.2, 0, -0.02); g.stroke();
    g.lineWidth = 0.022;
    for (let i = 0; i < 22; i++) {
      const t = i / 21, y0 = 0.3 - t * 0.34, a = (t < 0.5 ? (i % 2 ? 1 : -1) * (0.5 + rand() * 0.5) : (rand() - 0.5) * 1.5), len = 0.34 + rand() * 0.16, bend = (rand() - 0.5) * 0.12;
      g.beginPath(); g.moveTo(0, y0); g.quadraticCurveTo(Math.sin(a) * len * 0.5 + bend, y0 - Math.cos(a) * len * 0.5, Math.sin(a) * len, y0 - Math.cos(a) * len); g.stroke();
    }
    return;
  }
  const sway = (rand() - 0.5) * 0.14, at = (t: number): [number, number] => [sway * Math.sin(t * Math.PI), 0.5 - t * 0.96];
  g.lineWidth = 0.018; g.beginPath(); g.moveTo(...at(0)); for (let i = 1; i <= 20; i++) g.lineTo(...at(i / 20)); g.stroke();
  for (let i = 0; i < 11; i++) {
    const t = 0.14 + (i / 10) * 0.84, [x, y] = at(t), size = 0.15 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
    for (const side of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(side * (1.05 + rand() * 0.15)); g.fillStyle = B(0.72 + rand() * 0.28); g.beginPath(); g.ellipse(0, -size * 0.55, size * 0.26, size * 0.58, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  }
}
const trace = (g: CanvasRenderingContext2D, v: number[]) => { g.beginPath(); g.moveTo(v[0], v[1]); if (v.length === 4) g.lineTo(v[2], v[3]); else g.quadraticCurveTo(v[2], v[3], v[4], v[5]); g.stroke(); };
/** One whole leaf in tones (blue is how much ink, see ink.ts), on nothing. */
function leafTones(kind: string, variant: number): HTMLCanvasElement {
  const N = LEAF_PLATE_PX, c = document.createElement("canvas"), g = c.getContext("2d")!, rand = randOf(hash(kind) + variant * 977);
  c.width = c.height = N;
  /* No two are quite alike: each is a little turned, a little narrower or wider, a little bent. */
  g.translate(N / 2, N / 2); g.rotate((rand() - 0.5) * 0.2); g.scale(N * 0.86 * (0.9 + rand() * 0.16), N * 0.86); g.transform(1, 0, (rand() - 0.5) * 0.16, 1, 0, 0);
  const bl = blade(kind, rand);
  if (!bl) { sprig(g, kind, rand); return weather(c, rand, false); }
  g.lineCap = g.lineJoin = "round";
  if (bl.stalk) { g.strokeStyle = B(1); g.lineWidth = 0.026; trace(g, bl.stalk); }
  g.save(); g.clip(bl.body);
  /* Dense at the foot, lighter toward the edge. */
  const tone = g.createRadialGradient(bl.from[0], bl.from[1], 0.04, bl.from[0], bl.from[1] * 0.4, 0.95);
  tone.addColorStop(0, B(1)); tone.addColorStop(0.35, B(0.8)); tone.addColorStop(0.75, B(0.56)); tone.addColorStop(1, B(0.4));
  g.fillStyle = tone; g.fillRect(-1, -1, 2, 2);
  /* One side lies a little in shade, and the tone is uneven, as a real leaf's is. */
  const side = rand() < 0.5 ? -1 : 1, fold = g.createLinearGradient(-0.5 * side, 0, 0.5 * side, 0);
  fold.addColorStop(0, "rgba(0,0,255,.3)"); fold.addColorStop(0.5, "rgba(0,0,255,.08)"); fold.addColorStop(0.52, "rgba(0,0,40,.22)"); fold.addColorStop(1, "rgba(0,0,40,.06)");
  g.fillStyle = fold; g.fillRect(-1, -1, 2, 2);
  for (let i = 0; i < 26; i++) { const x = (rand() - 0.5) * 1.1, y = (rand() - 0.5) * 1.1, r = 0.04 + rand() * 0.12, soft = g.createRadialGradient(x, y, 0, x, y, r), ink = rand() < 0.5; soft.addColorStop(0, ink ? "rgba(0,0,255,.2)" : "rgba(0,0,30,.2)"); soft.addColorStop(1, ink ? "rgba(0,0,255,0)" : "rgba(0,0,30,0)"); g.fillStyle = soft; g.fillRect(x - r, y - r, r * 2, r * 2); }
  /* The veins are left open, the main one widest. */
  g.strokeStyle = B(0.06); bl.veins.forEach((v, i) => { g.lineWidth = i === 0 && bl.veins.length < 12 ? 0.02 : 0.011; trace(g, v); });
  if (bl.spots) for (const [x, y, r] of bl.spots) { g.fillStyle = B(0.05); g.beginPath(); g.arc(x, y, r * 1.7, 0, Math.PI * 2); g.fill(); g.fillStyle = B(1); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.restore();
  return weather(c, rand, true);
}
/** Smooth noise between 0 and 1, and a few layers of it. */
function noiseOf(seed: number) {
  const h = (x: number, y: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const one = (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  return { one, many: (x: number, y: number) => one(x, y) * 0.53 + one(x * 2.1 + 9, y * 2.1 + 4) * 0.27 + one(x * 4.3 + 31, y * 4.3 + 17) * 0.2 };
}
/** What weather and insects do to a leaf. Its outline wanders and curls to one side, its edge goes ragged, it takes the
    ink in patches, it is flecked, and here and there it is eaten through. A sprig is left whole apart from the wander. */
function weather(src: HTMLCanvasElement, rand: Rand, whole: boolean): HTMLCanvasElement {
  const N = src.width, from = src.getContext("2d")!.getImageData(0, 0, N, N).data, out = new ImageData(N, N), to = out.data, nz = noiseOf(Math.floor(rand() * 1e9));
  const wob = LEAF_WOBBLE * N, rough = LEAF_ROUGH * N, bend = (rand() - 0.5) * 2 * LEAF_BEND * N, ox = rand() * 50, oy = rand() * 50;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, t = v - 0.5;
    const sx = Math.round(x + (nz.one(u * 3.2 + ox, v * 3.2 + oy) - 0.5) * 2 * wob + (nz.one(u * 34 + ox, v * 34) - 0.5) * 2 * rough + bend * (t * t * 4 - 0.5));
    const sy = Math.round(y + (nz.one(u * 3.2 + 70, v * 3.2 + ox) - 0.5) * 2 * wob + (nz.one(u * 34, v * 34 + oy) - 0.5) * 2 * rough);
    if (sx < 0 || sy < 0 || sx >= N || sy >= N) continue;
    const i = (sy * N + sx) * 4, o = (y * N + x) * 4; let a = from[i + 3], b = from[i + 2];
    if (!a) continue;
    if (whole) {
      /* Patches of more and less ink, and a finer mottle over them. */
      b *= 1 + LEAF_BLOTCH * ((nz.many(u * 4.5 + oy, v * 4.5 + ox) - 0.5) * 1.5 + (nz.one(u * 22 + 5, v * 22 + 9) - 0.5) * 0.5);
      /* Eaten: where a slow noise runs high the leaf is gone. Near its own edge that takes little, so the edge is nibbled. */
      const eat = nz.many(u * 5.5 + ox * 2, v * 5.5 + oy * 2) + (nz.one(u * 26 + 3, v * 26) - 0.5) * 0.16 + (255 - a) / 255 * 0.3;
      a *= clamp((1 - LEAF_HOLES * 0.75 - eat) * 26 + 0.5, 0, 1);
    }
    to[o + 2] = clamp(b, 0, 255); to[o + 3] = a;
  }
  const c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d")!; g.putImageData(out, 0, 0);
  if (whole) {
    /* Flecks of ink and pinpricks of none, only where there is leaf. */
    g.globalCompositeOperation = "source-atop";
    for (let i = 0; i < LEAF_SPECKS; i++) { g.fillStyle = rand() < 0.55 ? B(1) : B(0.04); g.beginPath(); g.arc(rand() * N, rand() * N, (0.6 + rand() * rand() * 3.4) * (N / 280), 0, Math.PI * 2); g.fill(); }
  }
  return c;
}
/* A leaf's picture is printed once and kept. */
let leafInk: Ink | null = null;
const sprites = new Map<string, HTMLCanvasElement>(), tones = new Map<string, HTMLCanvasElement>();
function spriteOf(f: Fall, px: number): HTMLCanvasElement {
  const kind = PLANTS[plantNo(f.place.plant)], variant = hash(f.thing.id) % LEAF_KINDS_EACH, key = `${kind}|${variant}|${f.place.palette}|${Math.round(px)}`, had = sprites.get(key);
  if (had) return had;
  const tkey = kind + variant, piece = tones.get(tkey) ?? leafTones(kind, variant); tones.set(tkey, piece);
  const pad = 4, side = Math.ceil(px) + pad * 2, pal = f.pal;
  const make = () => { const c = document.createElement("canvas"); c.width = c.height = side; return c; };
  const plate = make(), pg = plate.getContext("2d")!, out = make(), og = out.getContext("2d", { willReadFrequently: true })!;
  pg.fillStyle = "#000"; pg.fillRect(0, 0, side, side); pg.globalCompositeOperation = "lighter"; pg.drawImage(piece, pad, pad, px, px);
  if (!leafInk?.alive) leafInk = new Ink(document.createElement("canvas"));
  leafInk.canvas.width = leafInk.canvas.height = side;
  leafInk.load(plate);
  leafInk.print({ ink: pal.print, leaf: Math.max(PRINT_LEAF * (px / LEAF_PLATE_PX) * 0.5, PRINT_LEAF_MIN_PX), wind: 0, ground: side, time: 0, seed: hash(key), dpr: 1 });
  /* A risograph: two flat inks. First the plant's sky, in the leaf's whole outline; then its ink over that, a little out
     of register, mixing with the first where they meet. Both are grainy and uneven, as a drum lays them down. */
  const nz = noiseOf(hash(key)), rnd = randOf(hash(key) + 3);
  const riso = (g: CanvasRenderingContext2D, off: number) => {
    const im = g.getImageData(0, 0, side, side), d = im.data;
    for (let y = 0, i = 3; y < side; y++) for (let x = 0; x < side; x++, i += 4) {
      if (!d[i]) continue;
      const lay = nz.many(x / side * 3 + off, y / side * 3 + off * 2);
      d[i] *= (rnd() < RISO_GRAIN * (0.5 + lay * 1.2) ? 0.22 : 1) * (1 - RISO_PATCHY * Math.max(0, lay - 0.4) * 1.6);
    }
    g.putImageData(im, 0, 0);
  };
  for (let i = 0; i < 4; i++) og.drawImage(piece, pad, pad, px, px);
  og.globalCompositeOperation = "source-in"; og.fillStyle = pal.sky[0]; og.fillRect(0, 0, side, side);
  riso(og, 0);
  const top = make(), tg = top.getContext("2d", { willReadFrequently: true })!; tg.drawImage(leafInk.canvas, 0, 0); riso(tg, 7);
  const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
  const turn = rnd() * Math.PI * 2, shift = RISO_SHIFT_PX * (px / 120);
  og.globalCompositeOperation = lum(pal.print) < lum(pal.sky[0]) ? "multiply" : "screen";   // a dark ink deepens what is under it; a pale one lightens it
  og.drawImage(top, Math.cos(turn) * shift, Math.sin(turn) * shift);
  sprites.set(key, out);
  return out;
}

function Leaves() {
  const s = usePlaces(); useFriends();
  const box = useRef<HTMLElement>(null);
  /* "New" is since the last time you were here. That time is moved on when you leave, so the leaves stay for the visit. */
  const [since] = useState(() => { try { return Number(localStorage.getItem(LEAVES_SEEN_STORE)) || 0; } catch { return 0; } });
  useEffect(() => {
    const mark = () => { try { localStorage.setItem(LEAVES_SEEN_STORE, String(Date.now())); } catch { /* not remembered */ } };
    addEventListener("pagehide", mark);
    return () => { removeEventListener("pagehide", mark); mark(); };
  }, []);
  useEffect(() => { iAmAt("leaves", 0, 0, true); }, []);
  /* The leaves fall through your own plant's sky. The bar along the top takes that plant's ink while you are here. */
  const sky = paletteOf(s.mine.palette), skyCss = `linear-gradient(${(sky.stops ?? ([[0, sky.sky[0]], [1, sky.sky[1]]] as [number, string][])).map(([at, c]) => `${c} ${at * 100}%`).join(", ")})`;
  useEffect(() => {
    const app = LEAVES_SKY ? box.current?.closest<HTMLElement>(".app") : null; if (!app) return;
    app.classList.add("on-sky"); app.style.setProperty("--ink", sky.print); app.style.setProperty("--paper", sky.sky[1]); app.style.color = sky.print;
    return () => { app.classList.remove("on-sky"); app.style.removeProperty("--ink"); app.style.removeProperty("--paper"); app.style.color = ""; };
  }, [sky]);

  const fresh = useMemo(() => allPlaces().filter(p => !isMine(p) && !p.sample)
    .flatMap(place => keptOf(place).filter(t => (t.at ?? 0) > since).map(thing => ({ thing, place })))
    .sort((a, b) => (b.thing.at ?? 0) - (a.thing.at ?? 0)).slice(0, LEAVES_MAX), [s.version, since]);   // eslint-disable-line react-hooks/exhaustive-deps
  /* With nothing new, a few passages from the sample plants fall instead, and the page says so. The samples have no
     dates, so they can never be new. The shared room is given a moment to answer first. */
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), LEAVES_WAIT_MS); return () => clearTimeout(t); }, []);
  const [standin, setStandin] = useState<Item[] | null>(null);
  useEffect(() => {
    if (!waited || fresh.length || standin) return;
    const pool = allPlaces().filter(p => p.sample).flatMap(place => keptOf(place).map(thing => ({ thing, place })));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    setStandin(pool.slice(0, LEAVES_STANDIN));
  }, [waited, fresh.length, standin]);
  const items = useMemo(() => [...fresh, ...(standin ?? [])], [fresh, standin]);

  /* The falling is worked out here, outside React: `falls` is every leaf let go so far, `els` the button over each. */
  const falls = useRef(new Map<string, Fall>()), els = useRef(new Map<string, HTMLButtonElement>());
  const sim = useRef({ w: 0, h: 0, next: 0, pile: [] as number[], held: "", dirty: true, still: false });
  const [open, setOpen] = useState<{ id: string; x: number; y: number; up: boolean } | null>(null);
  /* Leaves are let go once the page has a size to fall through. */
  const [ready, setReady] = useState(0);
  const held = useRef({ hover: "", open: "" });
  held.current.open = open?.id ?? "";

  useEffect(() => {
    const S = sim.current, now = performance.now();
    for (const it of items) {
      if (falls.current.has(it.thing.id) || !S.w) continue;
      const r = (n: number) => (hash(it.thing.id + n) % 1000) / 1000, size = between(LEAF_SIZE_PX, r(1));
      S.next = Math.max(S.next + LEAF_EVERY_MS, now);
      const f: Fall = {
        ...it, pal: paletteOf(it.place.palette), size,
        x0: 70 + r(2) * Math.max(1, S.w - 140), x: 0, y: -size, vy: between(LEAF_FALL_PX_S, r(3)), amp: between(LEAF_SWAY_PX, r(4)), hz: between(LEAF_SWAY_HZ, r(5)),
        ph: r(6) * 6.28, rot: 0, lie: (r(7) < 0.5 ? -1 : 1) * (0.5 + r(8) * 1.1), from: S.next, landed: false,
      };
      f.x = f.x0;
      if (S.still) land(f);
      falls.current.set(it.thing.id, f); S.dirty = true;
    }
  }, [items, ready]);   // eslint-disable-line react-hooks/exhaustive-deps

  /** Where the pile's top is under a leaf, and the leaf coming to rest on it. */
  const strip = (x: number) => clamp(Math.floor(x / LEAF_PILE_BIN_PX), 0, Math.max(0, sim.current.pile.length - 1));
  const restAt = (f: Fall) => sim.current.h - LEAF_FLOOR_PX - (sim.current.pile[strip(f.x)] ?? 0);
  function land(f: Fall) {
    const S = sim.current, i = strip(f.x);
    f.y = restAt(f); f.landed = true;
    S.pile[i] = (S.pile[i] ?? 0) + LEAF_PILE_RISE_PX;
    for (const j of [i - 1, i + 1]) if (j >= 0 && j < S.pile.length) S.pile[j] += LEAF_PILE_RISE_PX * 0.45;
    if (S.still) f.rot = f.lie;
  }

  useEffect(() => {
    const el = box.current!, cv = el.querySelector<HTMLCanvasElement>("canvas.fall")!, show = cv.getContext("2d")!;
    const S = sim.current; S.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = performance.now(), dpr = 1;
    const size = () => {
      const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      /* Leaves already lying keep their height above the bottom, and their place across. */
      for (const f of falls.current.values()) { if (S.w) { f.x0 *= w / S.w; f.x *= w / S.w; } if (f.landed) f.y += h - S.h; }
      const first = !S.w; S.w = w; S.h = h; S.dirty = true;
      if (S.pile.length !== Math.ceil(w / LEAF_PILE_BIN_PX)) {
        S.pile = new Array(Math.ceil(w / LEAF_PILE_BIN_PX)).fill(0);
        for (const f of falls.current.values()) if (f.landed) S.pile[strip(f.x)] += LEAF_PILE_RISE_PX;
      }
      if (first) setReady(n => n + 1);
    };
    const watch = new ResizeObserver(size); watch.observe(el); size();
    const frame = (at: number) => {
      raf = requestAnimationFrame(frame);
      const all = [...falls.current.values()], hold = held.current;
      /* Time is taken in small steps, so a slow frame doesn't throw a leaf through the pile. */
      let left = Math.min(0.6, (at - last) / 1000); last = at;
      while (left > 0) {
        const dt = Math.min(left, 1 / 30); left -= dt;
        for (const f of all) {
          const id = f.thing.id;
          if (f.landed) { if (Math.abs(f.lie - f.rot) > 0.004) { f.rot += (f.lie - f.rot) * Math.min(1, dt * 3.2); S.dirty = true; } continue; }
          if (at < f.from || id === hold.hover || id === hold.open) continue;
          f.ph += 6.283 * f.hz * dt; f.y += f.vy * dt * (0.8 + 0.2 * Math.abs(Math.cos(f.ph)));
          f.x = clamp(f.x0 + Math.sin(f.ph) * f.amp, 24, S.w - 24); f.rot = Math.cos(f.ph) * LEAF_TURN;
          S.dirty = true;
          if (f.y >= restAt(f)) land(f);
        }
      }
      if (S.held !== hold.hover + "|" + hold.open) { S.held = hold.hover + "|" + hold.open; S.dirty = true; }
      if (!S.dirty || !S.w) return;
      S.dirty = false;
      show.setTransform(1, 0, 0, 1, 0, 0); show.clearRect(0, 0, cv.width, cv.height);
      for (const f of all) {
        const pic = spriteOf(f, f.size * dpr);
        const k = f.thing.id === hold.hover || f.thing.id === hold.open ? 1.12 : 1;
        show.setTransform(k * Math.cos(f.rot), k * Math.sin(f.rot), -k * Math.sin(f.rot), k * Math.cos(f.rot), f.x * dpr, f.y * dpr);
        show.drawImage(pic, -pic.width / 2, -pic.height / 2);
      }
      for (const f of all) {
        const b = els.current.get(f.thing.id); if (!b) continue;
        b.style.transform = `translate(${f.x - f.size / 2}px, ${f.y - f.size / 2}px)`; b.style.width = b.style.height = f.size + "px";
        b.style.visibility = f.y > -f.size * 0.4 ? "visible" : "hidden";
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); }; addEventListener("keydown", esc); return () => removeEventListener("keydown", esc); }, []);
  const read = (id: string) => {
    const f = falls.current.get(id); if (!f) return;
    if (open?.id === id) { setOpen(null); return; }
    const up = f.y > sim.current.h * 0.5;
    setOpen({ id, x: clamp(f.x - 165, 14, Math.max(14, sim.current.w - 344)), y: up ? f.y - f.size * 0.62 : f.y + f.size * 0.62, up });
  };
  const it = open ? items.find(i => i.thing.id === open.id) : null;
  const inks = (pl: Place) => { const pal = paletteOf(pl.palette); return { "--ink": pal.print, "--paper": pal.sky[1] } as CSSProperties; };
  return (
    <main className={"leaves" + (open ? " reading" : "")} ref={box} style={LEAVES_SKY ? { background: skyCss } : undefined} onPointerDown={e => { if (!(e.target as Element).closest(".leaf, .leaf-slip")) setOpen(null); }}>
      <p className="lede">{fresh.length ? "what people have kept since you last looked. catch a leaf to read it." : standin ? "nothing new since you last looked. these fell from the sample plants." : ""}</p>
      <canvas className="fall" aria-hidden="true" />
      {items.map(({ thing, place }) => (
        <button key={thing.id} type="button" className="leaf" style={inks(place)} ref={b => { if (b) els.current.set(thing.id, b); else els.current.delete(thing.id); }}
          onPointerEnter={e => { if (e.pointerType === "mouse") held.current.hover = thing.id; }} onPointerLeave={() => { if (held.current.hover === thing.id) held.current.hover = ""; }}
          onFocus={() => { held.current.hover = thing.id; }} onBlur={() => { if (held.current.hover === thing.id) held.current.hover = ""; }}
          onClick={() => read(thing.id)} aria-label={`${firstWords(thing.text ?? "", LEAF_TAG_WORDS)}, from ${nameOf(place)}`}>
          <span className="leaf-tag">{firstWords(thing.text ?? "", LEAF_TAG_WORDS)}</span>
        </button>
      ))}
      {it && open && (
        <aside className={"leaf-slip" + (open.up ? " up" : "")} style={{ left: open.x, top: open.y, ...inks(it.place) }}
          data-keep-title={it.thing.title ?? ""} data-keep-url={it.thing.url ?? ""} data-keep-site={it.thing.site ?? ""} data-keep-from={nameOf(it.place)}>
          <blockquote data-keepable>{it.thing.text}</blockquote>
          <p className="why">
            {it.place.sample ? "from a sample plant, " : it.thing.at ? `kept ${ago(it.thing.at)} on ` : "from "}
            <button type="button" className="whose" onClick={() => openPlant(it.place.id)}>{nameOf(it.place)}</button>
            {it.thing.site ? ` · ${it.thing.site}` : ""}
          </p>
          <div className="row">
            {it.thing.url && <a href={it.thing.url} target="_blank" rel="noopener noreferrer">open the page ↗</a>}
            <button type="button" onClick={() => keep({ text: it.thing.text ?? "", title: it.thing.title, url: it.thing.url, site: it.thing.site, from: nameOf(it.place) })}>keep it</button>
            <WallButton place={it.place} />
          </div>
        </aside>
      )}
    </main>
  );
}

/* ---------- The map ---------- */
const ground = createNoise2D(seeded("garden-map"));
type Spot = { place: Place; x: number; y: number };
/** Where every plant stands. Each has a place of its own (store.ts); two that would stand on one another are moved apart,
    always the same way, so the map is the same each time. */
function layOut(places: Place[]): Spot[] {
  const out: Spot[] = [], order = [...places.filter(p => p.sample), ...places.filter(isMine), ...places.filter(p => !p.sample && !isMine(p)).sort((a, b) => (a.id < b.id ? -1 : 1))];
  for (const place of order) {
    let x = place.mx, y = place.my, n = 0;
    const turn = (hash(place.id) % 628) / 100;
    while (n < 40 && out.some(o => Math.hypot(o.x - x, (o.y - y) * 1.5) < MAP_SLOT * 0.62)) { n++; x = place.mx + Math.cos(turn + n * 2.4) * MAP_SLOT * 0.34 * n; y = place.my + Math.sin(turn + n * 2.4) * MAP_SLOT * 0.24 * n; }
    out.push({ place, x, y });
  }
  return out;
}
/** The topography lines: made-up ground with a hill under every plant, one line at each whole step of height. */
function drawLines(g: CanvasRenderingContext2D, W: number, H: number, cam: { x: number; y: number; z: number }, spots: Spot[], dpr: number) {
  /* This is the plate for the print (ink.ts): the lines are solid things, in the red channel. */
  const s = MAP_CONTOUR_CELL_PX, cols = Math.ceil(W / s) + 2, rows = Math.ceil(H / s) + 2, field = new Float32Array(cols * rows);
  const T = MAP_TERRAIN_SCALE, k = 1 / (2 * MAP_HILL_SPREAD * MAP_HILL_SPREAD), reach = MAP_HILL_SPREAD * 3.2;
  const near = spots.filter(o => Math.abs(o.x - cam.x) < W / cam.z / 2 + reach && Math.abs(o.y - cam.y) < H / cam.z / 2 + reach);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = cam.x + (i * s - W / 2) / cam.z, y = cam.y + (j * s - H / 2) / cam.z;
    let h = ground(x / T, y / T) * 0.5 + ground(x / T * 2.3 + 40, y / T * 2.3) * 0.18;
    for (const o of near) { const dx = x - o.x, dy = y - o.y; h += MAP_HILL_HEIGHT * Math.exp(-(dx * dx + dy * dy * 1.6) * k); }
    field[j * cols + i] = h / MAP_CONTOUR_INTERVAL;
  }
  const path = new Path2D();
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = field[j * cols + i], b = field[j * cols + i + 1], c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
    const lo = Math.ceil(Math.min(a, b, c, d)), hi = Math.floor(Math.max(a, b, c, d));
    for (let L = lo; L <= hi; L++) {
      const pts: number[] = [];
      if ((a < L) !== (b < L)) pts.push((i + (L - a) / (b - a)) * s, j * s);
      if ((b < L) !== (c < L)) pts.push((i + 1) * s, (j + (L - b) / (c - b)) * s);
      if ((d < L) !== (c < L)) pts.push((i + (L - d) / (c - d)) * s, (j + 1) * s);
      if ((a < L) !== (d < L)) pts.push(i * s, (j + (L - a) / (d - a)) * s);
      for (let q = 0; q + 3 < pts.length; q += 4) { path.moveTo(pts[q], pts[q + 1]); path.lineTo(pts[q + 2], pts[q + 3]); }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, W * dpr, H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineWidth = MAP_CONTOUR_WIDTH_PX; g.lineJoin = g.lineCap = "round"; g.strokeStyle = "#f00"; g.stroke(path);
}

/** A plant on the map is its window, exactly as it hangs on the wall. */
function MapPlant({ spot }: { spot: Spot }) {
  return <div className="map-plant" style={{ left: spot.x, top: spot.y, width: MAP_PLANT_PX }}><WindowOn place={spot.place} /></div>;
}

function PlantMap() {
  const s = usePlaces(); useFriends();
  const box = useRef<HTMLElement>(null), world = useRef<HTMLDivElement>(null);
  const spots = useMemo(() => layOut(allPlaces()), [s.version]);   // eslint-disable-line react-hooks/exhaustive-deps
  const live = useRef(spots); live.current = spots;
  const cam = useRef<{ x: number; y: number; z: number } | null>(null);
  if (!cam.current) { const me = spots.find(o => isMine(o.place)); cam.current = { x: me?.x ?? 0, y: (me?.y ?? 0) + 20, z: MAP_ZOOM_START }; }
  const draw = useRef(() => {});
  /* Ages are read off the clock, so the map is looked at again every minute. */
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 60000); return () => clearInterval(t); }, []);

  useEffect(() => {
    /* The print's canvas is made here and thrown away on leaving: one that has been handed back can't be printed on again. */
    const el = box.current!, cv = document.createElement("canvas"), c = cam.current!, plate = document.createElement("canvas"), g = plate.getContext("2d")!;
    cv.className = "lines"; cv.style.opacity = String(MAP_CONTOUR_OPACITY); cv.setAttribute("aria-hidden", "true"); el.prepend(cv);
    const ink = new Ink(cv);
    let raf = 0, moved = 0;
    const paint = () => {
      raf = 0;
      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = plate.width = Math.round(w * dpr); cv.height = plate.height = Math.round(h * dpr); }
      world.current!.style.transform = `translate(${w / 2 - c.x * c.z}px, ${h / 2 - c.y * c.z}px) scale(${c.z})`;
      drawLines(g, w, h, c, live.current, dpr);
      /* The lines are printed like the plants: bitten at the edge, grainy, with dust on the paper. */
      ink.load(plate); ink.print({ ink: MAP_INK, leaf: 8 * dpr, wind: 0, ground: plate.height, time: 0, seed: 11, dpr });
    };
    draw.current = () => { raf ||= requestAnimationFrame(paint); };
    const watch = new ResizeObserver(draw.current); watch.observe(el); paint();
    const at = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return { x: c.x + (e.clientX - r.left - r.width / 2) / c.z, y: c.y + (e.clientY - r.top - r.height / 2) / c.z }; };

    /* Drag to wander. A press that hardly moves is still a click on whatever is under it. */
    let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { if (e.button === 0) { from = { x: e.clientX, y: e.clientY }; moved = 0; } };
    const move = (e: PointerEvent) => {
      const here = at(e); iAmAt("map", here.x / MAP_SLOT, here.y / MAP_SLOT);
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y; moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 5) return;
      el.classList.add("dragging"); c.x -= dx / c.z; c.y -= dy / c.z; from = { x: e.clientX, y: e.clientY }; draw.current();
    };
    const up = () => { from = null; el.classList.remove("dragging"); };
    const click = (e: MouseEvent) => { if (moved >= 5) { e.preventDefault(); e.stopPropagation(); moved = 0; } };
    /* Two fingers wander too; a pinch (or the wheel with ctrl) comes closer or steps back, about the pointer. */
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const p = at(e), z = clamp(c.z * Math.exp(-e.deltaY * 0.01), MAP_ZOOM_MIN, MAP_ZOOM_MAX);
        c.x = p.x - (p.x - c.x) * (c.z / z); c.y = p.y - (p.y - c.y) * (c.z / z); c.z = z;
      } else { c.x += e.deltaX / c.z; c.y += e.deltaY / c.z; }
      draw.current();
    };
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.("input, textarea")) return;
      const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]; if (!d) return;
      e.preventDefault(); c.x += d[0] * MAP_KEY_STEP_PX / c.z; c.y += d[1] * MAP_KEY_STEP_PX / c.z; draw.current();
    };
    el.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    el.addEventListener("click", click, true); el.addEventListener("wheel", wheel, { passive: false }); addEventListener("keydown", key);
    iAmAt("map", c.x / MAP_SLOT, c.y / MAP_SLOT, true);
    return () => {
      cancelAnimationFrame(raf); watch.disconnect(); ink.end(); cv.remove();
      el.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true); el.removeEventListener("wheel", wheel); removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => { draw.current(); }, [spots]);
  const home = () => { const me = live.current.find(o => isMine(o.place)), c = cam.current!; if (me) { c.x = me.x; c.y = me.y + 20; draw.current(); } };
  return (
    <main className="plant-map" ref={box}>
      <div className="world" ref={world}>
        {spots.map(o => <MapPlant key={o.place.id} spot={o} />)}
        {peopleIn("map").map(who => <svg key={who.pid} className="map-who" style={{ left: who.x * MAP_SLOT, top: who.y * MAP_SLOT }} width={1} height={1} aria-hidden="true"><g className="who"><Blob i={who.p} /></g></svg>)}
      </div>
      <p className="lede">everyone's plants, yours among them. drag to wander.</p>
      <button type="button" className="to-mine" onClick={home}>back to mine</button>
    </main>
  );
}
