/* The garden. Each person grows one plant from what they keep while reading: every kept passage is a branch, and the
   branch ends in the passage's own first words, so you can read what a plant holds before you touch it. There are two
   ways to look:
     the garden  a wall of windows, a plant in each (this is the extension's new tab page)
     a plant     one plant up close, with its branches labelled; in your own you choose the plant, window and colours
   Other people are soft blobs (blob.ts). The same page, with "/peek" at the end of the address, is what opens over a
   web page when you hold your pointer on someone's blob there (src/extension/near.ts). With "#/sync" it shows nothing:
   the extension loads it out of sight after a highlight, so the passage reaches your plant. */
import { Fragment, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  KEEP_MIN_CHARS, PLANT_FADE_DAYS, PLANT_FADE_MIN, PLANT_GROW_MS, PLANT_LABEL_CHARS, PLANT_LABEL_GAP_PX, PLANT_LABEL_WORDS, PLANT_LABEL_ROOM_PX, COMPOSE_THUMB_SPREAD, COMPOSE_THUMB_ZOOM, COMPOSE_THUMB_SINK, ORCHID_ZOOM_MARGIN_PX, PLANT_SCROLL_ZOOM, PLANT_SCROLL_MAX_PX, PLANT_SCROLL_LABEL_PX, WALL_WIN_VW, WALL_WIN_MIN_PX, WALL_WIN_MAX_PX, WALL_GAP_PX, WALL_ROW_OVERFILL, WALL_LAST_ROW_STRETCH, TYPE_STAGGER_MS, TYPE_MS_PER_CHAR, WINDOW_EDGE_FREQ, WINDOW_EDGE_ROUGH, WINDOW_EDGE_SOFT, WINDOW_LAST_WORDS, RING_WINDOW_VH, RING_WINDOW_VW, RING_GAP_PX, RING_MIN_SLOTS, RING_PERSPECTIVE_PX, RING_DRIFT_PER_S, RING_IDLE_MS, RING_WHEEL_PX, RING_TILT_DEG, RING_BACK_DIM, RING_BACK_BLUR_PX, WALL_GRAIN_DARK, WALL_GRAIN_LIGHT, WALL_GRAIN_FREQ, PRINT_TEXTURE, PRINT_TEXTURES, PRINT_TEXTURE_VARY, ORCHID_THUMB_FILL, PLANT_MAX_SCALE,
  PLANT_LABELS, PLANT_SHOT_ASPECT, PLANT_SLIP_GAP_PX, PLANT_SLIP_EXTRA_PX, PLANT_SLIP_LINE_CHARS, PLANT_SLIP_LINGER_MS, KEEP_IMAGE_TALLEST, PLANT_SLIP_W_PX, PLANT_PIC_PX, PLANT_PIC_SCREEN_PX, PRINT_LEAF, PRINT_LEAF_MIN_PX, PRINT_THUMB_PX, PRINT_WIND,
} from "../config";
import { CATALOG_URL, EXTENSION_URL } from "../config";
import { Ink } from "./ink";
import { isFriend, useFriends } from "./friends";
import { firstWords, goHome, Home, WallButton } from "./home";
import { columnOf, wrapLabel } from "./label";
import { blobFor } from "./blob";
import { BLOB_RADIUS, PLANT_BAR_PAD_PX, PLANT_GRAFT_BLOB_PX, PLANT_GRAFT_GAP_PX, PLANT_GRAFTS_MAX, PLANT_LABEL_PX } from "../config";
import { alsoKept } from "./store";
import { Riso } from "./Riso";
import { imageOf, shotOf } from "./shots";
import { Blob, BlobDefs, blobTint, paletteOf, secondInk, Typed, windowOf, type Palette } from "./kit";
import { compose, span, spin, photosReady, whenPhoto, LABEL_FONT, PLANTS, grow, grownAt, labelAt, paint, plantNo, type Label, type Tree, type Stand } from "./plant";
import {
  ago, allPlaces, grewAt, hash, iAmAt, isMine, keep, keptOf, lastKeptAt, markSeen, nameOf, nextColours, nextPlant, nextWindow, peopleIn, placeById, removeThing, rename,
  seenAt, setOpen, usePlaces, type Place, type Thing,
} from "./store";

/* Whether this page is the extension's own (its new tab page) or the public web page. */
const inExtension = (() => { try { return typeof chrome !== "undefined" && !!chrome.runtime?.id; } catch { return false; } })();

