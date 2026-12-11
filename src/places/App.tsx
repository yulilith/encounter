/* The garden. Each person grows one plant from what they keep while reading: every kept passage is a branch, and the
   branch ends in the passage's own first words, so you can read what a plant holds before you touch it. There are two
   ways to look:
     the garden  a wall of windows, a plant in each (this is the extension's new tab page)
     a plant     one plant up close, with its branches labelled; in your own you choose the plant, window and colours
   Other people are soft blobs (blob.ts). The same page, with "/peek" at the end of the address, is what opens over a
   web page when you hold your pointer on someone's blob there (src/extension/near.ts). With "#/sync" it shows nothing:
   the extension loads it out of sight after a highlight, so the passage reaches your plant. */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  KEEP_MIN_CHARS, PLANT_FADE_DAYS, PLANT_FADE_MIN, PLANT_GROW_MS, PLANT_LABEL_CHARS, PLANT_LABEL_GAP_PX, PLANT_LABEL_WORDS, PLANT_LABEL_ROOM_PX, COMPOSE_THUMB_SPREAD, COMPOSE_THUMB_ZOOM, COMPOSE_THUMB_SINK, ORCHID_ZOOM_MARGIN_PX, PRINT_TEXTURE, PRINT_TEXTURES, PRINT_TEXTURE_VARY, ORCHID_THUMB_FILL, PLANT_MAX_SCALE,
  PLANT_LABELS, PLANT_SHOT_ASPECT, PLANT_SLIP_GAP_PX, PLANT_SLIP_EXTRA_PX, PLANT_SLIP_LINE_CHARS, PLANT_SLIP_LINGER_MS, PLANT_SLIP_W_PX, PLANT_FRAME_PX, PRINT_LEAF, PRINT_LEAF_MIN_PX, PRINT_THUMB_PX, PRINT_WIND,
} from "../config";
import { Ink } from "./ink";
import { isFriend, useFriends } from "./friends";
import { addedOf, goHome, Home, WallButton } from "./home";
import { columnOf } from "./label";
import { Riso } from "./Riso";
import { shotOf } from "./shots";
import { Blob, BlobDefs, blobTint, paletteOf, windowOf, type Palette } from "./kit";
import { compose, span, spin, photosReady, whenPhoto, LABEL_FONT, PLANTS, grow, grownAt, labelAt, paint, plantNo, type Label, type Tree, type Stand } from "./plant";
import {
  ago, allPlaces, grewAt, hash, iAmAt, isMine, keep, keptOf, markSeen, nameOf, nextColours, nextPlant, nextWindow, peopleIn, placeById, removeThing, rename,
  seenAt, setOpen, usePlaces, type Place, type Thing,
} from "./store";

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
function thumbOf(place: Place, tree: Tree, ink: string) {
  const key = `27|${TEXTURE}|${photosReady()}|${place.id}|${place.plant}|${tree.twigs.length}|${ink}`, had = thumbs.get(key);
  if (had) return had;
  const T = PRINT_THUMB_PX, seed = hash(place.id), st = compose(seed, place.plant);
  const off = (st.at - 0.5) * COMPOSE_THUMB_SPREAD, tilt = tree.photo ? 0 : st.tilt * COMPOSE_THUMB_SPREAD * 0.8, sp = span(tree, tilt);
  let k = (T * (COMPOSE_THUMB_ZOOM[0] + st.zoom * (COMPOSE_THUMB_ZOOM[1] - COMPOSE_THUMB_ZOOM[0]))) / Math.max(sp.up, 300);
  let ox = T * (0.5 + off), oy = T * (0.86 + st.sink * COMPOSE_THUMB_SINK);
  /* An orchid's window is a close view of its flowers, a little off to one side. */
  if (tree.photo) { const [bx, by, bw, bh] = tree.photo.box, v = tree.photo.view, { size, rise } = tree.photo, vy = rise >= 1 ? v[1] : Math.min(1 - rise / 2, v[1] + (1 - v[1]) * (1 - size) * 0.9);   // a young plant: the window looks at the part that has grown
    k = (T * ORCHID_THUMB_FILL * v[2] * Math.max(size, 0.62)) / bw; ox = T * (0.5 + off * 0.3) - (bx + bw * v[0]) * k; oy = T * 0.5 - (by + bh * vy) * k; }
  if (!thumbInk?.alive) { const c = document.createElement("canvas"); c.width = c.height = T; thumbInk = new Ink(c); }
  const plate = document.createElement("canvas"); plate.width = plate.height = T;
  paint(plate.getContext("2d")!, tree, { w: T, h: T, dpr: 1, k, ox, oy, tilt, g: 99, seed, bare: true });
  thumbInk.load(plate);
  thumbInk.print({ ink, leaf: Math.max(PRINT_LEAF * k, PRINT_LEAF_MIN_PX), wind: 0, ground: oy, time: 0, seed, dpr: 1, texture: textureOf(tree, seed) });
  const url = thumbInk.canvas.toDataURL();
  thumbs.set(key, url);
  return url;
}

