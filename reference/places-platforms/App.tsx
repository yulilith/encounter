/* The places prototype. Each person has a place of their own: a round platform with things standing on it, and some of
   those things hold passages the person kept from pages they read. There are three ways to look:
     windows  a catalog of people, each seen through a window of their own shape
     map      every place on one ground, the same for everyone, to wander between
     a place  one platform up close; in your own you can move things, add things and open or close your window
   and a sheet of every drawing in the kit (#/things). */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { KEEP_MIN_CHARS, MAP_ZOOM_MAX, MAP_ZOOM_MIN, PLACE_DEPTH_SHRINK, PLACE_LIGHT_REACH, PLACE_SQUASH, PLACE_THING_SIZE, TAP_SLOP_PX } from "../config";
import { KINDS, BLOBS, Blob, BlobDefs, blobTint, PALETTES, WINDOWS, kindOf, onSky, paletteOf, windowOf, type Palette } from "./kit";
import {
  addThing, allPlaces, iAmAt, isMine, keep, moveThing, nameOf, nextColours, nextWindow, peopleIn, placeById, removeThing, rename, setKind, setOpen,
  usePlaces, type Person, type Place, type Thing,
} from "./store";

/* ---------- Where you are: kept in the address, so a reload or a shared link lands in the same view ---------- */
type View = { name: "windows" } | { name: "map" } | { name: "things" } | { name: "place"; id: string };
const readView = (): View => {
  const h = location.hash.replace(/^#\/?/, "");
  if (h === "map" || h === "things") return { name: h };
  if (h.startsWith("p/")) return { name: "place", id: h.slice(2) };
  return { name: "windows" };
};
const go = (v: View) => { location.hash = v.name === "place" ? `/p/${v.id}` : v.name === "windows" ? "/" : `/${v.name}`; };

/** True on a phone or tablet, where a finger does the pointing: the hints say "tap" and the keep button sits under the words. */
const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/* ---------- One place, drawn ---------- */
type ThingHandlers = (t: Thing) => { onPointerDown?: (e: RPointerEvent<SVGGElement>) => void; onClick?: () => void };
function Scene({ place, R, labels, selected, handlers, people }: { place: Place; R: number; labels?: boolean; selected?: string | null; handlers?: ThingHandlers; people?: Person[] }) {
  const uid = useId().replace(/:/g, ""), p = paletteOf(place.palette), ry = R * PLACE_SQUASH, wall = R * 0.15;
  const grad = (n: string) => `url(#${uid}-${n})`;
  const two = (id: string, c1: string, c2: string) => <linearGradient id={`${uid}-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stopColor={c1} /><stop offset="0.9" stopColor={c2} /></linearGradient>;
  const size = (y: number) => (R * 2 * PLACE_THING_SIZE / 100) * (1 - PLACE_DEPTH_SHRINK * (1 - (y + 1) / 2));
  type Standing = { y: number; node: ReactNode };
  const standing: Standing[] = place.things.map(t => {
    const k = size(t.y), holds = !!(t.text || t.img), h = handlers?.(t), kind = kindOf(t.kind);
    return { y: t.y, node: (
      <g key={t.id} className={"thing" + (holds ? " holds" : "") + (selected === t.id ? " on" : "") + (handlers ? " live" : "")} transform={`translate(${t.x * R},${t.y * ry})`} {...h}>
        <ellipse cx={0} cy={0} rx={k * 34} ry={k * 9} fill={p.ink} opacity={0.16} />
        {handlers && <rect className="hit" x={-k * 52} y={-k * (kind.h + 8)} width={k * 104} height={k * (kind.h + 20)} rx={k * 14} />}
        <g transform={`scale(${k})`}><g className="lift">{kind.draw({ p, grad, img: t.img ? import.meta.env.BASE_URL + t.img : undefined })}</g></g>
        {holds && labels && <circle className="spark" cx={0} cy={-k * (kind.h + 14)} r={Math.max(2.5, k * 6)} fill={p.c} stroke={p.ink} strokeWidth={Math.max(0.8, k * 1.6)} />}
        {labels && <text className="lab" y={-k * (kind.h + 30)} textAnchor="middle" fill="#141414">{t.title || (holds ? "something kept" : kind.name)}</text>}
      </g>
    ) };
  });
  /* Other people are soft blobs. They stay on or near the platform however far the person's pointer strays. */
  for (const who of people ?? []) {
    const x = clamp(who.x, -PLACE_LIGHT_REACH, PLACE_LIGHT_REACH), y = clamp(who.y, -PLACE_LIGHT_REACH, PLACE_LIGHT_REACH), k = size(clamp(y, -1, 1));
    standing.push({ y, node: <g key={"who" + who.pid} className="who" style={{ transform: `translate(${x * R}px,${y * ry}px) scale(${k})` }}><Blob i={who.p} /></g> });
  }
  standing.sort((a, b) => a.y - b.y);
  return (
    <g>
      <defs>{two("ab", p.a, p.b)}{two("ac", p.a, p.c)}{two("ba", p.b, p.a)}{two("ca", p.c, p.a)}</defs>
      <ellipse cx={0} cy={wall + ry * 0.2} rx={R * 1.04} ry={ry * 1.04} fill={p.ink} opacity={0.14} />
      <path d={`M${-R},0 A${R},${ry} 0 0 0 ${R},0 V${wall} A${R},${ry} 0 0 1 ${-R},${wall} Z`} fill={p.rim} />
      <ellipse cx={0} cy={0} rx={R} ry={ry} fill={p.ground} />
      <ellipse cx={0} cy={0} rx={R * 0.93} ry={ry * 0.93} fill="none" stroke={p.rim} strokeWidth={R * 0.012} strokeDasharray={`${R * 0.05} ${R * 0.035}`} opacity={0.7} />
      {standing.map(s => s.node)}
    </g>
  );
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const Sky = ({ p, id }: { p: Palette; id: string }) => <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.sky[0]} /><stop offset="1" stopColor={p.sky[1]} /></linearGradient>;

/* ---------- Windows: the catalog of people ---------- */
function WindowOn({ place }: { place: Place }) {
  const uid = useId().replace(/:/g, ""), p = paletteOf(place.palette), inside = peopleIn(place.id);
  return (
    <button type="button" className={"win" + (isMine(place) ? " mine" : "") + (inside.length ? " lit" : "")} style={inside.length ? { "--light": blobTint(inside[0].p) } as CSSProperties : undefined}
      onClick={() => go({ name: "place", id: place.id })} aria-label={nameOf(place) + (inside.length ? ". someone is inside" : "")}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><clipPath id={uid + "c"}>{windowOf(place.shape).shape}</clipPath><Sky p={p} id={uid + "s"} /></defs>
        <g clipPath={`url(#${uid}c)`}>
          <rect x={-10} y={-10} width={120} height={120} fill={`url(#${uid}s)`} />
          <g transform="translate(50,63)"><Scene place={place} R={45} people={inside} /></g>
        </g>
      </svg>
      <span className="who-name">{nameOf(place)}</span>
      <span className="who-about">{isMine(place) ? "yours" : place.sample ? `sample · ${place.about}` : `${place.things.filter(t => t.text || t.img).length ? "keeps things" : "just moved in"}`}</span>
    </button>
  );
}
function Windows() {
  usePlaces();
  useEffect(() => { iAmAt("windows", 0, 0, true); }, []);
  return (
    <main className="windows">
      <p className="lede">everyone here has a place of their own. look in through a window.</p>
      <div className="grid">{allPlaces().map(pl => <WindowOn key={pl.id} place={pl} />)}</div>
    </main>
  );
}

/* ---------- The map: every place on one ground ---------- */
function MapView() {
  const s = usePlaces(), places = allPlaces(), svg = useRef<SVGSVGElement>(null);
  const [cam, setCam] = useState(() => ({ x: s.mine.mx, y: s.mine.my, z: 0.5 }));
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: number } | null>(null);
  /* Every pointer that is down, so that two fingers can pinch. `pinch` holds the last distance between them and their middle. */
  const down = useRef(new Map<number, { x: number; y: number }>()), pinch = useRef<{ d: number; x: number; y: number } | null>(null);
  const camNow = useRef(cam); camNow.current = cam;
  const two = () => {
    const [a, b] = [...down.current.values()], r = svg.current!.getBoundingClientRect();
    return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2 - r.left - r.width / 2, y: (a.y + b.y) / 2 - r.top - r.height / 2 };
  };
  const lift = (e: RPointerEvent<SVGSVGElement>) => {
    down.current.delete(e.pointerId); pinch.current = null;
    const rest = [...down.current.values()][0];
    /* One finger of a pinch is still down: carry on as a drag from where it is, and don't count it as a tap. */
    if (rest) drag.current = { x: rest.x, y: rest.y, cx: camNow.current.x, cy: camNow.current.y, moved: 99 };
  };
  const toWorld = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: cam.x + (e.clientX - r.left - r.width / 2) / cam.z, y: cam.y + (e.clientY - r.top - r.height / 2) / cam.z };
  };
  useEffect(() => { iAmAt("map", cam.x, cam.y, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      setCam(c => {
        if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaX) + Math.abs(e.deltaY) < 60 && !Number.isInteger(e.deltaY)) return { ...c, x: c.x + e.deltaX / c.z, y: c.y + e.deltaY / c.z };
        const z = clamp(c.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), MAP_ZOOM_MIN, MAP_ZOOM_MAX), r = el.getBoundingClientRect();
        const px = e.clientX - r.left - r.width / 2, py = e.clientY - r.top - r.height / 2;
        return { z, x: c.x + px / c.z - px / z, y: c.y + py / c.z - py / z };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  /* Dotted paths from each place to its two nearest neighbours: something to follow. */
  const paths = useMemo(() => {
    const seen = new Set<string>(), out: [Place, Place][] = [];
    for (const a of places) for (const b of [...places].filter(b => b !== a).sort((b1, b2) => Math.hypot(b1.mx - a.mx, b1.my - a.my) - Math.hypot(b2.mx - a.mx, b2.my - a.my)).slice(0, 2)) {
      const key = [a.id, b.id].sort().join(); if (!seen.has(key)) { seen.add(key); out.push([a, b]); }
    }
    return out;
  }, [places.map(p => p.id + p.mx + p.my).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="map">
      <svg ref={svg}
        onPointerDown={e => {
          down.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          { const w = toWorld(e); iAmAt("map", w.x, w.y, true); } /* a tap never moves, so say where you are on the way down */
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
          if (down.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: 0 };
          else if (down.current.size === 2) { drag.current = null; pinch.current = two(); }
        }}
        onPointerMove={e => {
          if (down.current.has(e.pointerId)) down.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const was = pinch.current;
          if (was && down.current.size >= 2) {
            /* Two fingers: the point of the map under their middle stays under it while they spread, close and slide. */
            const now = two(); pinch.current = now;
            setCam(c => { const z = clamp(c.z * now.d / was.d, MAP_ZOOM_MIN, MAP_ZOOM_MAX); return { z, x: c.x + was.x / c.z - now.x / z, y: c.y + was.y / c.z - now.y / z }; });
            return;
          }
          const w = toWorld(e); iAmAt("map", w.x, w.y);
          const d = drag.current; if (!d) return;
          d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
          setCam(c => ({ ...c, x: d.cx - (e.clientX - d.x) / c.z, y: d.cy - (e.clientY - d.y) / c.z }));
        }}
        onPointerCancel={e => { lift(e); drag.current = null; }}
        onPointerUp={e => {
          const d = drag.current, fingers = down.current.size; drag.current = null; lift(e);
          if (fingers > 1 || !d || d.moved > TAP_SLOP_PX) return;
          const w = toWorld(e), hit = places.find(p => Math.hypot(p.mx - w.x, (p.my - 30 - w.y) * 1.5) < 190);
          if (hit) go({ name: "place", id: hit.id });
        }}>
        <g transform={`translate(${(svg.current?.clientWidth ?? innerWidth) / 2 - cam.x * cam.z},${(svg.current?.clientHeight ?? innerHeight) / 2 - cam.y * cam.z}) scale(${cam.z})`}>
          {paths.map(([a, b]) => <path key={a.id + b.id} className="way" d={`M${a.mx},${a.my + 40} Q${(a.mx + b.mx) / 2 + (a.my - b.my) * 0.12},${(a.my + b.my) / 2 + 40 + (b.mx - a.mx) * 0.12} ${b.mx},${b.my + 40}`} />)}
          {[...places].sort((a, b) => a.my - b.my).map(pl => (
            <g key={pl.id} className="isle" transform={`translate(${pl.mx},${pl.my})`}>
              <Scene place={pl} R={170} people={peopleIn(pl.id)} />
              <g transform="translate(-150,-150)" className="sign">
                <svg x={-34} y={-34} width={68} height={68} viewBox="0 0 100 100"><g fill={paletteOf(pl.palette).sky[0]} stroke="#fff" strokeWidth={5}>{windowOf(pl.shape).shape}</g></svg>
              </g>
              <text className="isle-name" y={150} textAnchor="middle">{nameOf(pl)}</text>
              {pl.sample && <text className="isle-about" y={176} textAnchor="middle">sample · {pl.about}</text>}
            </g>
          ))}
          {peopleIn("map").map(who => <g key={who.pid} className="who" style={{ transform: `translate(${who.x}px,${who.y}px) scale(1.7)` }}><Blob i={who.p} /></g>)}
        </g>
      </svg>
      <p className="hint">{coarse ? "drag to wander · pinch to come closer · tap a place to go in" : "drag to wander · scroll to come closer · click a place to go in"}</p>
    </main>
  );
}

/* ---------- One place, up close ---------- */
const R = 380, CY = 40;
function PlaceView({ place }: { place: Place }) {
  const s = usePlaces(), mine = isMine(place), p = paletteOf(place.palette), svg = useRef<SVGSVGElement>(null), uid = useId().replace(/:/g, "");
  const [sel, setSel] = useState<string | null>(null), [tray, setTray] = useState(false);
  const thing = place.things.find(t => t.id === sel) ?? null;
  const drag = useRef<{ id: string; moved: number; x: number; y: number } | null>(null);
  /** A pointer position in the place's own measure: (0, 0) is the middle of the platform and 1 is its edge. */
  const toPlace = (e: { clientX: number; clientY: number }) => {
    const m = svg.current!.getScreenCTM()!.inverse(), pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: pt.x / R, y: (pt.y - CY) / (R * PLACE_SQUASH) };
  };
  useEffect(() => { iAmAt(place.id, 0, 1.3, true); setSel(null); }, [place.id]);
  const handlers: ThingHandlers = t => ({
    onPointerDown: e => { drag.current = { id: t.id, moved: 0, x: e.clientX, y: e.clientY }; if (mine) try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } },
  });
  return (
    <main className="place" style={{ background: `linear-gradient(${p.sky[0]}, ${p.sky[1]})`, color: onSky(p) }}>
      <header>
        {mine
          ? <input className="name" value={place.name} placeholder="name your place" maxLength={28} onChange={e => rename(e.target.value)} aria-label="the name of your place" />
          : <h1 className="name">{nameOf(place)}</h1>}
        <p className="about">{mine ? (s.open ? "your window is open: other people can visit" : "your window is closed: only you can see this") : place.sample ? `a sample place · ${place.about} · every thing here is real and links to where it is from` : "someone's place"}</p>
      </header>
      <svg ref={svg} viewBox="-520 -470 1040 800" className="stage"
        onPointerMove={e => {
          const at = toPlace(e); iAmAt(place.id, at.x, at.y);
          const d = drag.current; if (!d) return;
          d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
          if (mine && d.moved > TAP_SLOP_PX) moveThing(d.id, at.x, at.y);
        }}
        onPointerUp={() => { const d = drag.current; drag.current = null; if (d && d.moved <= TAP_SLOP_PX) setSel(d.id === sel ? null : d.id); }}
        onPointerCancel={() => { drag.current = null; }}
        onPointerDown={e => { const at = toPlace(e); iAmAt(place.id, at.x, at.y, true); if (e.target === e.currentTarget) setSel(null); }}>
        <defs><Sky p={p} id={uid + "s"} /></defs>
        <g transform={`translate(0,${CY})`}><Scene place={place} R={R} labels selected={sel} handlers={handlers} people={peopleIn(place.id)} /></g>
      </svg>

      {thing && <Card thing={thing} place={place} mine={mine} close={() => setSel(null)} />}

      {mine && (
        <footer>
          {!place.things.some(t => t.text) && !tray && <p className="tip">{coarse ? "drag things to arrange them. words you highlight in someone's place are kept here" : "drag things to arrange them. highlight words on any page, or in someone's place, and they are kept here"}</p>}
          <button type="button" onClick={() => setTray(t => !t)}>{tray ? "done" : "add a thing"}</button>
          <button type="button" onClick={nextWindow}>window: {windowOf(place.shape).name}</button>
          <button type="button" onClick={nextColours}>colours: {p.name}</button>
          <button type="button" className={s.open ? "on" : ""} onClick={() => setOpen(!s.open)}>{s.open ? "close my window" : "open my window"}</button>
          {tray && (
            <div className="tray">
              {KINDS.filter(k => k.id !== "scroll").map(k => (
                <button type="button" key={k.id} title={k.name} onClick={() => addThing(k.id)}>
                  <svg viewBox="-60 -125 120 135"><g>{k.draw({ p, grad: () => p.a })}</g></svg><span>{k.name}</span>
                </button>
              ))}
            </div>
          )}
        </footer>
      )}
      {!mine && <p className="hint">{coarse ? "tap" : "click"} a thing with a spark over it to see what it holds</p>}
    </main>
  );
}