/* ---------- Where you are: kept in the address, so a reload lands in the same view ---------- */
type View = { name: "garden" } | { name: "sync" } | { name: "mine" } | { name: "plant"; id: string; peek: boolean };
const readView = (): View => {
  const h = location.hash.replace(/^#\/?/, "").split("/");
  return h[0] === "p" && h[1] ? { name: "plant", id: h[1], peek: h[2] === "peek" } : h[0] === "sync" ? { name: "sync" } : h[0] === "mine" ? { name: "mine" } : { name: "garden" };
};
const go = (v: View) => { location.hash = v.name === "plant" ? `/p/${v.id}` : "/"; };

/** True where a finger does the pointing: there is no hovering, so a tap opens a branch. */
const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const Sky = ({ p, id }: { p: Palette; id: string }) => <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{(p.stops ?? [[0, p.sky[0]], [1, p.sky[1]]] as [number, string][]).map(([at, c], i) => <stop key={i} offset={at} stopColor={c} />)}</linearGradient>;

/* ---------- A plant, grown from a place ---------- */
function useGrown(place: Place) {
  const twigs = keptOf(place), p = paletteOf(place.palette);
  const tree = useMemo(() => grow(place.plant, hash(place.id), twigs.length), [place.plant, place.id, twigs.length]);
  return { tree, twigs, p };
}
/** What a twig ends in: the first few words of the passage it holds. (A sample's passages were written for it and each has
    a short name of its own, so a sample's twigs carry those names.) */
function label(t: Thing, named: boolean) {
  if (named && t.title) return t.title.length > PLANT_LABEL_CHARS + 6 ? t.title.slice(0, PLANT_LABEL_CHARS + 5).trimEnd() + "…" : t.title;
  /* A page kept as a link, or an image, has no passage: its twig carries the page's title, which is not a quotation. */
  if (!t.text) { const name = t.title || t.site || "a page"; return name.length > PLANT_LABEL_CHARS + 6 ? name.slice(0, PLANT_LABEL_CHARS + 5).trimEnd() + "…" : name; }
  const all = t.text ?? "", words = all.split(/\s+/).slice(0, PLANT_LABEL_WORDS).join(" ").replace(/[.,;:!?"'’”)\]]+$/, "");
  const short = words.length > PLANT_LABEL_CHARS ? words.slice(0, PLANT_LABEL_CHARS - 1).trimEnd() : words;
  /* They are someone else's words, so they are set in quotation marks. */
  return "“" + (short.replace(/^["'‘“(\[]+/, "") + (all.length > short.length + 1 ? "…" : "")).toLowerCase() + "”";
}
/** How fresh a twig's ink is: 1 when just kept, wearing away to 0 as the passage gets older. A passage with no date doesn't wear. */
const freshness = (t: Thing, now: number) => (!t.at ? 1 : 1 - Math.min(1, (now - t.at) / (PLANT_FADE_DAYS * 864e5)) * (1 - PLANT_FADE_MIN));

/* How a photographed plant is screened: the orchid in its wavy lines, the others as config says, or as ?tex=N on the address says (for trying them out). */
const TEXTURE = (() => { const t = new URLSearchParams(location.search).get("tex"), n = Number(t); return t !== null && n >= 0 && n < PRINT_TEXTURES.length ? Math.floor(n) : PRINT_TEXTURE; })();
const textureOf = (tree: Tree, seed: number) => (!tree.photo || tree.photo.name === "orchid" ? 0 : TEXTURE === "vary" ? PRINT_TEXTURE_VARY[seed % PRINT_TEXTURE_VARY.length] : TEXTURE);

/** True once the orchid's photograph has arrived, so that what was painted without it is painted again. */
function useOrchid() { const [n, set] = useState(photosReady()); useEffect(() => { set(photosReady()); return whenPhoto(() => set(photosReady())); }, []); return n; }

/* The wall's pictures: each plant is printed once, small and still, and the picture is kept until the plant changes. */
let thumbInk: Ink | null = null;
const thumbs = new Map<string, string>();
function thumbOf(place: Place, tree: Tree, ink: string, ink2: string) {
  const key = `29|${TEXTURE}|${photosReady()}|${place.id}|${place.plant}|${tree.twigs.length}|${ink}|${ink2}`, had = thumbs.get(key);
  if (had) return had;
  const T = PRINT_THUMB_PX, seed = hash(place.id), st = compose(seed, place.plant);
  const off = (st.at - 0.5) * COMPOSE_THUMB_SPREAD, tilt = tree.photo ? 0 : st.tilt * COMPOSE_THUMB_SPREAD * 0.8, sp = span(tree, tilt);
  let k = (T * (COMPOSE_THUMB_ZOOM[0] + st.zoom * (COMPOSE_THUMB_ZOOM[1] - COMPOSE_THUMB_ZOOM[0]))) / Math.max(sp.up, 300);
  let ox = T * (0.5 + off), oy = T * (0.86 + st.sink * COMPOSE_THUMB_SINK);
  /* An orchid's window is a close view of its flowers, a little off to one side. */
  if (tree.photo) { const [bx, by, bw, bh] = tree.photo.box, v = tree.photo.view, { size, rise } = tree.photo, vy = rise >= 1 ? v[1] : Math.min(1 - rise / 2, v[1] + (1 - v[1]) * (1 - size) * 0.9);   /* a young plant: the window looks at the part that has grown */
    k = (T * ORCHID_THUMB_FILL * v[2] * Math.max(size, 0.62)) / bw; if (tree.photo.shown === 0) k = Math.max(k, Math.min(k * 2.6, (T * 0.45) / (rise * bh)));   /* a sprout is looked at from close by */ ox = T * (0.5 + off * 0.3) - (bx + bw * v[0]) * k; oy = T * 0.5 - (by + bh * vy) * k; }
  if (!thumbInk?.alive) { const c = document.createElement("canvas"); c.width = c.height = T; thumbInk = new Ink(c); }
  const plate = document.createElement("canvas"); plate.width = plate.height = T;
  paint(plate.getContext("2d")!, tree, { w: T, h: T, dpr: 1, k, ox, oy, tilt, g: 99, seed, bare: true });
  thumbInk.load(plate);
  thumbInk.print({ ink, ink2: tree.photo ? ink2 : undefined, leaf: Math.max(PRINT_LEAF * k, PRINT_LEAF_MIN_PX), wind: 0, ground: oy, time: 0, seed, dpr: 1, texture: textureOf(tree, seed) });
  const url = thumbInk.canvas.toDataURL();
  thumbs.set(key, url);
  return url;
}

/* The wall in rows that all come out the same width: windows are dealt into rows at the wished size, then each row is
   scaled a little so that it fills the width exactly, with the same gap everywhere. The last row keeps the wished size
   unless it is nearly full. */
function Rows({ wall }: { wall: Place[] }) {
  const el = useRef<HTMLDivElement>(null), [W, setW] = useState(0);
  useEffect(() => {
    const d = el.current; if (!d) return;
    const ro = new ResizeObserver(() => setW(d.clientWidth)); ro.observe(d); setW(d.clientWidth);
    return () => ro.disconnect();
  }, []);
  const sizes = useMemo(() => {
    const wish = Math.max(WALL_WIN_MIN_PX, Math.min(WALL_WIN_MAX_PX, W * WALL_WIN_VW)), out: number[] = [];
    if (!W) return out;
    const wide = wall.map(pl => (windowOf(pl.shape).w ?? 100) / 100);
    let row: number[] = [], sum = 0;
    const close = (last: boolean) => {
      const room = W - WALL_GAP_PX * (row.length - 1), k = room / (sum * wish);
      const scale = last && k > WALL_LAST_ROW_STRETCH ? 1 : k;
      row.forEach(() => out.push(wish * scale)); row = []; sum = 0;
    };
    wide.forEach((w, i) => {
      if (row.length && (sum + w) * wish + WALL_GAP_PX * row.length > W * WALL_ROW_OVERFILL) close(false);
      row.push(i); sum += w;
    });
    if (row.length) close(true);
    return out;
  }, [W, wall]);
  return <div className="grid" ref={el}>{wall.map((pl, i) => <div key={pl.id} className="slot" style={{ "--i": i, ...(sizes[i] ? { "--win": sizes[i] + "px" } : {}) } as CSSProperties}><WindowOn place={pl} order={i} /></div>)}</div>;
}

/* ---------- The garden: a wall of windows ---------- */
export function WindowOn({ place, order = 0 }: { place: Place; order?: number }) {
  const wait = order * TYPE_STAGGER_MS;
  const uid = useId().replace(/:/g, ""), { tree, p } = useGrown(place), inside = peopleIn(place.id), mine = isMine(place);
  const grew = grewAt(place), fresh = !mine && grew > 0 && grew > seenAt(place.id);
  const photo = useOrchid();
  const picture = useMemo(() => thumbOf(place, tree, p.print, secondInk(p)), [place.id, place.plant, tree, p.print, photo]);   // eslint-disable-line react-hooks/exhaustive-deps
  const about = [mine ? "yours" : place.sample ? place.about : "", mine && !grew ? "nothing kept yet" : ""].filter(Boolean).join(" · ");
  /* Under the window: the last thing kept, by its title, with when. Pressing it opens that page itself. */
  const last = keptOf(place).at(-1), kept = lastKeptAt(place), lastTitle = last ? firstWords(last.title || last.text || "", WINDOW_LAST_WORDS) : "";
  const wide = windowOf(place.shape).w ?? 100;   // a tall frame is drawn that much narrower, so the wall can pack them
  return (
    <div className={"win" + (mine ? " mine" : "") + (inside.length ? " lit" : "")} style={{ "--wide": wide / 100, "--glow": p.sky[0], ...(inside.length ? { "--light": blobTint(inside[0].p) } : {}) } as CSSProperties}>
      <button type="button" className="win-open" onClick={() => go({ name: "plant", id: place.id, peek: false })} aria-label={nameOf(place) + (inside.length ? ". someone is looking in" : "")}>
      <span className="pane">
      {/* The light the window throws on the wall: its own shape in its own colour, blurred, behind it. */}
      <svg className="halo" viewBox={`${(100 - wide) / 2} 0 ${wide} 100`} aria-hidden="true"><g fill={p.sky[0]}>{windowOf(place.shape).shape}</g></svg>
      <svg viewBox={`${(100 - wide) / 2} 0 ${wide} 100`} aria-hidden="true">
        <defs><clipPath id={uid + "c"}>{windowOf(place.shape).shape}</clipPath><Sky p={p} id={uid + "s"} /></defs>
        {/* The edge is roughened and feathered a little, so the opening reads as cut, not drawn. */}
        <g filter="url(#wedge)">
        <g clipPath={`url(#${uid}c)`}>
          <rect x={-10} y={-10} width={120} height={120} fill={`url(#${uid}s)`} />
          <image href={picture} x={0} y={0} width={100} height={100} />
          {/* Grain over the whole window, ground and plant alike: dark specks and light ones. */}
          <rect x={0} y={0} width={100} height={100} filter="url(#wgrain-d)" opacity={WALL_GRAIN_DARK} />
          <rect x={0} y={0} width={100} height={100} filter="url(#wgrain-l)" opacity={WALL_GRAIN_LIGHT} />
          {inside.slice(0, 3).map((who, i) => <g key={who.pid} className="who" style={{ transform: `translate(${30 + i * 18}px,${46 + i * 9}px) scale(.26)` }}><Blob i={who.p} small /></g>)}
        </g>
        </g>
      </svg>
      </span>
      <span className="who-name">{nameOf(place)}</span>
      </button>
      {about && <span className={"who-about" + (fresh ? " fresh" : "")}><Typed text={about} wait={wait} /></span>}
      {last && lastTitle && (last.url
        ? <a className={"who-added" + (fresh ? " fresh" : "")} href={last.url} target="_blank" rel="noopener noreferrer">{kept ? <span className="when"><Typed text={`kept ${ago(kept)}`} wait={wait + about.length * TYPE_MS_PER_CHAR} /></span> : null}<Typed text={lastTitle + " ↗"} wait={wait + (about.length + 12) * TYPE_MS_PER_CHAR} /></a>
        : <span className="who-added">{kept ? <span className="when"><Typed text={`kept ${ago(kept)}`} wait={wait + about.length * TYPE_MS_PER_CHAR} /></span> : null}<Typed text={lastTitle} wait={wait + (about.length + 12) * TYPE_MS_PER_CHAR} /></span>)}
    </div>
  );
}
/* The ring: the same windows, large, standing in a circle that turns. One is at the front at a time. Scrolling or dragging
   turns it, a window at the side comes round when pressed, and left alone it turns slowly by itself. The order is the
   wall's order; nothing is ranked. */
function Ring({ wall }: { wall: Place[] }) {
  const box = useRef<HTMLDivElement>(null), st = useRef({ a: 0, goal: null as number | null, idleAt: 0, touched: 0, dragged: false });
  const n = wall.length;
  useEffect(() => {
    const el = box.current!, still = matchMedia("(prefers-reduced-motion: reduce)").matches, S = st.current;
    let raf = 0, last = performance.now(), down: { x: number; a: number } | null = null, size = 1, slot = 1;
    const touch = () => { S.touched = performance.now(); S.idleAt = S.touched + RING_IDLE_MS; S.goal = null; };
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const items = el.querySelectorAll<HTMLElement>(".ring-item"), m = items.length; if (!m) return;
      if (S.goal !== null) { S.a += (S.goal - S.a) * Math.min(1, dt * 7); if (Math.abs(S.goal - S.a) < 0.002) { S.a = S.goal; S.goal = null; S.idleAt = t + RING_IDLE_MS; } }
      else if (!down && t > S.idleAt && !still) S.a += RING_DRIFT_PER_S * dt;
      else if (!down && t > S.touched + 140) S.a += (Math.round(S.a) - S.a) * Math.min(1, dt * 6);   // it comes to rest on one window
      const w = el.clientWidth, h = el.clientHeight; size = Math.min(h * RING_WINDOW_VH, w * RING_WINDOW_VW);
      /* Each window takes as much of the ring as it is wide, plus one gap, so every pair of neighbours stands the same
         distance apart whether the frames are wide or narrow. */
      const wide = Array.from(items, it => (it.querySelector("svg")?.clientWidth || size) + RING_GAP_PX);
      const sum = wide.reduce((x, y) => x + y, 0), round = Math.max(sum, RING_MIN_SLOTS * size * 0.8), R = round / (2 * Math.PI), turn = sum >= round ? 2 * Math.PI : sum / R + 0.6;
      const at: number[] = []; let run = 0; wide.forEach(v => { at.push((run + v / 2) / R); run += v; });
      slot = sum / m;
      const lo = Math.floor(S.a), k0 = ((lo % m) + m) % m, k1 = (k0 + 1) % m, gapTo = k1 ? at[k1] - at[k0] : at[0] + turn - at[k0], here = at[k0] + (S.a - lo) * gapTo;
      el.style.setProperty("--win", size + "px");
      const tilt = (RING_TILT_DEG * Math.PI) / 180;
      items.forEach((it, i) => {
        let d = (i - S.a) % m; if (d > m / 2) d -= m; if (d < -m / 2) d += m;
        let th = (at[i] - here) % turn; if (th > turn / 2) th -= turn; if (th < -turn / 2) th += turn;
        const far = Math.abs(th);
        /* The whole ring shows, its far side too: smaller, darker and softer the further back it stands. */
        const deep = (1 - Math.cos(th)) / 2;
        /* The ring tips about its middle; it is then moved so the front window stays where it was and only the far side rises. */
        it.style.transform = `translate(-50%, -50%) translateY(${-R * Math.sin(tilt)}px) translateZ(${-R * Math.cos(tilt)}px) rotateX(${-RING_TILT_DEG}deg) rotateY(${th}rad) translateZ(${R}px)`;
        it.style.filter = deep < 0.004 ? "none" : `brightness(${1 - (1 - RING_BACK_DIM) * Math.pow(deep, 0.6)}) blur(${(RING_BACK_BLUR_PX * deep).toFixed(2)}px)`;
        it.style.zIndex = String(Math.round(Math.cos(th) * 1000) + 1000);
        it.classList.toggle("back", far > 0.9);
        it.classList.toggle("front", Math.abs(d) < 0.5);
        it.dataset.d = String(d);
      });
    };
    raf = requestAnimationFrame(frame);
    const wheel = (e: WheelEvent) => { e.preventDefault(); S.a += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / RING_WHEEL_PX; touch(); };
    const pd = (e: PointerEvent) => { down = { x: e.clientX, a: S.a }; S.dragged = false; };
    const pm = (e: PointerEvent) => { if (!down) return; if (!(e.buttons & 1) && e.pointerType === "mouse") { down = null; return; } const dx = e.clientX - down.x; if (Math.abs(dx) > 6) S.dragged = true; if (S.dragged) { S.a = down.a - dx / slot; touch(); } };
    const pu = () => { down = null; };
    const key = (e: KeyboardEvent) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; S.goal = Math.round(S.a) + (e.key === "ArrowRight" ? 1 : -1); S.touched = performance.now(); S.idleAt = S.touched + RING_IDLE_MS * 2; };
    el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("pointerdown", pd); addEventListener("pointermove", pm); addEventListener("pointerup", pu); addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); el.removeEventListener("wheel", wheel); el.removeEventListener("pointerdown", pd); removeEventListener("pointermove", pm); removeEventListener("pointerup", pu); removeEventListener("keydown", key); };
  }, []);
  /* A press on a window at the side brings it round; a press on the one at the front opens it. A drag opens nothing. */
  const press = (e: React.MouseEvent<HTMLDivElement>) => {
    const S = st.current, d = Number(e.currentTarget.dataset.d ?? 0);
    if (S.dragged) { e.stopPropagation(); e.preventDefault(); S.dragged = false; return; }
    if (Math.abs(d) >= 0.5) { e.stopPropagation(); e.preventDefault(); S.goal = S.a + d; S.touched = performance.now(); S.idleAt = S.touched + RING_IDLE_MS * 2; }
  };
  return (
    <div className="ring" ref={box} style={{ perspective: RING_PERSPECTIVE_PX }}>
      {wall.map(pl => <div key={pl.id} className="ring-item" onClickCapture={press}><WindowOn place={pl} /></div>)}
      {n > 1 && <p className="ring-tip">scroll or drag to turn</p>}
    </div>
  );
}
function Garden() {
  usePlaces(); useFriends();
  useEffect(() => { iAmAt("windows", 0, 0, true); }, []);
  /* Ages are read off the clock, so the wall is looked at again every minute. */
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 60000); return () => clearInterval(t); }, []);
  /* Your wall: your own plant first, then the ones you have added, with whatever grew last nearest the front. Everyone
     else is in the leaves and on the map. Nothing is ordered by how much it is looked at. */
  const all = allPlaces(), added = all.filter(p => !isMine(p) && isFriend(p.id)).sort((a, b) => grewAt(b) - grewAt(a));
  const wall = [...all.filter(isMine), ...added];
  /* The ring is put away for now (Lilith, 11 December 2026): the wall is the only view. The ring is still there behind
     ?view=ring in the address, so it can come back. */
  const view: "ring" | "wall" = useMemo(() => new URLSearchParams(location.search).get("view") === "ring" ? "ring" : "wall", []);
  return (
    <main className={"garden" + (view === "ring" ? " ringed" : "")}>
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden="true"><defs>
        <filter id="wgrain-d" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency={WALL_GRAIN_FREQ} numOctaves={2} seed={3} /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -1.75" /></filter>
        <filter id="wgrain-l" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency={WALL_GRAIN_FREQ} numOctaves={2} seed={11} /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.4 0 0 0 -1.75" /></filter>
        <filter id="wedge" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency={WINDOW_EDGE_FREQ} numOctaves={2} seed={7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={WINDOW_EDGE_ROUGH} xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation={WINDOW_EDGE_SOFT} result="b" />
          <feComponentTransfer in="b" result="a"><feFuncA type="linear" slope={1.6} intercept={-0.3} /></feComponentTransfer>
          <feComposite in="d" in2="a" operator="in" />
        </filter>
      </defs></svg>
      {view === "ring" ? <Ring wall={wall} /> : <Rows wall={wall} />}
      {!added.length && <p className="empty">nobody is on your wall yet. find people in the leaves or on the map, and add them from their plant.</p>}
    </main>
  );
}

