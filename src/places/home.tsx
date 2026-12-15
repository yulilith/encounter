/* The home screen's three views, and the switch between them (asked for on 11 December 2026):
     windows  your wall: your own plant and the ones you have added (the wall itself is Garden, in App.tsx)
     leaves   what other people have kept since you last looked, friends and strangers alike. One leaf is one passage,
              and it is a whole leaf or petal of that person's kind of plant (an orchid's petal, a maple leaf, a sprig
              of pine), made here and printed in the plant's ink on its own sky. They fall, and come to rest in a pile along the bottom. Point at one for its first words; click
              to read it.
     map      one garden: everyone's plants, friends and strangers, standing straight on the ground with no windows
              round them, close enough to overlap, printed in two inks like the leaves, on topography lines. It has no
              edge: drag to wander. Point at a plant to see whose it is.
   Nothing here is ordered or sized by how much it is looked at. Leaves fall newest first; the map's places are fixed. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createNoise2D } from "simplex-noise";
import {
  HOME_VIEW_STORE, LEAF_EVERY_MS, LEAF_FALL_PX_S, LEAF_FLOOR_PX, LEAF_PILE_BIN_PX, LEAF_PILE_RISE_PX, LEAF_SIZE_PX, LEAF_SWAY_HZ, LEAF_SWAY_PX, LEAF_TAG_WORDS,
  LEAF_BEND, LEAF_BLOTCH, LEAF_HOLES, LEAF_KINDS_EACH, LEAF_LEAN, LEAF_PLATE_PX, LEAF_ROUGH, LEAF_SPECKS, LEAF_TURN, LEAF_WOBBLE, LEAVES_MAX, LEAVES_SKY, LEAVES_SEEN_STORE, LEAVES_STANDIN, LEAVES_WAIT_MS, MAP_CONTOUR_CELL_PX, MAP_CONTOUR_INTERVAL, MAP_CONTOUR_OPACITY, MAP_BENCH_INK, MAP_BENCH_SPACE, MAP_BENCH_PX, MAP_DRIFT_FROM, MAP_CLEARING, MAP_DRIFT_PATCH, MAP_GARDEN_ZOOM_MIN, MAP_MOSS_COVER, MAP_MOSS_REACH, MAP_MOUND_RISE, MAP_MOUND_SHADE, MAP_STRAY_FLOWERS, MAP_DRIFT_SCALE, MAP_FLOWER_GAPS, MAP_FLOWERS, MAP_FOLIAGE, MAP_GARDEN_EDGE, MAP_GARDEN_FROM, MAP_GROUND_CELL, MAP_GROUND_TILE, MAP_CONTOUR_WIDTH_PX, MAP_HILL_HEIGHT, MAP_INK, MAP_PAPER_SPREAD, MAP_PIECE_PX, MAP_PIECES_MAX, MAP_SCATTER, MAP_SIT_REACH, MAP_BED_APART, MAP_BED_RING, MAP_BED_SIZE, MAP_CLEARING_R, MAP_PATH_COVER, MAP_PATH_WIDTH, MAP_POND, MAP_SAND, MAP_STEP_PX, MAP_TRAIL_MAX, MAP_TRAIL_STORE, MAP_WATER, MAP_PLANT_FILL, MAP_PLANT_INK, MAP_PLANT_LIGHT, MAP_PLANT_SOFT, MAP_PRINT_PX, MAP_HILL_SPREAD, MAP_KEY_STEP_PX, MAP_PLANT_PX, MAP_SLOT, MAP_TERRAIN_SCALE, MAP_ZOOM_MAX, MAP_ZOOM_MIN, MAP_ZOOM_START, PRINT_LEAF, PRINT_LEAF_MIN_PX, RISO_GRAIN, RISO_PATCHY, RISO_SHIFT_PX, WINDOW_ADDED_WORDS,
} from "../config";
import { seeded } from "../world/random";
import { isFriend, setFriend, useFriends } from "./friends";
import { Ink } from "./ink";
import { grow, paint, photosReady, PLANTS, plantNo, span, whenPhoto } from "./plant";
import { Blob, PALETTES, paletteOf, type Palette } from "./kit";
import { ago, allPlaces, alsoKept, hash, iAmAt, isMine, keep, myLight, keptOf, nameOf, pageOf, peopleIn, sharePage, usePlaces, type Place, type Thing } from "./store";
import { MAP_APART_ROUNDS, MAP_PIECE_APART, MAP_SHARED_NAMES, MAP_SHARED_OFF, MAP_SHARED_RING } from "../config";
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
  return last?.text ? `“${firstWords(last.text, WINDOW_ADDED_WORDS)}”` : last?.title ? firstWords(last.title, WINDOW_ADDED_WORDS) : "";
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
/** A risograph: two flat inks. `g` already holds the outline the first ink fills, the plant's sky. The second, its ink,
    goes over that a little out of register and mixes with it where they meet. Both are grainy and uneven, as a drum
    lays them down. */