/* What a thing holds. Any words here can be highlighted and kept in your own place. */
function Card({ thing, place, mine, close }: { thing: Thing; place: Place; mine: boolean; close: () => void }) {
  const holds = !!(thing.text || thing.img), [form, setForm] = useState(false), [text, setText] = useState(""), [url, setUrl] = useState("");
  return (
    <aside className="card" data-keep-title={thing.title ?? ""} data-keep-url={thing.url ?? ""} data-keep-site={thing.site ?? ""} data-keep-from={mine ? "" : nameOf(place)}>
      <button type="button" className="x" onClick={close} aria-label="close">×</button>
      {thing.img && <img src={import.meta.env.BASE_URL + thing.img} alt="" />}
      {thing.title && <h2 data-keepable>{thing.title}</h2>}
      {thing.text && <blockquote data-keepable>{thing.text}</blockquote>}
      {thing.site && <p className="site">{thing.site}</p>}
      {thing.url && <a href={thing.url} target="_blank" rel="noopener noreferrer">open the page ↗</a>}
      {thing.from && <p className="site">kept from {thing.from}'s place</p>}
      {!holds && <p className="empty">a {kindOf(thing.kind).name}. it holds nothing{mine ? " yet" : ""}.</p>}
      {!mine && holds && (
        <div className="row">
          <button type="button" onClick={() => keep({ text: thing.text ?? thing.title ?? "", title: thing.title, url: thing.url, site: thing.site, img: thing.img, from: nameOf(place) })}>keep all of it</button>
          <span>or highlight some of the words</span>
        </div>
      )}
      {mine && (
        <>
          <p className="site">it stands as a</p>
          <div className="kinds">{KINDS.filter(k => (thing.img ? true : k.id !== "scroll")).map(k => <button type="button" key={k.id} className={k.id === thing.kind ? "on" : ""} onClick={() => setKind(thing.id, k.id)}>{k.name}</button>)}</div>
          <div className="row">
            <button type="button" onClick={() => { removeThing(thing.id); close(); }}>take it away</button>
            {!holds && <button type="button" onClick={() => setForm(f => !f)}>put words in it</button>}
          </div>
          {form && !holds && (
            <form onSubmit={e => { e.preventDefault(); if (keep({ text, url })) { removeThing(thing.id); close(); } }}>
              <textarea value={text} onChange={e => setText(e.target.value)} placeholder="a passage worth keeping" rows={4} />
              <input value={url} onChange={e => setUrl(e.target.value)} placeholder="the page it is from (https://…)" />
              <button type="submit" disabled={text.trim().length < KEEP_MIN_CHARS}>keep it</button>
            </form>
          )}
        </>
      )}
    </aside>
  );
}

/* ---------- Highlight to keep ----------
   Select words inside anything marked data-keepable and a small button appears by them. Pressing it keeps the passage
   in your place, with where it is from. The extension does the same on any web page. */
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
  const card = at.el.closest<HTMLElement>("[data-keep-title]");
  return (
    <button type="button" className={"keep-bubble" + (coarse ? " below" : "")} style={{ left: at.x, top: at.y }}
      onPointerDown={e => {
        e.preventDefault();
        keep({ text: at.text, title: card?.dataset.keepTitle || undefined, url: card?.dataset.keepUrl || undefined, site: card?.dataset.keepSite || undefined, from: card?.dataset.keepFrom || undefined });
        getSelection()?.removeAllRanges(); setAt(null);
      }}>keep this</button>
  );
}