/* ---------- One plant, up close ---------- */
const HALF = 520;   // other people's places on the stage are sent in this measure: 1 is this many drawing units from the plant's foot
type Fit = { w: number; h: number; k: number; ox: number; oy: number; tilt: number };
let ruler: CanvasRenderingContext2D | null = null;
function widthOf(text: string) {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.length * 8;
  ruler.font = LABEL_FONT;
  return ruler.measureText(text).width;
}
/** How large the plant can be drawn so that it, and the words at the ends of its twigs, fit the stage. */
function fit(w: number, h: number, tree: Tree, words: string[], foot: number, st: Stand, roomy = false): Fit {
  let room = PLANT_LABEL_GAP_PX + 20 + Math.min(PLANT_LABEL_ROOM_PX, Math.max(0, ...words.map(widthOf)));
  const sp = span(tree, st.tilt);
  const k = Math.max(0.28, Math.min(PLANT_MAX_SCALE, (h - 16 - foot) / sp.up, (w - 2 * room) / (sp.left + sp.right)));
  if (tree.photo) {
    /* An orchid's page is a close view: the photograph fills the page's height. */
    const [bx, by, bw] = tree.photo.box, low = 0; room = roomy ? Math.max(tree.photo.room ?? 0, PLANT_LABEL_GAP_PX + 20 + Math.min(PLANT_SCROLL_LABEL_PX, Math.max(0, ...words.map(widthOf)))) : Math.min(tree.photo.room ?? room, w * 0.16);   /* a page that scrolls has room for every label in full */   // no ground: the photograph's foot is the bottom of the page
    const kz = Math.max(0.28, Math.min(PLANT_MAX_SCALE, (h - ORCHID_ZOOM_MARGIN_PX - low) / -by, (w - 2 * room) / bw)) * tree.photo.size;   // a young plant is small on its page
    const lo2 = -bx * kz + room, hi2 = w - (bx + bw) * kz - room;
    return { w, h, k: kz, ox: lo2 <= hi2 ? Math.min(hi2, Math.max(lo2, w * st.at - (bx + bw / 2) * kz)) : (lo2 + hi2) / 2, oy: h - low, tilt: 0 };
  }
  /* It stands where its layout says, moved in only as far as its words need. */
  const lo = sp.left * k + room, hi = w - sp.right * k - room;
  return { w, h, k, ox: lo <= hi ? Math.min(hi, Math.max(lo, w * st.at)) : (lo + hi) / 2, oy: h - foot, tilt: st.tilt };
}