function twoInks(g: CanvasRenderingContext2D, side: number, printed: HTMLCanvasElement, pal: Palette, seed: number, shift: number) {
  const nz = noiseOf(seed), rnd = randOf(seed + 3);
  const riso = (c: CanvasRenderingContext2D, off: number) => {
    const im = c.getImageData(0, 0, side, side), d = im.data;
    for (let y = 0, i = 3; y < side; y++) for (let x = 0; x < side; x++, i += 4) {
      if (!d[i]) continue;
      const lay = nz.many(x / side * 3 + off, y / side * 3 + off * 2);
      d[i] *= (rnd() < RISO_GRAIN * (0.5 + lay * 1.2) ? 0.22 : 1) * (1 - RISO_PATCHY * Math.max(0, lay - 0.4) * 1.6);
    }
    c.putImageData(im, 0, 0);
  };
  g.globalCompositeOperation = "source-in"; g.fillStyle = pal.sky[0]; g.fillRect(0, 0, side, side);
  riso(g, 0);
  const top = document.createElement("canvas"); top.width = top.height = side;
  const tg = top.getContext("2d", { willReadFrequently: true })!; tg.drawImage(printed, 0, 0); riso(tg, 7);
  const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
  const turn = rnd() * Math.PI * 2;
  g.globalCompositeOperation = lum(pal.print) < lum(pal.sky[0]) ? "multiply" : "screen";   // a dark ink deepens what is under it; a pale one lightens it
  g.drawImage(top, Math.cos(turn) * shift, Math.sin(turn) * shift);
  g.globalCompositeOperation = "source-over";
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
  for (let i = 0; i < 4; i++) og.drawImage(piece, pad, pad, px, px);
  twoInks(og, side, leafInk.canvas, pal, hash(key), RISO_SHIFT_PX * (px / 120));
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
  /* The leaves fall through a sky: the one the config names, or your own plant's. The bar along the top takes that sky's ink while you are here. */
  const sky = PALETTES.find(p => p.name === LEAVES_SKY) ?? paletteOf(s.mine.palette), skyCss = `linear-gradient(${(sky.stops ?? ([[0, sky.sky[0]], [1, sky.sky[1]]] as [number, string][])).map(([at, c]) => `${c} ${at * 100}%`).join(", ")})`;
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
          f.x = clamp(f.x0 + Math.sin(f.ph) * f.amp, 24, S.w - 24); f.rot = f.lie * LEAF_LEAN + Math.cos(f.ph) * LEAF_TURN;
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
      <p className="lede">{fresh.length ? "what people have kept since you last looked. catch a leaf to read it." : ""}</p>
      <canvas className="fall" aria-hidden="true" />
      {items.map(({ thing, place }) => (
        <button key={thing.id} type="button" className="leaf" style={inks(place)} ref={b => { if (b) els.current.set(thing.id, b); else els.current.delete(thing.id); }}
          onPointerEnter={e => { if (e.pointerType === "mouse") held.current.hover = thing.id; }} onPointerLeave={() => { if (held.current.hover === thing.id) held.current.hover = ""; }}
          onFocus={() => { held.current.hover = thing.id; }} onBlur={() => { if (held.current.hover === thing.id) held.current.hover = ""; }}
          onClick={() => read(thing.id)} aria-label={`${firstWords(thing.text || thing.title || thing.site || "", LEAF_TAG_WORDS)}, from ${nameOf(place)}`}>
          <span className="leaf-tag">{firstWords(thing.text || thing.title || thing.site || "", LEAF_TAG_WORDS)}</span>
        </button>
      ))}
      {it && open && (
        <aside className={"leaf-slip" + (open.up ? " up" : "")} style={{ left: open.x, top: open.y, ...inks(it.place) }}
          data-keep-title={it.thing.title ?? ""} data-keep-url={it.thing.url ?? ""} data-keep-site={it.thing.site ?? ""} data-keep-from={nameOf(it.place)}>
          {it.thing.text
            ? <blockquote><span className="bar" data-keepable>{it.thing.text}</span></blockquote>
            : <blockquote className="named"><span className="bar">{it.thing.title || it.thing.site || it.thing.url}</span></blockquote>}
          <p className="why">
            {it.place.sample ? "from a sample plant, " : it.thing.at ? `kept ${ago(it.thing.at)} on ` : "from "}
            <button type="button" className="whose" onClick={() => openPlant(it.place.id)}>{nameOf(it.place)}</button>
            {it.thing.site ? ` · ${it.thing.site}` : ""}
          </p>
          <div className="row">
            {it.thing.url && <a href={it.thing.url} target="_blank" rel="noopener noreferrer">open the page ↗</a>}
            <button type="button" onClick={() => keep({ kind: it.thing.text ? undefined : "link", text: it.thing.text ?? "", title: it.thing.title, url: it.thing.url, site: it.thing.site, from: nameOf(it.place) })}>keep it</button>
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
/* The map has a shape you can learn (11 December 2026). In the middle is a clearing with nothing planted in it. Round
   it, further and further out, are beds: a few people's plants grown together in each, with open ground between one bed
   and the next. Sand paths run from the clearing to the beds and on from bed to bed. There is one pond. A bench stands
   in the middle of each bed and two in the clearing. */
const bedAt = (k: number) => { const r = MAP_BED_APART * Math.sqrt(k + 1), a = k * 2.4 + 0.6; return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8 }; };
/** Where every person's plants are centred: yours in the first bed, then the samples, then everyone else, the same each time. */
function layOut(places: Place[]): Spot[] {
  const left = [...places.filter(isMine), ...places.filter(p => p.sample && !isMine(p)), ...places.filter(p => !p.sample && !isMine(p)).sort((a, b) => (a.id < b.id ? -1 : 1))];
  /* Who shares a bed is decided by what they read: a bed that has room takes next whoever has kept from a page someone
     in it kept from. Only when nobody has does the next person in line come in. */
  const order: Place[] = [];
  while (left.length) {
    const bed = order.slice(order.length - (order.length % MAP_BED_SIZE)), i = bed.length ? left.findIndex(p => bed.some(b => sharePage(b, p))) : -1;
    order.push(...left.splice(Math.max(0, i), 1));
  }
  return order.map((place, i) => {
    const k = Math.floor(i / MAP_BED_SIZE), j = i % MAP_BED_SIZE, n = Math.min(MAP_BED_SIZE, order.length - k * MAP_BED_SIZE), c = bedAt(k), a = (j / n) * Math.PI * 2 + k;
    return { place, x: c.x + Math.cos(a) * MAP_BED_RING, y: c.y + Math.sin(a) * MAP_BED_RING * 0.75 };
  });
}
const bedsFor = (spots: Spot[]) => Array.from({ length: Math.ceil(spots.length / MAP_BED_SIZE) }, (_, k) => bedAt(k));
/** The paths, as points along them: each bed is joined to whichever is nearer, the clearing or a bed laid out before it. */
function pathsFor(beds: { x: number; y: number }[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  beds.forEach((b, k) => {
    let to = { x: 0, y: 0 }; for (const o of beds.slice(0, k)) if (Math.hypot(o.x - b.x, o.y - b.y) < Math.hypot(to.x - b.x, to.y - b.y)) to = o;
    const len = Math.hypot(to.x - b.x, to.y - b.y), nx = -(to.y - b.y) / len, ny = (to.x - b.x) / len, bow = (k % 2 ? 1 : -1) * len * 0.09;
    for (let t = 0; t <= 1; t += 14 / len) { const w = Math.sin(t * Math.PI) * bow + ground(b.x / 400 + t * 2.2, b.y / 400) * 34 * Math.sin(t * Math.PI); out.push({ x: b.x + (to.x - b.x) * t + nx * w, y: b.y + (to.y - b.y) * t + ny * w }); }
  });
  return out;
}
/** How high the made-up ground is at a spot: rolling land, with a hill under every plant. */
function heightAt(x: number, y: number, near: Spot[]) {
  const T = MAP_TERRAIN_SCALE, k = 1 / (2 * MAP_HILL_SPREAD * MAP_HILL_SPREAD);
  let h = ground(x / T, y / T) * 0.5 + ground(x / T * 2.3 + 40, y / T * 2.3) * 0.18;
  for (const o of near) { const dx = x - o.x, dy = y - o.y; h += MAP_HILL_HEIGHT * Math.exp(-(dx * dx + dy * dy * 1.6) * k); }
  return h;
}
const rgbOf = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const grain = (ix: number, iy: number, k: number) => { let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(k, 2246822519)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** One square of the garden's ground, a grain to a pixel: drifts of flowers and dark foliage where the land is high
    enough, nothing where it is low. Near a plant the flowers are in that plant's colour, so the garden says whose it is. */
function groundTile(tx: number, ty: number, spots: Spot[], stands: { x: number; y: number }[], walk: { x: number; y: number }[]): HTMLCanvasElement {
  const C = MAP_GROUND_CELL, N = Math.round(MAP_GROUND_TILE / C), cv = document.createElement("canvas"); cv.width = cv.height = N;
  const g = cv.getContext("2d")!, im = g.createImageData(N, N), d = im.data, reach = MAP_HILL_SPREAD * 3.2 + MAP_GROUND_TILE;
  const mx = (tx + 0.5) * MAP_GROUND_TILE, my = (ty + 0.5) * MAP_GROUND_TILE;
  const near = spots.filter(o => Math.abs(o.x - mx) < reach && Math.abs(o.y - my) < reach).map(o => ({ ...o, rgb: rgbOf(paletteOf(o.place.palette).sky[0]) }));
  const flowers = MAP_FLOWERS.map(rgbOf), greens = MAP_FOLIAGE.map(rgbOf), by = MAP_GROUND_TILE / 2 + MAP_MOSS_REACH;
  const close = stands.filter(o => Math.abs(o.x - mx) < by && Math.abs(o.y - my) < by);
  /* How far the nearest plant is, worked out once for every four grains each way: it changes slowly. */
  const NB = Math.ceil(N / 4), nearBy = new Float32Array(NB * NB);
  for (let b = 0; b < NB; b++) for (let a = 0; a < NB; a++) {
    const x = (tx * N + a * 4 + 2) * C, y = (ty * N + b * 4 + 2) * C; let least = 1e9;
    for (const o of close) { const far = Math.hypot(x - o.x, (y - o.y + MAP_PIECE_PX * 0.3) * 0.8); if (far < least) least = far; }
    nearBy[b * NB + a] = least;
  }
  /* How far the nearest path is, worked out the same way. */
  const wr = MAP_GROUND_TILE / 2 + MAP_PATH_WIDTH * 2, steps = walk.filter(o => Math.abs(o.x - mx) < wr && Math.abs(o.y - my) < wr), pathBy = new Float32Array(NB * NB).fill(1e9);
  if (steps.length) for (let b = 0; b < NB; b++) for (let a = 0; a < NB; a++) {
    const x = (tx * N + a * 4 + 2) * C, y = (ty * N + b * 4 + 2) * C; let least = 1e9;
    for (const o of steps) { const far = Math.hypot(x - o.x, y - o.y); if (far < least) least = far; }
    pathBy[b * NB + a] = least;
  }
  const sand = MAP_SAND.map(rgbOf), water = MAP_WATER.map(rgbOf);
  /* The slow things (the lie of the land, where the drifts are) are worked out every fourth grain and read between. */
  const Q = 4, NQ = Math.ceil(N / Q) + 2;
  const lay = (fn: (x: number, y: number) => number) => { const a = new Float32Array(NQ * NQ); for (let b = 0; b < NQ; b++) for (let e = 0; e < NQ; e++) a[b * NQ + e] = fn((tx * N + e * Q + 0.5) * C, (ty * N + b * Q + 0.5) * C); return a; };
  const at = (a: Float32Array, i: number, j: number) => { const u = i / Q, v = j / Q, e = u | 0, b = v | 0, fu = u - e, fv = v - b, k = b * NQ + e; return (a[k] * (1 - fu) + a[k + 1] * fu) * (1 - fv) + (a[k + NQ] * (1 - fu) + a[k + NQ + 1] * fu) * fv; };
  const D = MAP_DRIFT_SCALE;
  const fH = lay((x, y) => heightAt(x, y, near)), fFine = lay((x, y) => ground(x / 36, y / 36)), fWarp = lay((x, y) => ground(x / 36 + 50, y / 36));
  const fMound = lay((x, y) => ground(x / D + 9, y / D - 4)), fAbove = lay((x, y) => ground(x / D + 9, (y - MAP_MOUND_SHADE) / D - 4));
  const fLeafy = lay((x, y) => ground(x / 130 - 7, y / 130 + 2)), fStray = lay((x, y) => ground(x / 90 + 20, y / 90));
  for (let j = 0, i4 = 0; j < N; j++) for (let i = 0; i < N; i++, i4 += 4) {
    const ix = tx * N + i, iy = ty * N + j, x = (ix + 0.5) * C, y = (iy + 0.5) * C;
    /* The clearing and the paths are pale sand, thinning at their edges; the pond is water. Nothing else is laid there. */
    {
      const f0 = at(fFine, i, j), g0 = grain(ix, iy, 21), g1 = grain(ix, iy, 22);
      const px = (x - MAP_POND.x) / MAP_POND.rx, py = (y - MAP_POND.y) / MAP_POND.ry, pond = px * px + py * py + f0 * 0.16;
      const way = Math.max(1 - (pathBy[(j >> 2) * NB + (i >> 2)] + f0 * 7) / (MAP_PATH_WIDTH / 2), 1 - (Math.hypot(x, y * 1.25) + f0 * 22) / MAP_CLEARING_R);
      let c: number[] | null = null;
      if (pond < 1) { if (g0 < 0.93) c = g1 < 0.06 ? water[3] : water[Math.floor(clamp(0.45 + f0 * 0.9 + (g1 - 0.5) * 0.5 - (1 - pond) * 0.25, 0, 0.999) * 3)]; }
      else if (way > 0 && g0 < Math.min(1, way * 3) * MAP_PATH_COVER) c = sand[Math.floor(g1 * sand.length)];
      if (c) { const lit = 0.88 + 0.2 * grain(ix, iy, 3); d[i4] = Math.min(255, c[0] * lit); d[i4 + 1] = Math.min(255, c[1] * lit); d[i4 + 2] = Math.min(255, c[2] * lit); d[i4 + 3] = 255; continue; }
      if (pond < 1 || way > 0.45) continue;
    }
    /* The green is not a floor. It gathers under and round the plants as loose grains and thins away to nothing,
       so most of the map stays open and dark, with the topography lines on it. */
    const closest = nearBy[(j >> 2) * NB + (i >> 2)], moss = clamp(1 - closest / MAP_MOSS_REACH, 0, 1);
    const edge = (at(fH, i, j) - MAP_GARDEN_FROM) / MAP_GARDEN_EDGE;
    if (edge < 0.05 || grain(ix, iy, 1) > Math.pow(moss, 1.3) * MAP_MOSS_COVER * (0.55 + 0.9 * (at(fLeafy, i, j) * 0.5 + 0.5))) continue;
    const fine = at(fFine, i, j), r = grain(ix, iy, 2), r3 = grain(ix, iy, 3);
    /* A drift of flowers is a low mound, lit from above: thick with flowers at its middle and thinning into the green
       at its rim, paler on its upper side, dimmer on its lower, with a shadow on the ground below it. */
    /* Round each plant the ground is a clearing of dark green with no flowers, so the plant is what you see there. */
    const clear = clamp(1 - closest / MAP_CLEARING, 0, 1);
    const mound = at(fMound, i, j) + fine * 0.16 - MAP_DRIFT_FROM - clear * 1.2;
    const above = at(fAbove, i, j) + fine * 0.16 - MAP_DRIFT_FROM;
    const leafy = at(fLeafy, i, j) * 0.5 + fine * 0.3 + (r - 0.5) * 0.5 + 0.42 - clear * 0.3;
    let c = greens[Math.floor(clamp(leafy - (mound <= 0 && above > 0 ? 0.3 + above * 2 : 0), 0, 0.999) * greens.length)], lit = 0.84 + 0.3 * r3;
    if (mound > 0 && r < Math.pow(clamp(mound / MAP_MOUND_RISE, 0, 1), 0.75) * (1 - MAP_FLOWER_GAPS)) {
      let base: number[] | null = null;
      if (!base) {
        /* One colour to a patch: the colour of whichever of the scattered patch middles is nearest. */
        const P = MAP_DRIFT_PATCH, wx = x + fine * 40, wy = y + at(fWarp, i, j) * 40, px = Math.floor(wx / P), py = Math.floor(wy / P);
        let pick = 0, least = Infinity;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          const far = Math.hypot((px + a + grain(px + a, py + b, 4)) * P - wx, (py + b + grain(px + a, py + b, 5)) * P - wy);
          if (far < least) { least = far; pick = Math.floor(grain(px + a, py + b, 6) * flowers.length); }
        }
        base = flowers[pick];
      }
      const sun = clamp(0.5 + (mound - above) * 5 + (r3 - 0.5) * 0.7, 0, 1);      // 1 on the lit side, 0 on the far side
      c = sun > 0.5 ? base.map(v => v + (255 - v) * (sun - 0.5) * 0.9) : base.map((v, n) => v + (greens[1][n] - v) * (0.5 - sun) * 1.1);
      lit = 0.92 + 0.14 * r3;
    } else if (grain(ix, iy, 11) < MAP_STRAY_FLOWERS * clamp(at(fStray, i, j) + 0.35, 0, 1)) {
      c = flowers[Math.floor(grain(ix, iy, 12) * flowers.length)];                 // and a few flowers stray into the green
    }
    d[i4] = Math.min(255, c[0] * lit); d[i4 + 1] = Math.min(255, c[1] * lit); d[i4 + 2] = Math.min(255, c[2] * lit); d[i4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return cv;
}
/** Where the benches stand: two in the clearing and one in the middle of every bed. */
function benchesIn(spots: Spot[]): { x: number; y: number; flip: boolean; n: number }[] {
  return [{ x: -95, y: 20, flip: false, n: 0 }, { x: 100, y: 45, flip: true, n: 1 }, ...bedsFor(spots).map((b, k) => ({ x: b.x, y: b.y + 30, flip: k % 2 > 0, n: (k + 2) & 3 }))];
}
/* A bench is drawn once (a few times over, so they are not all the same print) in one pale ink, grainy like the rest. */
const benchPics = new Map<number, string>();
function benchPicture(n: number): string {
  const had = benchPics.get(n); if (had) return had;
  const S = 240, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const g = cv.getContext("2d", { willReadFrequently: true })!, rand = randOf(900 + n), w = () => (rand() - 0.5) * 3;
  g.strokeStyle = g.fillStyle = MAP_BENCH_INK; g.lineCap = g.lineJoin = "round";
  const line = (x1: number, y1: number, x2: number, y2: number, lw: number) => { g.lineWidth = lw; g.beginPath(); g.moveTo(x1 + w(), y1 + w()); g.lineTo(x2 + w(), y2 + w()); g.stroke(); };
  line(52, 62, 196, 62, 9);                                                          // the top of the back
  for (let x = 58; x <= 190; x += 16.5) line(x, 64, x, 128, 5);                      // its slats
  line(52, 60, 52, 132, 7); line(196, 60, 196, 132, 7);
  g.beginPath(); g.moveTo(50, 126); g.lineTo(198, 126); g.lineTo(180, 158); g.lineTo(30, 158); g.closePath(); g.fill();   // the seat
  line(52, 100, 28, 112, 7); line(28, 112, 30, 158, 6); line(196, 100, 178, 112, 7); line(178, 112, 180, 158, 6);         // the arms
  line(32, 158, 32, 206, 7); line(178, 158, 178, 206, 7); line(196, 128, 196, 186, 6); line(58, 160, 58, 186, 5);         // the legs
  line(32, 190, 178, 190, 4);
  const im = g.getImageData(0, 0, S, S), d = im.data, nz = noiseOf(77 + n);
  for (let y = 0, i = 3; y < S; y++) for (let x = 0; x < S; x++, i += 4) if (d[i]) d[i] *= (rand() < RISO_GRAIN * (0.6 + nz.many(x / 60, y / 60)) ? 0.2 : 1) * (0.84 + 0.16 * rand());
  g.putImageData(im, 0, 0);
  /* Laid in the ground's grains, like the plants. */
  const B = Math.round(MAP_BENCH_PX / MAP_GROUND_CELL), small = document.createElement("canvas"); small.width = small.height = B;
  const sg = small.getContext("2d", { willReadFrequently: true })!; sg.drawImage(cv, 0, 0, B, B);
  const sm = sg.getImageData(0, 0, B, B), q = sm.data, inkC = rgbOf(MAP_BENCH_INK);
  for (let y = 0, i = 0; y < B; y++) for (let x = 0; x < B; x++, i += 4) {
    const on = q[i + 3] / 255 > 0.3 + grain(x, y, 40 + n) * 0.3, lit = 0.86 + 0.14 * grain(x, y, 50 + n);
    q[i] = inkC[0] * lit; q[i + 1] = inkC[1] * lit; q[i + 2] = inkC[2] * lit; q[i + 3] = on ? 255 : 0;
  }
  sg.putImageData(sm, 0, 0);
  const url = small.toDataURL(); benchPics.set(n, url); return url;
}

/** The topography lines: made-up ground with a hill under every plant, one line at each whole step of height. */
function drawLines(g: CanvasRenderingContext2D, W: number, H: number, cam: { x: number; y: number; z: number }, spots: Spot[], dpr: number) {
  /* This is the plate for the print (ink.ts): the lines are solid things, in the red channel. */
  const s = MAP_CONTOUR_CELL_PX, cols = Math.ceil(W / s) + 2, rows = Math.ceil(H / s) + 2, field = new Float32Array(cols * rows);
  const reach = MAP_HILL_SPREAD * 3.2;
  const near = spots.filter(o => Math.abs(o.x - cam.x) < W / cam.z / 2 + reach && Math.abs(o.y - cam.y) < H / cam.z / 2 + reach);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = cam.x + (i * s - W / 2) / cam.z, y = cam.y + (j * s - H / 2) / cam.z;
    field[j * cols + i] = heightAt(x, y, near) / MAP_CONTOUR_INTERVAL;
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

/* A plant on the map is the whole plant, standing straight on the ground with no window round it: printed as it is on
   its own page, then in the two inks of the leaves (its sky first, spread a little, then its ink over that). A
   photograph that runs off its page at the foot is faded out there, so nothing ends in a straight edge. */
const plantPics = new Map<string, string>();
function plantPicture(place: Place): string {
  const pal = paletteOf(place.palette), n = keptOf(place).length, key = `${photosReady()}|${place.id}|${place.plant}|${n}|${place.palette}`, had = plantPics.get(key);
  if (had) return had;
  const T = MAP_PRINT_PX, seed = hash(place.id), tree = grow(place.plant, seed, n);
  let k: number, ox: number, oy: number;
  if (tree.photo) { const [bx, by, bw, bh] = tree.photo.box; k = (T * 0.9) / Math.max(bw, bh); ox = T / 2 - (bx + bw / 2) * k; oy = T * 0.95 - (by + bh) * k; }
  else { const sp = span(tree, 0); k = (T * 0.9) / Math.max(sp.up, sp.left + sp.right); ox = T / 2 + ((sp.left - sp.right) / 2) * k; oy = T * 0.94; }
  const make = () => { const c = document.createElement("canvas"); c.width = c.height = T; return c; };
  const plate = make(), out = make(), og = out.getContext("2d", { willReadFrequently: true })!;
  paint(plate.getContext("2d")!, tree, { w: T, h: T, dpr: 1, k, ox, oy, tilt: 0, g: 99, seed, bare: true });
  if (!leafInk?.alive) leafInk = new Ink(document.createElement("canvas"));
  leafInk.canvas.width = leafInk.canvas.height = T;
  leafInk.load(plate);
  leafInk.print({ ink: pal.print, leaf: Math.max(PRINT_LEAF * k, PRINT_LEAF_MIN_PX), wind: 0, ground: oy, time: 0, seed, dpr: 1 });
  /* The first ink's outline: the print itself, spread until its lines and leaves run together into one shape. */
  og.filter = `blur(${T * MAP_PAPER_SPREAD}px)`; for (let i = 0; i < 5; i++) og.drawImage(leafInk.canvas, 0, 0); og.filter = "none";
  const im = og.getImageData(0, 0, T, T), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = clamp((d[i] - 70) * 6, 0, 255); og.putImageData(im, 0, 0);
  const print = make(), pg = print.getContext("2d")!; pg.drawImage(leafInk.canvas, 0, 0);
  if (tree.photo) for (const c of [og, pg]) { const fade = c.createLinearGradient(0, T * 0.8, 0, T * 0.955); fade.addColorStop(0, "#000"); fade.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "destination-in"; c.fillStyle = fade; c.fillRect(0, 0, T, T); }
  /* Then it is laid in the same grains as the ground it stands in, so it is part of the garden and not something set
     down on it: its two colours mixed grain by grain as the print is dense or open, paler along its top where the light
     falls, going into the green toward its foot and under its overhangs, thinning out at its edge, with its shadow on
     the ground at its foot. */
  const G = Math.round(MAP_PLANT_PX / MAP_GROUND_CELL), small = document.createElement("canvas"); small.width = small.height = G;
  const sg = small.getContext("2d", { willReadFrequently: true })!;
  sg.filter = `blur(${MAP_PLANT_SOFT * 2}px)`; sg.drawImage(print, 0, 0, G, G); const mask = sg.getImageData(0, 0, G, G).data;
  sg.clearRect(0, 0, G, G); sg.filter = "blur(1.3px)"; sg.drawImage(print, 0, 0, G, G); sg.filter = "none"; const tone = sg.getImageData(0, 0, G, G).data;
  const res = sg.createImageData(G, G), o = res.data, inkC = rgbOf(pal.print), skyC = rgbOf(pal.sky[0]), greens = MAP_FOLIAGE.map(rgbOf);
  const m = (x: number, y: number) => (x < 0 || y < 0 || x >= G || y >= G ? 0 : mask[(y * G + x) * 4 + 3] / 255);
  const fx = G / 2, fy = (oy / T) * G, lift = Math.round(G * 0.03);
  for (let y = 0, i4 = 0; y < G; y++) for (let x = 0; x < G; x++, i4 += 4) {
    const r = grain(x, y, seed), r2 = grain(x, y, seed + 1), r3 = grain(x, y, seed + 2), here = m(x, y);
    let c: number[] | null = null;
    const sx = (x - fx) / (G * 0.2), sy = (y - fy) / (G * 0.045), shade = 1 - sx * sx - sy * sy;
    if (shade > r * 0.9) c = greens[r2 < 0.5 ? 0 : 1];
    /* No outline and no filled shape: a grain is laid only where the plant's own print has ink, as often as the print
       is dense there, so the plant is a gathering of grains that the ground shows through and that thins out at its
       edges. Its upper sides are pale, its under sides dim and green; a few grains are the plant's ink. */
    const dense = Math.min(1, (tone[i4 + 3] / 255) * MAP_PLANT_FILL);
    if (dense > 0.06 + r * 0.94) {
      const up = m(x, y - lift * 2), low = clamp((y / G - 0.74) * 1.7, 0, 0.5);
      const sun = clamp(MAP_PLANT_LIGHT + (here - up) * 2.2 + (r3 - 0.5) * 0.7, 0, 1);
      c = sun > 0.5 ? skyC.map(v => v + (255 - v) * (sun - 0.5) * 0.8) : skyC.map((v, n) => v + (greens[2][n] - v) * (0.5 - sun) * 1.0);
      if (r2 < MAP_PLANT_INK * (0.3 + dense * 0.5)) c = inkC;
      else if (r2 > 1 - low) c = greens[1 + Math.floor(r3 * 3)];                                        // the green it stands in
    }
    if (!c) continue;
    const lit = (dense > 0.06 + r * 0.94 ? 0.97 : 0.86) + 0.2 * grain(x, y, seed + 3);
    o[i4] = Math.min(255, c[0] * lit); o[i4 + 1] = Math.min(255, c[1] * lit); o[i4 + 2] = Math.min(255, c[2] * lit); o[i4 + 3] = 255;
  }
  sg.putImageData(res, 0, 0);
  const url = small.toDataURL(); plantPics.set(key, url);
  return url;
}
/** Things on the map sit on the ground's own grid of grains, so their grains and the ground's line up. */
const onGrain = (v: number) => Math.round(v / MAP_GROUND_CELL) * MAP_GROUND_CELL;
/* What stands on the map is not one plant a person but one for every page they have kept from: a small plant of their
   kind for each link, scattered round their spot and in among their neighbours'. Someone who has kept nothing yet has
   just the one. Point at one and it says what it holds; click it to choose between their plant and the page. */
type Piece = { key: string; place: Place; thing?: Thing; x: number; y: number; size: number; flip: boolean; first: boolean };
function piecesOf(spots: Spot[]): Piece[] {
  const out: Piece[] = [];
  for (const { place, x, y } of spots) {
    const kept = keptOf(place).slice(-MAP_PIECES_MAX), h = hash(place.id), turn = (h % 628) / 100;
    if (!kept.length) { out.push({ key: place.id, place, x, y, size: MAP_PIECE_PX, flip: false, first: true }); continue; }
    kept.forEach((thing, i) => {
      const r = i ? MAP_SCATTER * (0.5 + 0.5 * Math.sqrt(i)) : 0, a = turn + i * 2.4, g = hash(thing.id);
      out.push({ key: place.id + "/" + thing.id, place, thing, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.72, size: MAP_PIECE_PX * (0.78 + ((g % 100) / 100) * 0.44), flip: (g & 256) > 0, first: i === 0 });
    });
  }
  /* A page that more than one person has kept from has one spot, and their plants for it grow there together: it is
     between where those people's plants are centred, a little to one side. So where a plant stands says what it shares. */
  const byPage = new Map<string, Piece[]>();
  for (const o of out) { const k = pageOf(o.thing?.url); if (k) byPage.set(k, [...(byPage.get(k) ?? []), o]); }
  for (const [k, group] of byPage) {
    const homes = [...new Set(group.map(o => o.place.id))].map(id => spots.find(sp => sp.place.id === id)!);
    if (homes.length < 2) continue;
    const h = hash(k), turn = (h % 628) / 100, cx = homes.reduce((t, o) => t + o.x, 0) / homes.length + Math.cos(turn) * MAP_SHARED_OFF, cy = homes.reduce((t, o) => t + o.y, 0) / homes.length + Math.sin(turn) * MAP_SHARED_OFF * 0.72;
    group.forEach((o, i) => { const a = turn + (i / group.length) * Math.PI * 2; o.x = cx + Math.cos(a) * MAP_PIECE_PX * MAP_SHARED_RING; o.y = cy + Math.sin(a) * MAP_PIECE_PX * MAP_SHARED_RING * 0.6; });
  }
  /* Every bench has room round it: a plant that would stand over one is moved out to its edge. */
  const benches = benchesIn(spots);
  const offBenches = () => { for (const b of benches) for (const o of out) {
    const dx = o.x - b.x, dy = (o.y - (b.y - MAP_BENCH_PX * 0.2)) * 1.3, far = Math.hypot(dx, dy);
    if (far < MAP_BENCH_SPACE) { const k = MAP_BENCH_SPACE / Math.max(far, 1), a = far < 1 ? 1 : 0; o.x = b.x + (dx + a) * k; o.y = b.y - MAP_BENCH_PX * 0.2 + (dy * k) / 1.3; }
  } };
  offBenches();
  /* No plant stands on another, and none in the clearing (Lilith, 11 December 2026): two that are too close step apart,
     each half the way, over and over until they have room. The ones for a shared page were put together above, so they
     end up as nearest neighbours, side by side. It comes out the same every time. */
  const apart = MAP_PIECE_PX * MAP_PIECE_APART, clear = MAP_CLEARING_R + MAP_PIECE_PX * 0.35;
  for (let n = 0; n < MAP_APART_ROUNDS; n++) {
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j]; let dx = b.x - a.x, dy = (b.y - a.y) * 1.25, far = Math.hypot(dx, dy);
      if (far >= apart) continue;
      if (far < 1) { const t = (hash(a.key + b.key) % 628) / 100; dx = Math.cos(t); dy = Math.sin(t); far = 1; }
      const push = (apart - far) / 2 / far;
      a.x -= dx * push; a.y -= (dy * push) / 1.25; b.x += dx * push; b.y += (dy * push) / 1.25;
    }
    for (const o of out) { const far = Math.hypot(o.x, o.y * 1.25); if (far < clear) { const k = clear / Math.max(far, 1); o.x = (far < 1 ? 1 : o.x) * k; o.y *= k; } }
    offBenches();
  }
  return out;
}
/** Each person's plant is printed once, a moment after the map opens and one after another, and used for all their pieces. */
function usePlantPictures(spots: Spot[]): Record<string, string> {
  const [photos, setPhotos] = useState(photosReady()), [pics, setPics] = useState<Record<string, string>>({});
  useEffect(() => whenPhoto(() => setPhotos(photosReady())), []);
  const sig = spots.map(o => `${o.place.id}.${o.place.plant}.${o.place.palette}.${keptOf(o.place).length}`).join("|");
  useEffect(() => {
    const ts = spots.map((o, i) => setTimeout(() => { const src = plantPicture(o.place); setPics(p => (p[o.place.id] === src ? p : { ...p, [o.place.id]: src })); }, 40 + i * 45));
    return () => ts.forEach(clearTimeout);
  }, [sig, photos]);   // eslint-disable-line react-hooks/exhaustive-deps
  return pics;
}
/** Footprints from your plant to a plant you have been to: pairs of small pale prints, left and right. */
function Steps({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) {
  const len = Math.hypot(to.x - from.x, to.y - from.y); if (len < 60) return null;
  const ux = (to.x - from.x) / len, uy = (to.y - from.y) / len, deg = (Math.atan2(uy, ux) * 180) / Math.PI, out: ReactNode[] = [];
  for (let d = 40, n = 0; d < len - 40; d += MAP_STEP_PX, n++) {
    const bend = Math.sin((d / len) * Math.PI) * len * 0.06, side = n % 2 ? 7 : -7, x = from.x + ux * d - uy * (bend + side), y = from.y + uy * d + ux * (bend + side);
    out.push(<ellipse key={n} cx={x} cy={y} rx={7} ry={3.4} transform={`rotate(${deg} ${x} ${y})`} />);
  }
  return <>{out}</>;
}
function MapPiece({ piece, src, open, onPick, onLook }: { piece: Piece; src?: string; open: boolean; onPick: (p: Piece, e: { clientX: number; clientY: number }) => void; onLook: (p: Piece | null) => void }) {
  const { place, thing, size } = piece, mine = isMine(place), here = mine && piece.first;
  const says = thing ? thing.title || firstWords(thing.text ?? "", LEAF_TAG_WORDS) : nameOf(place);
  /* Why it stands where it does: whose it is and, where a page is shared, who else kept from it (named, never counted). */
  const also = thing ? alsoKept(place, thing).map(o => (isMine(o.place) ? "you" : nameOf(o.place))) : [];
  const withThem = also.length ? "here with " + (also.length > MAP_SHARED_NAMES ? also.slice(0, MAP_SHARED_NAMES).join(", ") + " and others" : also.length > 1 ? also.slice(0, -1).join(", ") + " and " + also[also.length - 1] : also[0]) + ", who kept from this page too" : "";
  const about = thing ? [thing.site, mine ? "your plant" : nameOf(place), withThem].filter(Boolean).join(" · ") : mine ? "yours" : "";
  return (
    <div className={"map-plant" + (here ? " mine" : "") + (src ? " in" : "") + (open && thing ? " open" : "")} style={{ left: piece.x - size / 2, top: piece.y - size * 0.9, width: size, transform: "none", zIndex: here ? 900000 : 100000 + Math.round(piece.y) }}>
      {here && <span className="here" aria-hidden="true" />}
      {src && <img src={src} alt="" draggable={false} style={piece.flip ? { transform: "scaleX(-1)" } : undefined} />}
      <button type="button" className="hit" onClick={e => (thing ? onPick(piece, e) : openPlant(place.id))} onPointerEnter={() => onLook(piece)} onPointerLeave={() => onLook(null)} aria-label={`${says}, ${nameOf(place)}`}>
        <span className="tag"><span className="who-name">{here && !thing ? "your plant" : says}</span>{about && <span className="who-about">{about}</span>}</span>
      </button>
    </div>
  );
}

function PlantMap() {
  const s = usePlaces(); useFriends();
  const box = useRef<HTMLElement>(null), world = useRef<HTMLDivElement>(null), soil = useRef<HTMLDivElement>(null);
  const spots = useMemo(() => layOut(allPlaces()), [s.version]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pieces = useMemo(() => piecesOf(spots), [spots]);
  const benches = useMemo(() => benchesIn(spots), [spots]);
  const walk = useMemo(() => pathsFor(bedsFor(spots)), [spots]);
  const liveWalk = useRef(walk); liveWalk.current = walk;
  const pics = usePlantPictures(spots);
  const livePieces = useRef(pieces); livePieces.current = pieces;
  const [card, setCard] = useState<{ piece: Piece; x: number; y: number; up: boolean } | null>(null);
  /* Sitting on a bench. Your blob sits there, where everyone on the map can see it, and the plants round the bench
     show what they hold. Look at one of them and your blob goes over to it, so whoever else is sitting can see what
     you are looking at; theirs does the same. Nothing is said. */
  const [seat, setSeat] = useState<{ x: number; y: number } | null>(null), [look, setLook] = useState<Piece | null>(null);
  const seated = useRef(seat); seated.current = seat;
  const bx = (b: { x: number }) => b.x, by = (b: { y: number }) => b.y - MAP_BENCH_PX * 0.3;        // where on a bench a blob sits
  const sit = (b: { x: number; y: number } | null) => {
    setSeat(b); setLook(null);
    if (b) { const c = cam.current!; c.x = b.x; c.y = b.y - 40; draw.current(); iAmAt("map", bx(b) / MAP_SLOT, by(b) / MAP_SLOT, true); }
  };
  const lookAt = (p: Piece | null) => {
    const b = seated.current; if (!b) return;
    const near = p && Math.hypot(p.x - b.x, p.y - b.y) < MAP_SIT_REACH ? p : null; setLook(near);
    if (near) iAmAt("map", near.x / MAP_SLOT, (near.y - near.size * 0.45) / MAP_SLOT, true); else iAmAt("map", bx(b) / MAP_SLOT, by(b) / MAP_SLOT, true);
  };
  const others = peopleIn("map").map(who => ({ ...who, x: who.x * MAP_SLOT, y: who.y * MAP_SLOT }));
  const isOpen = (o: Piece) => (!!seat && Math.hypot(o.x - seat.x, o.y - seat.y) < MAP_SIT_REACH) || others.some(w => Math.hypot(w.x - o.x, w.y - (o.y - o.size * 0.45)) < 6);
  /* The plants you have opened from the map are remembered in this browser, and footprints lead to them. */
  const [been, setBeen] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(MAP_TRAIL_STORE) ?? "[]"); } catch { return []; } });
  const mySpot = spots.find(o => isMine(o.place));
  const pick = (piece: Piece, e: { clientX: number; clientY: number }) => {
    if (!isMine(piece.place)) setBeen(b => { const next = [...b.filter(k => k !== piece.key), piece.key].slice(-MAP_TRAIL_MAX); try { localStorage.setItem(MAP_TRAIL_STORE, JSON.stringify(next)); } catch { /* full */ } return next; });
    const r = box.current!.getBoundingClientRect(), up = e.clientY - r.top > r.height * 0.5;
    setCard({ piece, x: clamp(e.clientX - r.left - 165, 14, Math.max(14, r.width - 344)), y: e.clientY - r.top + (up ? -18 : 18), up });
  };
  const tiles = useRef(new Map<string, HTMLCanvasElement>());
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
      /* The ground is laid a few squares at a time, nearest the middle first; squares left far behind are taken up. */
      const TS = MAP_GROUND_TILE, a0 = Math.floor((c.x - w / 2 / c.z) / TS), a1 = Math.floor((c.x + w / 2 / c.z) / TS), b0 = Math.floor((c.y - h / 2 / c.z) / TS), b1 = Math.floor((c.y + h / 2 / c.z) / TS);
      const want: [number, number][] = [];
      for (let ty = b0; ty <= b1; ty++) for (let tx = a0; tx <= a1; tx++) if (!tiles.current.has(tx + "," + ty)) want.push([tx, ty]);
      want.sort((p, q) => Math.hypot((p[0] + 0.5) * TS - c.x, (p[1] + 0.5) * TS - c.y) - Math.hypot((q[0] + 0.5) * TS - c.x, (q[1] + 0.5) * TS - c.y));
      for (const [tx, ty] of want.slice(0, 3)) {
        const t = groundTile(tx, ty, live.current, livePieces.current, liveWalk.current); t.style.left = tx * TS + "px"; t.style.top = ty * TS + "px"; t.style.width = t.style.height = TS + 0.6 + "px";
        soil.current!.append(t); tiles.current.set(tx + "," + ty, t);
      }
      for (const [key, t] of tiles.current) { const [tx, ty] = key.split(",").map(Number); if (tx < a0 - 3 || tx > a1 + 3 || ty < b0 - 3 || ty > b1 + 3) { t.remove(); tiles.current.delete(key); } }
      if (want.length > 3) raf = requestAnimationFrame(paint);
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
      const here = at(e); if (!seated.current) iAmAt("map", here.x / MAP_SLOT, here.y / MAP_SLOT);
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
        const p = at(e), z = clamp(c.z * Math.exp(-e.deltaY * 0.01), Math.max(MAP_ZOOM_MIN, MAP_GARDEN_ZOOM_MIN), MAP_ZOOM_MAX);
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
  useEffect(() => { for (const t of tiles.current.values()) t.remove(); tiles.current.clear(); draw.current(); }, [spots]);
  const home = () => { const me = live.current.find(o => isMine(o.place)), c = cam.current!; if (me) { c.x = me.x; c.y = me.y + 20; draw.current(); } };
  return (
    <main className="plant-map" ref={box} onPointerDown={e => { if (card && !(e.target as Element).closest(".leaf-slip")) setCard(null); }}>
      <div className="world" ref={world}>
        <div className="soil" ref={soil} aria-hidden="true" />
        <span className="map-mark" style={{ left: 0, top: MAP_CLEARING_R * 0.55 }}>the clearing</span>
        <span className="map-mark" style={{ left: MAP_POND.x, top: MAP_POND.y + MAP_POND.ry + 26 }}>the pond</span>
        {mySpot && <svg className="steps" width={1} height={1} aria-hidden="true">{been.map(k => { const to = pieces.find(o => o.key === k); return to ? <Steps key={k} from={mySpot} to={to} /> : null; })}</svg>}
        {benches.map(b => { const mineHere = seat?.x === b.x && seat?.y === b.y; return (
          <img key={b.x + "," + b.y} className={"bench" + (mineHere ? " sat" : "")} src={benchPicture(b.n)} alt={mineHere ? "the bench you are sitting on. get up" : "a bench. sit down"} role="button" tabIndex={0} draggable={false}
            onClick={() => sit(mineHere ? null : b)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sit(mineHere ? null : b); } }}
            style={{ left: onGrain(b.x - MAP_BENCH_PX / 2), top: onGrain(b.y - MAP_BENCH_PX * 0.86), width: onGrain(MAP_BENCH_PX), zIndex: 920000, transform: `scaleX(${b.flip ? -1 : 1})` }} />
        ); })}
        {seat && <svg className="map-who me" style={{ left: (look ? look.x : bx(seat)) - (others.some(w => Math.hypot(w.x - bx(seat), w.y - by(seat)) < 6) && !look ? 34 : 0), top: look ? look.y - look.size * 0.45 : by(seat), zIndex: 950000 }} width={1} height={1} aria-hidden="true"><g className="who"><Blob i={myLight} /></g></svg>}
        {pieces.map(o => <MapPiece key={o.key} piece={o} src={pics[o.place.id]} open={isOpen(o)} onPick={pick} onLook={lookAt} />)}
        {others.map(who => <svg key={who.pid} className="map-who" style={{ left: who.x + (seat && Math.hypot(who.x - bx(seat), who.y - by(seat)) < 6 ? 34 : 0), top: who.y, zIndex: 940000 }} width={1} height={1} aria-hidden="true"><g className="who"><Blob i={who.p} /></g></svg>)}
      </div>
      <p className="lede">{seat ? "you are sitting. the plants round you show what they hold." : "everyone's plants, yours among them: one for every page kept. sit on a bench to look round."}</p>
      {seat && <button type="button" className="get-up" onClick={() => sit(null)}>get up</button>}
      {card && card.piece.thing && (() => { const { place, thing } = card.piece as Piece & { thing: Thing }, pal = paletteOf(place.palette); return (
        <aside className={"leaf-slip" + (card.up ? " up" : "")} style={{ left: card.x, top: card.y, "--ink": pal.print, "--paper": pal.sky[1] } as CSSProperties}>
          {thing.title && <p className="why" style={{ opacity: 1 }}>{thing.title}</p>}
          {thing.text && <blockquote><span className="bar">{thing.text}</span></blockquote>}
          <p className="why">{place.sample ? "on a sample plant, " : thing.at ? `kept ${ago(thing.at)} on ` : "on "}{isMine(place) ? "your plant" : nameOf(place)}{thing.site ? ` · from ${thing.site}` : ""}</p>
          <div className="row">
            <button type="button" onClick={() => openPlant(place.id)}>{isMine(place) ? "go to your plant" : `go to ${nameOf(place)}`}</button>
            {thing.url && <a href={thing.url} target="_blank" rel="noreferrer">open the page ↗</a>}
          </div>
        </aside>
      ); })()}
      <button type="button" className="to-mine" onClick={home}>back to mine</button>
    </main>
  );
}