/* ---------- The garden: a wall of windows ---------- */
export function WindowOn({ place }: { place: Place }) {
  const uid = useId().replace(/:/g, ""), { tree, p } = useGrown(place), inside = peopleIn(place.id), mine = isMine(place);
  const grew = grewAt(place), fresh = !mine && grew > 0 && grew > seenAt(place.id);
  const photo = useOrchid();
  const picture = useMemo(() => thumbOf(place, tree, p.print), [place.id, place.plant, tree, p.print, photo]);   // eslint-disable-line react-hooks/exhaustive-deps
  const about = [mine ? "yours" : place.sample ? `sample · ${place.about}` : "", grew ? `grew ${ago(grew)}` : !place.sample ? "nothing kept yet" : ""].filter(Boolean).join(" · ");
  const added = addedOf(place);   // what they added last, in its own first words
  return (
    <button type="button" className={"win" + (mine ? " mine" : "") + (inside.length ? " lit" : "")} style={inside.length ? { "--light": blobTint(inside[0].p) } as CSSProperties : undefined}
      onClick={() => go({ name: "plant", id: place.id, peek: false })} aria-label={nameOf(place) + (inside.length ? ". someone is looking in" : "")}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><clipPath id={uid + "c"}>{windowOf(place.shape).shape}</clipPath><Sky p={p} id={uid + "s"} /></defs>
        <g clipPath={`url(#${uid}c)`}>
          <rect x={-10} y={-10} width={120} height={120} fill={`url(#${uid}s)`} />
          <image href={picture} x={0} y={0} width={100} height={100} />
          {inside.slice(0, 3).map((who, i) => <g key={who.pid} className="who" style={{ transform: `translate(${30 + i * 18}px,${46 + i * 9}px) scale(.26)` }}><Blob i={who.p} /></g>)}
        </g>
      </svg>
      <span className="who-name">{nameOf(place)}</span>
      <span className={"who-about" + (fresh ? " fresh" : "")}>{about}</span>
      {added && <span className="who-added">{added}</span>}
    </button>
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
  return (
    <main className="garden">
      <p className="lede">your wall: your plant, and the ones you have added. look in through a window.</p>
      <div className="grid">{wall.map(pl => <WindowOn key={pl.id} place={pl} />)}</div>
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
function fit(w: number, h: number, tree: Tree, words: string[], foot: number, st: Stand): Fit {
  let room = PLANT_LABEL_GAP_PX + 20 + Math.min(PLANT_LABEL_ROOM_PX, Math.max(0, ...words.map(widthOf)));
  const sp = span(tree, st.tilt);
  const k = Math.max(0.28, Math.min(PLANT_MAX_SCALE, (h - 16 - foot) / sp.up, (w - 2 * room) / (sp.left + sp.right)));
  if (tree.photo) {
    /* An orchid's page is a close view: the photograph fills the page's height. */
    const [bx, by, bw] = tree.photo.box, low = 0; room = Math.min(tree.photo.room ?? room, w * 0.16);   // no ground: the photograph's foot is the bottom of the page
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
    const wide = Math.min(PLANT_SLIP_W_PX, innerWidth - 28), shot = shotOf(t.url);
    const tall = tag + (shot ? wide * PLANT_SHOT_ASPECT : 0) + PLANT_SLIP_EXTRA_PX + Math.ceil((t.text ?? "").length / PLANT_SLIP_LINE_CHARS) * 21;
    const lo = 76, hi = innerHeight - (mine && !peek ? 70 : 14);
    type Box = { l: number; t: number; r: number; b: number };
    const over = (a: Box, b: Box) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    const others: { i: number; box: Box }[] = [];
    stage.current?.querySelectorAll(".lab").forEach((b, i) => { if (b !== el) { const q = (b.querySelector(".bar") ?? b).getBoundingClientRect(); others.push({ i, box: { l: q.left - 4, t: q.top - 4, r: q.right + 4, b: q.bottom + 4 } }); } });
    const tw = tree.twigs[twigs.indexOf(t)], sb = stage.current?.getBoundingClientRect(), f = PLANT_FRAME_PX;
    const root = tw && lay && sb ? (() => { const q = spin(tw.root, lay.tilt); return { x: sb.left + lay.ox + q[0] * lay.k, y: sb.top + lay.oy + q[1] * lay.k }; })() : null;
    const flower: Box | null = root ? { l: root.x - f, t: root.y - f, r: root.x + f, b: root.y + f } : null;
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
  const live = useRef({ tree, labels, hid: [] as number[], ink: p.print, seed: hash(place.id), foot, stand, stale: true });
  live.current = { tree, labels, hid: open?.hid ?? [], ink: p.print, seed: hash(place.id), foot, stand, stale: true };
  const [lay, setLay] = useState<Fit | null>(null), refit = useRef<() => void>(() => {});
  useEffect(() => {
    const box = stage.current!, cv = document.createElement("canvas"), plate = document.createElement("canvas"), pctx = plate.getContext("2d")!;
    cv.className = "print"; cv.setAttribute("aria-hidden", "true"); box.prepend(cv);
    const ink = new Ink(cv), still = matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now();
    let raf = 0, f: Fit | null = null, dpr = 1;
    const size = () => {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
      dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = plate.width = Math.round(w * dpr); cv.height = plate.height = Math.round(h * dpr);
      const L = live.current;
      f = fit(w, h, L.tree, L.labels.map(l => l.text), L.foot, L.stand); L.stale = true;
      setLay(f);
    };
    refit.current = size;
    const watch = new ResizeObserver(size); watch.observe(box); size();
    const frame = (at: number) => {
      raf = requestAnimationFrame(frame);
      if (!f) return;
      const L = live.current, end = grownAt(L.tree, L.labels.map(l => l.fresh)), g = still ? end : ((at - t0) / PLANT_GROW_MS) * 1.25;
      if (g < end + 0.05 || L.stale) { paint(pctx, L.tree, { ...f, dpr, g: Math.min(g, end), seed: L.seed, labels: L.labels.map((l, i) => (L.hid.includes(i) ? { ...l, text: "", on: false } : printed ? { ...l, bar: true, plain } : { ...l, text: "", on: false })) }); ink.load(plate); L.stale = false; }
      ink.print({ ink: L.ink, leaf: Math.max(PRINT_LEAF * f.k, PRINT_LEAF_MIN_PX) * dpr, wind: still ? 0 : PRINT_WIND * f.k * dpr, ground: f.oy * dpr, time: at / 1000, seed: L.seed, dpr, texture: textureOf(L.tree, L.seed) });
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); ink.end(); cv.remove(); };
  }, []);
  const shape = words.join("|") + foot;
  useEffect(() => { refit.current(); }, [tree, shape]);
  useEffect(() => whenPhoto(() => { live.current.stale = true; }), []);

  /** A pointer's place on the stage, in the measure other people are told in. */
  const toStage = (e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return lay ? { x: (e.clientX - r.left - lay.ox) / lay.k / HALF, y: (e.clientY - r.top - lay.oy) / lay.k / HALF } : { x: 0, y: 0 };
  };
  return (
    <main className={"place" + (peek ? " peek" : "")} style={{ background: p.stops ? `linear-gradient(${p.stops.map(([at, c]) => `${c} ${at * 100}%`).join(", ")})` : `linear-gradient(${p.sky[0]}, ${p.sky[1]})`, color: p.print, "--ink": p.print, "--paper": p.sky[1] } as CSSProperties}>
      <header>
        {mine && !peek
          ? <input className="name" value={place.name} placeholder="name your plant" maxLength={28} onChange={e => rename(e.target.value)} aria-label="the name of your plant" />
          : <h1 className="name">{nameOf(place)}</h1>}
        <p className="about">{mine
          ? (s.open ? "your window is open: other people can look in" : "your window is closed: only you can see this")
          : place.sample ? `a sample · ${place.about} · every twig is real and links to where it is from` : "grown from what they kept while reading"}</p>
        {!mine && !peek && <WallButton place={place} />}
      </header>
      <div className="stage" ref={stage}
        onPointerMove={e => { const at = toStage(e); iAmAt(place.id, at.x, at.y); }}
        onPointerDown={e => { const at = toStage(e); iAmAt(place.id, at.x, at.y, true); if (!(e.target as Element).closest(".lab")) setOpen_(null); }}>
        {lay && tree.twigs.map((tw, i) => {
          const t = twigs[i]; if (!t) return null;
          const at = labelAt(tw, lay);
          return (
            <button key={t.id} type="button" className={"lab" + (tw.side < 0 ? " left" : "")} style={tw.side > 0 ? { left: at.x, top: at.y, maxWidth: columnOf(lay.w - at.x - 10) + 56 } : { right: lay.w - at.x, top: at.y, maxWidth: columnOf(at.x - 10) + 56 }}
              onPointerEnter={e => { if (e.pointerType === "mouse") show(t, tw.side, e.currentTarget); }}
              onPointerLeave={e => { if (e.pointerType === "mouse") hideSoon(); }}
              onFocus={e => show(t, tw.side, e.currentTarget)}
              onClick={e => {
                if (!coarse && t.url) window.open(t.url, "_blank", "noopener,noreferrer");
                else if (open?.id === t.id) setOpen_(null); else show(t, tw.side, e.currentTarget);
              }}><span className={"bar" + (printed ? " printed" : "") + (open?.hid.includes(i) ? " away" : "") + (open?.id === t.id ? " on" : "") + (labels[i].fresh ? " fresh" : "")} style={{ opacity: 0.6 + 0.4 * labels[i].wear, animationDelay: `${Math.round(((tw.born + 0.17) / 1.25) * PLANT_GROW_MS)}ms` }}>{words[i]}</span></button>
          );
        })}
        {lay && (
          <svg className="people" viewBox={`0 0 ${lay.w} ${lay.h}`} aria-hidden="true">
            {peopleIn(place.id).map(who => (
              <g key={who.pid} className="who" style={{ transform: `translate(${clamp(lay.ox + who.x * HALF * lay.k, 36, lay.w - 36)}px,${clamp(lay.oy + who.y * HALF * lay.k, 60, lay.h - 6)}px) scale(${clamp(lay.k, 0.6, 1)})` }}><Blob i={who.p} /></g>
            ))}
          </svg>
        )}
      </div>

      {thing && open && (() => {
        /* The passage opens as an inset beside its label: a picture of the page in a frame, tied by a line to a small
           frame round the flower it belongs to, with what it is and when it was kept set round it. */
        const wide = Math.min(PLANT_SLIP_W_PX, innerWidth - 28), left = open.side < 0 ? clamp(open.x, wide + 14, innerWidth - 14) : clamp(open.x, 14, innerWidth - 14 - wide);
        const shot = shotOf(thing.url), tw = tree.twigs[twigs.indexOf(thing)], box = stage.current?.getBoundingClientRect();
        const root = tw && lay && box ? (() => { const r = spin(tw.root, lay.tilt); return { x: box.left + lay.ox + r[0] * lay.k, y: box.top + lay.oy + r[1] * lay.k }; })() : null;
        const h = PLANT_FRAME_PX / 2;
        return (<>
          {root && (
            <svg className="lead" aria-hidden="true">
              <rect x={root.x - h} y={root.y - h} width={h * 2} height={h * 2} />
              <line x1={root.x + (left > root.x ? h : -h)} y1={root.y + (open.y > root.y ? h : -h)} x2={left} y2={open.y} />
            </svg>
          )}
          <aside className={"slip" + (open.side < 0 ? " left" : "")} style={{ left, top: open.y }}
            onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={e => { if (e.pointerType === "mouse") hideSoon(); }}
            data-keep-title={thing.title ?? ""} data-keep-url={thing.url ?? ""} data-keep-site={thing.site ?? ""} data-keep-from={mine ? "" : nameOf(place)}>
            <div className={"frame" + (shot ? "" : " bare")}>
              {thing.site && <span className="tag">{thing.site}</span>}
              {shot && <Riso src={shot} ink={p.print} second={p.sky[0]} paper={p.sky[1]} alt={`the page this is from${thing.title ? `: ${thing.title}` : ""}`} />}
            </div>
            <p className="site">{[thing.at ? `kept ${ago(thing.at)}` : "", thing.from ? `first kept by ${thing.from}` : ""].filter(Boolean).join(" · ")}</p>
            <blockquote><span className="bar" data-keepable>{thing.text}</span></blockquote>
            <div className="row">
              {thing.url && <a href={thing.url} target="_blank" rel="noopener noreferrer">open the page ↗</a>}
              {!mine && <button type="button" onClick={() => keep({ text: thing.text ?? "", title: thing.title, url: thing.url, site: thing.site, from: nameOf(place) })}>keep it</button>}
              {mine && !peek && <button type="button" onClick={() => { removeThing(thing.id); setOpen_(null); }}>prune</button>}
            </div>
          </aside>
        </>);
      })()}

      {mine && !peek && (
        <footer>
          {!twigs.length && <p className="tip">highlight words on any page you are reading, and your plant grows a twig that holds them</p>}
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
      }}>keep this</button>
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
          <button type="button" className={"home" + (place && isMine(place) ? " on" : "")} onClick={() => go({ name: "plant", id: s.mine.id, peek: false })}>my plant</button>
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