function PlantView({ place, peek }: { place: Place; peek: boolean }) {
  const s = usePlaces(), mine = isMine(place), stage = useRef<HTMLDivElement>(null);
  const { tree, twigs, p } = useGrown(place), now = Date.now();
  /* What had grown since your last look stays marked as new for as long as you are looking. */
  const before = useRef(seenAt(place.id));
  useEffect(() => { markSeen(place.id); iAmAt(place.id, 0.46, -0.1, true); }, [place.id]);   // you arrive by the foot of the plant, clear of its words
  const [open, setOpen_] = useState<{ id: string; x: number; y: number; side: number; hid: number[] } | null>(null), timer = useRef(0);
  const thing = open ? twigs.find(t => t.id === open.id) ?? null : null;
  /** Opens a passage's inset beside its label, in whichever of a few places covers least: not the other labels, not its
      own flower, not the page's heading or the buttons at its foot. A label it still covers is put away while it is open. */
  const show = (t: Thing, side: number, el: Element) => {
    clearTimeout(timer.current);
    const r = (el.querySelector(".bar") ?? el).getBoundingClientRect(), gap = PLANT_SLIP_GAP_PX, tag = 18;
    const wide = Math.min(PLANT_SLIP_W_PX, innerWidth - 28), held = imageOf(t), shot = held ? null : shotOf(t.url);
    const tall = tag + PLANT_SLIP_EXTRA_PX + Math.ceil((t.text ?? t.title ?? "").length / PLANT_SLIP_LINE_CHARS) * 21 + (held ? wide * Math.min(held.aspect, KEEP_IMAGE_TALLEST) + 8 : 0);
    const lo = 76, hi = innerHeight - (mine && !peek ? 70 : 14);
    type Box = { l: number; t: number; r: number; b: number };
    const over = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    const others: { i: number; box: Box }[] = [];
    stage.current?.querySelectorAll(".lab").forEach((b, i) => { if (b !== el) { const q = (b.querySelector(".bar") ?? b).getBoundingClientRect(); others.push({ i, box: { l: q.left - 4, t: q.top - 4, r: q.right + 4, b: q.bottom + 4 } }); } });
    const tw = tree.twigs[twigs.indexOf(t)], sb = stage.current?.getBoundingClientRect(), fw = shot ? PLANT_PIC_PX / 2 + 6 : 0, fh = fw * PLANT_SHOT_ASPECT;
    const root = tw && lay && sb ? (() => { const q = spin(tw.root, lay.tilt); return { x: sb.left + lay.ox + q[0] * lay.k, y: sb.top + lay.oy + q[1] * lay.k }; })() : null;
    const flower: Box | null = root ? { l: root.x - fw, t: root.y - fh, r: root.x + fw, b: root.y + fh } : null;
    const own: Box = { l: r.left - 2, t: r.top - 2, r: r.right + 2, b: r.bottom + 2 };
    /* Below the label, above it, out to its far side, and in to its near side. */
    const tries = [
      { x: side > 0 ? r.left : r.right - wide, y: r.bottom + gap + tag },
      { x: side > 0 ? r.left : r.right - wide, y: r.top - gap - tall + tag },
      { x: side > 0 ? r.right + gap : r.left - gap - wide, y: r.top + tag },
      { x: side > 0 ? r.left - gap - wide : r.right + gap, y: r.top + tag },
    ];
    let best = { x: 0, y: 0, cost: Infinity };
    tries.forEach((c, n) => {
      const x = clamp(c.x, 14, innerWidth - 14 - wide), y = clamp(c.y, lo + tag, Math.max(lo + tag, hi - tall + tag));
      const box: Box = { l: x, t: y - tag, r: x + wide, b: y - tag + tall };
      const cost = others.reduce((sum, o) => sum + over(box, o.box) * 3, 0) + (flower ? over(box, flower) * 2 : 0) + over(box, own) * 6 + (Math.abs(x - c.x) + Math.abs(y - c.y)) * 20 + n * 400;
      if (cost < best.cost) best = { x, y, cost };
    });
    const at: Box = { l: best.x, t: best.y - tag, r: best.x + wide, b: best.y - tag + tall };
    setOpen_({ id: t.id, side, x: side > 0 ? best.x : best.x + wide, y: best.y, hid: others.filter(o => over(at, o.box) > 0).map(o => o.i) });
  };
  const hideSoon = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen_(null), PLANT_SLIP_LINGER_MS); };
  useEffect(() => () => clearTimeout(timer.current), []);

  /* The picture. The drawing loop below runs for as long as this plant is on screen; what it draws is read from `live`,
     so a new twig, a hover or a change of colours shows on the next frame without the loop starting again. */
  /* For comparing the ways of setting the words: ?labels=crisp, ?labels=ink or ?labels=text in the address overrides the config. */
  const asked = new URLSearchParams(location.search).get("labels"), set = asked === "ink" || asked === "text" || asked === "crisp" ? asked : PLANT_LABELS, printed = set !== "crisp", plain = set === "text";
  const words = twigs.map(t => label(t, !!place.sample)), foot = mine && !peek ? 104 : 58;
  const labels: Label[] = twigs.map((t, i) => ({ text: words[i], wear: (freshness(t, now) - PLANT_FADE_MIN) / (1 - PLANT_FADE_MIN), fresh: (t.at ?? 0) > before.current, on: open?.id === t.id }));
  const stand = useMemo(() => compose(hash(place.id), place.plant), [place.id, place.plant]);
  const live = useRef({ tree, labels, hid: [] as number[], ink: p.print, ink2: secondInk(p), seed: hash(place.id), foot, stand, stale: true, big: false });
  live.current = { tree, labels, hid: open?.hid ?? [], ink: p.print, ink2: secondInk(p), seed: hash(place.id), foot, stand, stale: true, big: live.current.big };
  const [lay, setLay] = useState<Fit | null>(null), refit = useRef<() => void>(() => {});
  /* A grown plant's page is larger than the screen: you scroll or drag to see the rest of it. */
  /* ?zoom=N in the address overrides how close the page is (for framing pictures of it, as ?tex and ?labels do for the print). */
  const askedZoom = Number(new URLSearchParams(location.search).get("zoom")) || 0;
  const zoom = tree.photo && !peek ? (askedZoom >= 1 && askedZoom <= 4 ? askedZoom : PLANT_SCROLL_ZOOM) : 1, big = zoom > 1.02;
  const pan = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; l: number; t: number; moved: boolean } | null>(null);
  live.current.big = big;
  useEffect(() => {
    const box = stage.current!, cv = document.createElement("canvas"), plate = document.createElement("canvas"), pctx = plate.getContext("2d")!;
    cv.className = "print"; cv.setAttribute("aria-hidden", "true"); box.prepend(cv);
    const ink = new Ink(cv), still = matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now();
    let raf = 0, f: Fit | null = null, dpr = 1, inked = "";
    const size = () => {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
      dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(PLANT_SCROLL_MAX_PX / (w * h)));
      cv.width = plate.width = Math.round(w * dpr); cv.height = plate.height = Math.round(h * dpr);
      const L = live.current;
      f = fit(w, h, L.tree, L.labels.map(l => l.text), L.foot, L.stand, L.big); L.stale = true;
      setLay(f);
    };
    refit.current = size;
    const watch = new ResizeObserver(size); watch.observe(box); size();
    const frame = (at: number) => {
      raf = requestAnimationFrame(frame);
      if (!f) return;
      const L = live.current, end = grownAt(L.tree, L.labels.map(l => l.fresh)), g = still ? end : ((at - t0) / PLANT_GROW_MS) * 1.25;
      const fresh = g < end + 0.05 || L.stale, moving = !still && PRINT_WIND > 0;
      if (fresh) { paint(pctx, L.tree, { ...f, dpr, g: Math.min(g, end), seed: L.seed, labels: L.labels.map((l, i) => (L.hid.includes(i) ? { ...l, text: "", on: false } : printed ? { ...l, bar: true, plain } : { ...l, text: "", on: false })) }); ink.load(plate); L.stale = false; }
      if (!fresh && !moving && inked === L.ink + L.ink2) return;   /* nothing has changed, so the picture stands */
      inked = L.ink + L.ink2;
      ink.print({ ink: L.ink, ink2: L.tree.photo ? L.ink2 : undefined, leaf: Math.max(PRINT_LEAF * f.k, PRINT_LEAF_MIN_PX) * dpr, wind: still ? 0 : PRINT_WIND * f.k * dpr, ground: f.oy * dpr, time: at / 1000, seed: L.seed, dpr, texture: textureOf(L.tree, L.seed) });
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); ink.end(); cv.remove(); };
  }, []);
  const shape = words.join("|") + foot;
  useEffect(() => { refit.current(); }, [tree, shape, big]);
  /* Where the page opens. */
  const placed = useRef("");
  useEffect(() => {
    const el = pan.current, key = place.id + big; if (!el || !lay || placed.current === key || lay.w < el.clientWidth * (big ? 1.02 : 0)) return;
    placed.current = key;
    const mid = tree.photo ? lay.ox + (tree.photo.box[0] + tree.photo.box[2] / 2) * lay.k : lay.ox;
    el.scrollLeft = mid - el.clientWidth / 2;
    /* It opens on the middle of the plant, where its flowers and labels are, not on a bare trunk. */
    el.scrollTop = tree.photo ? lay.oy + (tree.photo.box[1] + tree.photo.box[3] * (1 - tree.photo.rise * 0.55)) * lay.k - el.clientHeight / 2 : el.scrollHeight;
  }, [lay, big, place.id]);
  useEffect(() => whenPhoto(() => { live.current.stale = true; }), []);

  /** A pointer's place on the stage, in the measure other people are told in. */
  const toStage = (e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return lay ? { x: (e.clientX - r.left - lay.ox) / lay.k / HALF, y: (e.clientY - r.top - lay.oy) / lay.k / HALF } : { x: 0, y: 0 };
  };
  return (
    <main className={"place" + (peek ? " peek" : "") + (big ? " close" : "")} style={{ background: p.stops ? `linear-gradient(${p.stops.map(([at, c]) => `${c} ${at * 100}%`).join(", ")})` : `linear-gradient(${p.sky[0]}, ${p.sky[1]})`, color: p.print, "--ink": p.print, "--paper": p.sky[1] } as CSSProperties}>
      <header>
        {mine && !peek
          ? <input className="name" value={place.name} placeholder="name your plant" maxLength={28} onChange={e => rename(e.target.value)} aria-label="the name of your plant" />
          : <h1 className="name">{nameOf(place)}</h1>}
        <p className="about">{mine
          ? (s.open ? "your window is open: other people can look in" : "your window is closed: only you can see this")
          : place.sample ? `a sample · ${place.about} · every twig is real and links to where it is from` : "grown from what they kept while reading"}</p>
        {!mine && !peek && <WallButton place={place} />}
      </header>
      <div className={"pan" + (big ? " big" : "")} ref={pan} onScroll={() => { if (open) setOpen_(null); }}
        onPointerDown={e => { if (big && e.pointerType === "mouse" && !(e.target as Element).closest(".lab")) drag.current = { x: e.clientX, y: e.clientY, l: pan.current!.scrollLeft, t: pan.current!.scrollTop, moved: false }; }}
        onPointerMove={e => { const d = drag.current; if (!d || !pan.current) return; if (!(e.buttons & 1)) { drag.current = null; return; } pan.current.scrollLeft = d.l - (e.clientX - d.x); pan.current.scrollTop = d.t - (e.clientY - d.y); }}
        onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}>
      <div className="stage" ref={stage} style={big ? { width: `${zoom * 100}%`, height: `${zoom * 100}%` } : undefined}
        onPointerMove={e => { const at = toStage(e); iAmAt(place.id, at.x, at.y); }}
        onPointerDown={e => { const at = toStage(e); iAmAt(place.id, at.x, at.y, true); if (!(e.target as Element).closest(".lab")) setOpen_(null); }}>
        {lay && tree.twigs.map((tw, i) => {
          const t = twigs[i]; if (!t) return null;
          const at = labelAt(tw, lay);
          /* Grafts: what other people kept from the page this branch is from hangs from the branch's words, each in
             its keeper's own colours with their blob. Click one and you are in their plant. */
          const also = alsoKept(place, t).slice(0, PLANT_GRAFTS_MAX), room = tw.side > 0 ? lay.w - at.x - 10 : at.x - 10;
          const drop = also.length ? (wrapLabel(words[i].toUpperCase(), columnOf(room - PLANT_BAR_PAD_PX * 2), widthOf).length * PLANT_LABEL_PX * 1.5) / 2 + PLANT_GRAFT_GAP_PX : 0, bb = BLOB_RADIUS * 1.28;
          return (<Fragment key={t.id}>
            {also.length > 0 && !open?.hid.includes(i) && (
              <div className={"grafts" + (tw.side < 0 ? " left" : "")} style={tw.side > 0 ? { left: at.x, top: at.y + drop } : { right: lay.w - at.x, top: at.y + drop }}>
                {also.map(o => { const q = paletteOf(o.place.palette), who = isMine(o.place) ? "you" : nameOf(o.place); return (
                  <button key={o.place.id} type="button" className="graft" style={{ "--ink": q.print, "--paper": q.sky[1] } as CSSProperties}
                    title={`${who} kept this from the same page`} aria-label={`${who} kept this from the same page: ${o.thing.text ?? ""}. open ${who === "you" ? "your" : "their"} plant`}
                    onClick={() => { location.hash = `/p/${o.place.id}${peek ? "/peek" : ""}`; }}>
                    <svg viewBox={`${-bb} ${-bb} ${bb * 2} ${bb * 2}`} width={PLANT_GRAFT_BLOB_PX} height={PLANT_GRAFT_BLOB_PX} aria-hidden="true"><g transform={`translate(0 ${BLOB_RADIUS * 0.9})`}><Blob i={blobFor(o.place.id)} small /></g></svg>
                    <span className="bar">{label(o.thing, !!o.place.sample)}</span>
                  </button>); })}
              </div>
            )}
            <button type="button" className={"lab" + (tw.side < 0 ? " left" : "")} style={tw.side > 0 ? { left: at.x, top: at.y, maxWidth: columnOf(lay.w - at.x - 10) + 56 } : { right: lay.w - at.x, top: at.y, maxWidth: columnOf(at.x - 10) + 56 }}
              onPointerEnter={e => { if (e.pointerType === "mouse") show(t, tw.side, e.currentTarget); }}
              onPointerLeave={e => { if (e.pointerType === "mouse") hideSoon(); }}
              onFocus={e => show(t, tw.side, e.currentTarget)}
              onClick={e => {
                if (!coarse && t.url) window.open(t.url, "_blank", "noopener,noreferrer");
                else if (open?.id === t.id) setOpen_(null); else show(t, tw.side, e.currentTarget);
              }}><span className={"bar" + (printed ? " printed" : "") + (open?.hid.includes(i) ? " away" : "") + (open?.id === t.id ? " on" : "") + (labels[i].fresh ? " fresh" : "")} style={{ opacity: 0.6 + 0.4 * labels[i].wear, animationDelay: `${Math.round(((tw.born + 0.17) / 1.25) * PLANT_GROW_MS)}ms` }}>{words[i]}</span></button>
          </Fragment>);
        })}
        {lay && (
          <svg className="people" viewBox={`0 0 ${lay.w} ${lay.h}`} aria-hidden="true">
            {peopleIn(place.id).map(who => (
              <g key={who.pid} className="who" style={{ transform: `translate(${clamp(lay.ox + who.x * HALF * lay.k, 36, lay.w - 36)}px,${clamp(lay.oy + who.y * HALF * lay.k, 60, lay.h - 6)}px) scale(${clamp(lay.k, 0.6, 1)})` }}><Blob i={who.p} /></g>
            ))}
          </svg>
        )}
      </div>
      </div>
      {big && <p className="pan-tip">scroll or drag to see the rest</p>}

      {thing && open && (() => {
        /* The passage opens as an inset beside its label, tied by a line to a tiny picture of the page it is from. The
           picture sits where the passage's twig leaves the plant, printed in the plant's two inks like the plant itself. */
        const wide = Math.min(PLANT_SLIP_W_PX, innerWidth - 28), left = open.side < 0 ? clamp(open.x, wide + 14, innerWidth - 14) : clamp(open.x, 14, innerWidth - 14 - wide);
        /* An image kept from a page is shown whole in the inset, printed the same way; it takes the place of the page's picture. */
        const held = imageOf(thing), shot = held ? null : shotOf(thing.url), tw = tree.twigs[twigs.indexOf(thing)], box = stage.current?.getBoundingClientRect();
        const root = tw && lay && box ? (() => { const r = spin(tw.root, lay.tilt); return { x: box.left + lay.ox + r[0] * lay.k, y: box.top + lay.oy + r[1] * lay.k }; })() : null;
        const hw = shot ? PLANT_PIC_PX / 2 : 0, hh = hw * PLANT_SHOT_ASPECT;
        return (<>
          {root && (
            <svg className="lead" aria-hidden="true">
              <line x1={root.x + (left > root.x ? hw : -hw)} y1={root.y + (open.y > root.y ? hh : -hh)} x2={left} y2={open.y} />
            </svg>
          )}
          {root && shot && (
            <div className="pic" style={{ left: root.x - hw, top: root.y - hh, width: hw * 2 }}>
              <Riso src={shot} ink={p.print} second={secondInk(p)} paper={p.sky[1]} screen={PLANT_PIC_SCREEN_PX} alt={`the page this is from${thing.title ? `: ${thing.title}` : ""}`} />
            </div>
          )}
          <aside className={"slip" + (open.side < 0 ? " left" : "")} style={{ left, top: open.y }}
            onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={e => { if (e.pointerType === "mouse") hideSoon(); }}
            data-keep-title={thing.title ?? ""} data-keep-url={thing.url ?? ""} data-keep-site={thing.site ?? ""} data-keep-from={mine ? "" : nameOf(place)}>
            <div className="frame bare">
              {thing.site && <span className="tag">{thing.site}</span>}
            </div>
            <p className="site">{[thing.at ? `kept ${ago(thing.at)}` : "", thing.from ? `first kept by ${thing.from}` : ""].filter(Boolean).join(" · ")}</p>
            {held && <div className="held"><Riso src={held.src} ink={p.print} second={secondInk(p)} paper={p.sky[1]} aspect={Math.min(held.aspect, KEEP_IMAGE_TALLEST)} alt={`an image kept from ${thing.title || thing.site || "a page"}`} /></div>}
            {thing.text
              ? <blockquote><span className="bar" data-keepable>{thing.text}</span></blockquote>
              : <blockquote className="named"><span className="bar">{thing.title || thing.site || thing.url}</span></blockquote>}
            <div className="row">
              {thing.url && <a href={thing.url} target="_blank" rel="noopener noreferrer">open the page ↗</a>}
              {!mine && <button type="button" onClick={() => keep({ kind: thing.text ? undefined : "link", text: thing.text ?? "", title: thing.title, url: thing.url, site: thing.site, from: nameOf(place) })}>keep it</button>}
              {mine && !peek && <button type="button" onClick={() => { removeThing(thing.id); setOpen_(null); }}>prune</button>}
            </div>
          </aside>
        </>);
      })()}

      {mine && !peek && (
        <footer>
          {!twigs.length && <p className="tip">highlight words on any page you are reading, and your plant grows a twig that holds them. right-click a page to keep the page itself; rest on an image to keep the image</p>}
          <button type="button" onClick={nextPlant}>shape: {PLANTS[plantNo(place.plant)]}</button>
          <button type="button" onClick={nextWindow}>window: {windowOf(place.shape).name}</button>
          <button type="button" onClick={nextColours}>colours: {p.name}</button>
          <button type="button" className={s.open ? "on" : ""} onClick={() => setOpen(!s.open)}>{s.open ? "close my window" : "open my window"}</button>
        </footer>
      )}
      {peek && <button type="button" className="shut" aria-label="close" onClick={() => parent.postMessage({ type: "encounter-near:close" }, "*")}>×</button>}
    </main>
  );
}