/* ---------- The sheet: every drawing in the kit ---------- */
function Things() {
  const groups = ["playground", "plants", "furniture"] as const;
  return (
    <main className="sheet">
      <h1>the kit</h1>
      <p className="lede">everything that can stand in a place, the windows people are seen through, and the colour sets. each thing is shown in a different colour set; in a place it takes that place's colours.</p>
      {groups.map(g => (
        <section key={g}>
          <h2>{g}</h2>
          <div className="tiles">{KINDS.filter(k => k.group === g).map((k, i) => { const p = PALETTES[(i * 3 + groups.indexOf(g) * 2) % PALETTES.length]; return (
            <figure key={k.id} style={{ background: `linear-gradient(${p.sky[0]}, ${p.sky[1]})`, color: onSky(p) }}>
              <svg viewBox="-70 -130 140 150">
                <defs><linearGradient id={`sh-${k.id}-ac`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stopColor={p.a} /><stop offset="0.9" stopColor={p.c} /></linearGradient><linearGradient id={`sh-${k.id}-ba`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stopColor={p.b} /><stop offset="0.9" stopColor={p.a} /></linearGradient></defs>
                <ellipse cx={0} cy={2} rx={58} ry={14} fill={p.ground} /><ellipse cx={0} cy={2} rx={58} ry={14} fill="none" stroke={p.rim} strokeWidth={2} />
                {k.draw({ p, grad: n => `url(#sh-${k.id}-${n === "ac" || n === "ca" ? "ac" : "ba"})` })}
              </svg>
              <figcaption>{k.name}</figcaption>
            </figure>
          ); })}</div>
        </section>
      ))}
      <section>
        <h2>windows</h2>
        <div className="tiles small">{WINDOWS.map((w, i) => { const p = PALETTES[i % PALETTES.length]; return <figure key={w.name} className="dark"><svg viewBox="0 0 100 100"><g fill={p.sky[0]}>{w.shape}</g></svg><figcaption>{w.name}</figcaption></figure>; })}</div>
      </section>
      <section>
        <h2>colour sets</h2>
        <div className="tiles small">{PALETTES.map(p => (
          <figure key={p.name} style={{ background: `linear-gradient(${p.sky[0]}, ${p.sky[1]})`, color: onSky(p) }}>
            <svg viewBox="0 0 100 60">{[p.ground, p.rim, p.a, p.b, p.c, p.ink].map((c, i) => <circle key={i} cx={14 + i * 14.5} cy={30} r={9} fill={c} stroke={p.paper} strokeWidth={1.5} />)}</svg>
            <figcaption>{p.name}</figcaption>
          </figure>
        ))}</div>
      </section>
      <section>
        <h2>other people</h2>
        <p className="note">nobody is drawn as a person, and nobody has a name. someone else in the same place is one soft blob, in a tint that changes on every visit. a window with someone inside glows. the same blob shows on any web page you are both reading.</p>
        <div className="tiles small">{BLOBS.map((_, i) => <figure key={i} className="pale"><svg viewBox="-70 -117 140 140"><Blob i={i} /></svg><figcaption>someone</figcaption></figure>)}</div>
      </section>
    </main>
  );
}

/* ---------- The whole thing ---------- */
export function App() {
  const s = usePlaces(), [view, setView] = useState<View>(readView);
  useEffect(() => { const f = () => setView(readView()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const place = view.name === "place" ? placeById(view.id) : null;
  return (
    <div className={"app v-" + view.name} style={place ? { color: onSky(paletteOf(place.palette)) } : undefined}>
      <nav>
        <button type="button" className="mark" onClick={() => go({ name: "windows" })}>encounter</button>
        <span className="tabs">
          <button type="button" className={view.name === "windows" ? "on" : ""} onClick={() => go({ name: "windows" })}>windows</button>
          <button type="button" className={view.name === "map" ? "on" : ""} onClick={() => go({ name: "map" })}>map</button>
          <button type="button" className={view.name === "things" ? "on" : ""} onClick={() => go({ name: "things" })}>the kit</button>
        </span>
        <button type="button" className={"home" + (place && isMine(place) ? " on" : "")} onClick={() => go({ name: "place", id: s.mine.id })}>my place</button>
      </nav>
      {view.name === "windows" && <Windows />}
      {view.name === "map" && <MapView />}
      {view.name === "things" && <Things />}
      {view.name === "place" && (place ? <PlaceView key={place.id} place={place} /> : <main className="windows"><p className="lede">that place isn't here any more. its window may have closed.</p></main>)}
      <BlobDefs />
      <KeepBubble />
      {s.toast && <div className="toast" role="status">{s.toast}</div>}
      <div className="grain" aria-hidden="true" />
    </div>
  );
}