/* ---------- Highlight to keep ----------
   Select words inside anything marked data-keepable and a small button appears by them. Pressing it keeps the passage
   on your plant, with where it is from. The extension does the same on any web page. */
function KeepBubble() {
  const [at, setAt] = useState<{ x: number; y: number; text: string; el: HTMLElement } | null>(null);
  useEffect(() => {
    const look = () => {
      const sel = getSelection(), text = sel?.toString().replace(/\s+/g, " ").trim() ?? "";
      const node = sel?.anchorNode, el = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>("[data-keepable]");
      if (!sel || sel.isCollapsed || !el || text.length < KEEP_MIN_CHARS) { setAt(null); return; }
      const r = sel.getRangeAt(0).getBoundingClientRect();
      setAt({ x: clamp(r.left + r.width / 2, 60, innerWidth - 60), y: coarse ? r.bottom : r.top, text, el });
    };
    document.addEventListener("selectionchange", look);
    return () => document.removeEventListener("selectionchange", look);
  }, []);
  if (!at) return null;
  const from = at.el.closest<HTMLElement>("[data-keep-title]");
  return (
    <button type="button" className={"keep-bubble" + (coarse ? " below" : "")} style={{ left: at.x, top: at.y }}
      onPointerDown={e => {
        e.preventDefault();
        keep({ text: at.text, title: from?.dataset.keepTitle || undefined, url: from?.dataset.keepUrl || undefined, site: from?.dataset.keepSite || undefined, from: from?.dataset.keepFrom || undefined });
        getSelection()?.removeAllRanges(); setAt(null);
      }}>add to my plant</button>
  );
}

/* ---------- The whole thing ---------- */
export function App() {
  const s = usePlaces(), [at, setView] = useState<View>(readView);
  const view: View = at.name === "mine" ? { name: "plant", id: s.mine.id, peek: false } : at;
  useEffect(() => { const f = () => setView(readView()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  if (view.name === "sync") return null;
  const place = view.name === "plant" ? placeById(view.id) : null, peek = view.name === "plant" && view.peek;
  return (
    <div className={"app v-" + view.name} style={place ? { color: paletteOf(place.palette).print } : undefined}>
      {!peek && (
        <nav>
          <button type="button" className="mark" onClick={goHome}>encounter</button>
          <span className="nav-right">
            <a className="home" href={inExtension ? CATALOG_URL : "./catalog.html"} target={inExtension ? "_blank" : undefined} rel="noreferrer">catalog</a>
            {!inExtension && <a className="home ext" href={EXTENSION_URL} target="_blank" rel="noreferrer">get the extension</a>}
            <button type="button" className={"home" + (place && isMine(place) ? " on" : "")} onClick={() => go({ name: "plant", id: s.mine.id, peek: false })}>my plant</button>
          </span>
        </nav>
      )}
      {view.name === "garden" && <Home wall={<Garden />} />}
      {view.name === "plant" && (place
        ? <PlantView key={place.id} place={place} peek={peek} />
        : <main className="garden"><p className="lede">{peek && !s.online ? "looking in…" : "that window isn't open any more."}</p></main>)}
      <BlobDefs />
      <KeepBubble />
      {s.toast && <div className="toast" role="status">{s.toast}</div>}
      <div className="grain" aria-hidden="true" />
    </div>
  );
}
