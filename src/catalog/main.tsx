/* The visual catalog as a web page (catalog.html), linked from the garden. One long page, a section for each section
   of the catalog in Figma; the tabs along the top scroll to them. The sources stand on a shelf as books that come out and open. Everything that moves animates transform and opacity
   only, and pictures and books open through the View Transitions API where the browser has it. */
import { StrictMode, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { BOOKS, TABS } from "./data";
import type { Block, Book, Fig, Item, Slide } from "./types";
import SIZES from "./sizes.json";
import { SCROLL_GLIDE_SCREENS } from "../config";
import "./catalog.css";

/* Pictures and films are found by file name in src/catalog/media and built into the site. */
const files = import.meta.glob("./media/*", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const media = (name: string) => files["./media/" + name] ?? name;
const isFilm = (name: string) => /\.(mp4|webm)$/.test(name);
/* Each picture's own width and height, so its space is held before it loads. */
const sizeOf = (name: string) => { const wh = (SIZES as Record<string, number[]>)[name]; return wh ? { width: wh[0], height: wh[1] } : {}; };

/* Runs a change of what is shown as a view transition when the browser can, and plainly when it can't (or when the
   reader asks for less motion). */
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function transition(change: () => void, kind?: string) {
  type VT = { finished: Promise<void>; ready: Promise<void>; updateCallbackDone: Promise<void> };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  if (!doc.startViewTransition || still() || document.hidden) { change(); return; }
  if (kind) document.documentElement.dataset.vt = kind;
  const t = doc.startViewTransition(() => flushSync(change));
  /* A transition the browser skips (the tab went out of sight, say) still makes the change; it only isn't animated. */
  t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {});
  t.finished.catch(() => {}).finally(() => { delete document.documentElement.dataset.vt; });
}

if ("scrollRestoration" in history) history.scrollRestoration = "manual";

/* The section whose top has passed a line a third of the way down the screen is the one you are in. */
function useSectionInView() {
  const [on, setOn] = useState(TABS[0].id);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const line = innerHeight * 0.34;
      let id = TABS[0].id;
      for (const t of TABS) { const el = document.getElementById(t.id); if (el && el.getBoundingClientRect().top <= line) id = t.id; }
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) id = TABS[TABS.length - 1].id;
      setOn(id);
    };
    const later = () => { if (!frame) frame = requestAnimationFrame(look); };
    look(); addEventListener("scroll", later, { passive: true }); addEventListener("resize", later);
    return () => { removeEventListener("scroll", later); removeEventListener("resize", later); cancelAnimationFrame(frame); };
  }, []);
  /* The address follows along, so a link copied mid-scroll opens at the same section. */
  useEffect(() => { if (location.hash.slice(1) !== on) history.replaceState(null, "", "#" + on); }, [on]);
  return on;
}

/* A tab doesn't change the page: it scrolls the one long page to its section. A far section is reached by a cut to a
   little way short of it and a glide for the rest, so the jump never takes long. */
function scrollToSection(id: string, smooth = true) {
  const el = document.getElementById(id); if (!el) return;
  if (!smooth || still()) { el.scrollIntoView({ block: "start" }); return; }
  const to = el.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(el).scrollMarginTop || "0"), from = scrollY;
  const reach = innerHeight * SCROLL_GLIDE_SCREENS;
  if (Math.abs(to - from) > reach) scrollTo({ top: to - Math.sign(to - from) * reach, behavior: "instant" as ScrollBehavior });
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function App() {
  const [fig, setFig] = useState<Fig | null>(null);
  const [book, setBook] = useState<number | null>(null);
  const on = useSectionInView();
  const index = TABS.findIndex(t => t.id === on);

  /* Opened at an address with a section in it: start there. */
  useLayoutEffect(() => { const id = location.hash.slice(1); if (TABS.some(t => t.id === id)) scrollToSection(id, false); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (fig) transition(() => setFig(null), "fig"); else if (book !== null) transition(() => setBook(null), "book"); }
      if (fig || book !== null || (e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "ArrowRight" && index < TABS.length - 1) scrollToSection(TABS[index + 1].id);
      if (e.key === "ArrowLeft" && index > 0) scrollToSection(TABS[index - 1].id);
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [fig, book, index]);

  const open = (f: Fig) => transition(() => setFig(f), "fig");
  return (
    <>
      <header className="top">
        <a className="mark" href="./">encounter</a>
        <Tabs tab={on} go={scrollToSection} />
        <a className="back" href="./">try the garden ↗</a>
      </header>
      <main className="page">
        {TABS.map(t => (
          <article key={t.id} id={t.id} className="section" aria-labelledby={"h-" + t.id}>
            <section className="head reveal">
              {t.number && <span className="num">{t.number}</span>}
              <h1 id={"h-" + t.id}>{t.heading}</h1>
              {t.intro && <p className="intro">{t.intro}</p>}
            </section>
            {t.cover && <Picture f={{ src: t.cover, wide: true }} open={open} className="cover reveal" />}
            {t.blocks.map((b, i) => <BlockView key={i} b={b} open={open} openBook={i => transition(() => setBook(i), "book")} />)}
          </article>
        ))}
        <footer className="foot">
          <span>Encounter · Lilith Yu · VIS 2489, Harvard GSD · Fall 2026</span>
          <button type="button" onClick={() => scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" })}>back to the top ↑</button>
        </footer>
      </main>
      <Reveal />
      {fig && <Lightbox f={fig} close={() => transition(() => setFig(null), "fig")} />}
      {book !== null && <OpenBook i={book} close={() => transition(() => setBook(null), "book")} step={d => transition(() => setBook((book + d + BOOKS.length) % BOOKS.length), "book-step")} />}
      <div className="grain" aria-hidden="true" />
    </>
  );
}

/* ---------- Tabs: a pill slides under the section you are in ---------- */
function Tabs({ tab, go }: { tab: string; go: (id: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<CSSProperties>({ opacity: 0 });
  const place = useCallback(() => {
    const el = row.current?.querySelector<HTMLElement>(`[data-id="${tab}"]`); if (!el || !row.current) return;
    setPill({ transform: `translateX(${el.offsetLeft}px)`, width: el.offsetWidth, opacity: 1 });
    const r = row.current, left = el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2;
    if (r.scrollWidth > r.clientWidth) r.scrollTo({ left, behavior: still() ? "auto" : "smooth" });
  }, [tab]);
  useLayoutEffect(place, [place]);
  useEffect(() => { addEventListener("resize", place); document.fonts?.ready.then(place); return () => removeEventListener("resize", place); }, [place]);
  return (
    <nav className="tabs" ref={row} aria-label="Sections of the catalog">
      <span className="pill" style={pill} aria-hidden="true" />
      {TABS.map(t => (
        <a key={t.id} data-id={t.id} href={"#" + t.id} aria-current={t.id === tab ? "true" : undefined} className={t.id === tab ? "on" : ""}
          onClick={e => { e.preventDefault(); go(t.id); }}>
          {t.number && <span className="tn">{t.number}</span>}{t.label}
        </a>
      ))}
    </nav>
  );
}

/* ---------- Things come up softly as they scroll into view, one after another ---------- */
function Reveal() {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>(".reveal:not(.in)")];
    if (still()) { els.forEach(e => e.classList.add("in")); return; }
    let queue = 0, last = 0;
    const io = new IntersectionObserver(entries => {
      const now = performance.now(); if (now - last > 200) queue = 0; last = now;
      for (const e of entries) if (e.isIntersecting) {
        const el = e.target as HTMLElement; el.style.transitionDelay = Math.min(queue++ * 70, 420) + "ms";
        el.classList.add("in"); io.unobserve(el);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, []);
  return null;
}

function BlockView({ b, open, openBook }: { b: Block; open: (f: Fig) => void; openBook: (i: number) => void }) {
  if (b.kind === "shelf") return <Shelf openBook={openBook} />;
  if (b.kind === "screens") return <Screens open={open} />;
  return <SlideView s={b} open={open} />;
}

/* ---------- One slide of the deck, laid out by its kind ---------- */
const Para = ({ t }: { t?: string }) => t ? <p className="pre">{t}</p> : null;
function SlideView({ s, open }: { s: Slide; open: (f: Fig) => void }) {
  const items = s.items ?? [], figs = s.figs;
  const paired = (s.type === "related-projects" || s.type === "steps") && figs.length >= items.length && items.length > 0;
  const table = items.length > 0 && items.every(i => i.cells);
  const swatches = items.length > 0 && items.every(i => i.sky);
  return (
    <section className={"block slide t-" + s.type}>
      <div className="side reveal">
        {s.title && <h2>{s.title}</h2>}
        {s.type === "keyword-moodboard" && s.labels && <p className="chips">{s.labels.map(l => <span key={l}>{l}</span>)}</p>}
      </div>
      <div className="main">
        {(s.lead || s.leadLabel) && <div className="reveal">{s.leadLabel && <span className="label">{s.leadLabel}</span>}{s.lead && <p className="lead">{s.lead}</p>}</div>}
        {s.body?.map((p, i) => <p key={i} className={"reveal" + (s.type === "essay" ? " essay" : "")}>{p}</p>)}
        {table && (
          <div className="table reveal" style={{ "--n": s.labels?.length ?? 3 } as CSSProperties}>
            {s.labels && <div className="tr th">{s.labels.map(l => <span key={l}>{l}</span>)}</div>}
            {items.map((it, i) => <div key={i} className="tr">{(s.labels ?? Object.keys(it.cells!)).map(l => <span key={l}>{it.cells![l]}</span>)}</div>)}
          </div>
        )}
        {swatches && (
          <div className="swatches">
            {items.map((it, i) => (
              <div key={i} className="swatch reveal" style={{ background: `linear-gradient(${it.sky![0]}, ${it.sky![1]})`, color: it.ink }}>
                <strong>{it.label}</strong><span className="pre">{it.text}</span>
              </div>
            ))}
          </div>
        )}
        {paired && (
          <div className="cards" style={{ "--cols": Math.min(items.length, 4) } as CSSProperties}>
            {items.map((it, i) => (
              <article key={i} className="card reveal">
                <Picture f={figs[i]} open={open} />
                <ItemText it={it} />
              </article>
            ))}
          </div>
        )}
        {!paired && !table && !swatches && items.length > 0 && (
          <div className={"items" + (s.type === "lessons" ? " lessons" : "")}>
            {items.map((it, i) => <div key={i} className="item reveal"><ItemText it={it} /></div>)}
          </div>
        )}
        {s.links && <p className="links reveal">{s.links.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer">{l.text} ↗</a>)}</p>}
        {s.notes?.map((n, i) => <p key={i} className="note reveal">{n}</p>)}
      </div>
      {!paired && figs.length > 0 && (
        <div className={"grid figs-" + s.type} style={{ "--cols": s.type === "keyword-moodboard" ? 4 : Math.min(figs.length, figs.length === 4 ? 2 : 3) } as CSSProperties}>
          {figs.map((f, i) => <Picture key={i} f={f} open={open} className={"reveal" + (figs.length === 1 ? " wide" : "")} />)}
        </div>
      )}
    </section>
  );
}
function ItemText({ it }: { it: Item }) {
  return (<>
    {it.tag && <span className="tag">{it.tag}</span>}
    {it.label && <h3>{it.label}</h3>}
    {it.meta && <p className="meta">{it.meta}</p>}
    {it.columns ? <div className="cols">{it.columns.map((c, i) => <p key={i} className="pre">{c.join("\n")}</p>)}</div> : <Para t={it.text} />}
    {it.parts?.map((p, i) => <div key={i} className="part"><span className="label">{p.label}</span><p>{p.text}</p></div>)}
    {it.notes?.map((n, i) => <p key={i} className="note">{n}</p>)}
  </>);
}

/* ---------- Screens from the garden, taken from the build for this page ---------- */
const SCREENS: Fig[] = [
  { src: "shot--wall.webp", caption: "The wall of windows: a new tab", wide: true },
  { src: "shot--plant-ginkgo.webp", caption: "Linh’s plant" },
  { src: "shot--plant-plum.webp", caption: "Theo’s plant" },
  { src: "shot--plant-maple.webp", caption: "Inés’s plant" },
  { src: "shot--plant-lotus.webp", caption: "Aiko’s plant" },
  { src: "shot--map.webp", caption: "The map", wide: true },
  { src: "shot--plant-iris.webp", caption: "Wren’s plant" },
  { src: "shot--plant-wisteria.webp", caption: "Dara’s plant" },
  { src: "shot--plant-fern.webp", caption: "Jun’s plant" },
  { src: "shot--leaves.webp", caption: "Leaves", wide: true },
  { src: "shot--phone-wall.webp", caption: "The wall on a phone" },
  { src: "shot--phone-plant.webp", caption: "A plant on a phone" },
];
function Screens({ open }: { open: (f: Fig) => void }) {
  const have = SCREENS.filter(f => files["./media/" + f.src]);
  return (
    <section className="block screens">
      <div className="grid" style={{ "--cols": 2 } as CSSProperties}>
        {have.map((f, i) => <Picture key={i} f={f} open={open} className={"reveal" + (f.wide ? " wide" : "") + (f.src.includes("phone") ? " phone" : "")} />)}
      </div>
    </section>
  );
}

/* ---------- Pictures: click one and it grows to fill the screen ---------- */
function Picture({ f, open, className = "" }: { f: Fig; open: (f: Fig) => void; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <figure className={"pic " + className}>
      <button type="button" aria-label={"Enlarge" + (f.caption ? ": " + f.caption : "")}
        onClick={() => { setBusy(true); requestAnimationFrame(() => { open(f); setBusy(false); }); }}
        style={{ viewTransitionName: busy ? "lightbox" : undefined } as CSSProperties}>
        {isFilm(f.src) ? <video src={media(f.src)} {...sizeOf(f.src)} autoPlay loop muted playsInline preload="metadata" /> : <img src={media(f.src)} {...sizeOf(f.src)} alt={f.caption ?? ""} loading="lazy" decoding="async" />}
      </button>
      {f.caption && <figcaption>{f.caption}</figcaption>}
    </figure>
  );
}
function Lightbox({ f, close }: { f: Fig; close: () => void }) {
  return (
    <div className="lightbox" onClick={close} role="dialog" aria-modal="true" aria-label={f.caption ?? "Picture"}>
      <div className="lb-media" style={{ viewTransitionName: "lightbox" } as CSSProperties}>
        {isFilm(f.src) ? <video src={media(f.src)} autoPlay loop muted playsInline /> : <img src={media(f.src)} alt={f.caption ?? ""} />}
      </div>
      {f.caption && <p className="lb-cap">{f.caption}</p>}
      <button type="button" className="lb-close" onClick={close}>close</button>
    </div>
  );
}

/* ---------- The sources: books on a shelf ----------
   Each book's colour, height, width and band come from its title, so the shelf looks the same every visit. Hover tips
   a book forward off the shelf; click pulls it out and it opens to its reading note. */
const INKS = [
  ["#ff48b0", "#151515"], ["#0078bf", "#fff7ea"], ["#ffe800", "#151515"], ["#00a95c", "#fff7ea"], ["#ff6c2f", "#151515"],
  ["#3d5588", "#fff7ea"], ["#f2cdcf", "#151515"], ["#9d7ad2", "#fff7ea"], ["#82d8d5", "#151515"], ["#a5aaa8", "#151515"], ["#bb8b41", "#fff7ea"],
];
const seed = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619)) >>> 0, 2166136261);
export const bookLook = (b: Book) => {
  const h = seed(b.title + b.author), ink = INKS[h % INKS.length];
  return { bg: ink[0], fg: ink[1], height: 330 + (h >> 4) % 110, width: 70 + Math.min(40, b.title.length * 0.7) + ((h >> 9) % 14), band: (h >> 13) % 4 };
};

function Shelf({ openBook }: { openBook: (i: number) => void }) {
  const [hot, setHot] = useState<number | null>(null);
  const [out, setOut] = useState<number | null>(null);
  return (
    <section className="block shelf-block">
      <div className="shelf" onPointerLeave={() => setHot(null)}>
        {BOOKS.map((b, i) => {
          const L = bookLook(b), near = hot === null ? 0 : i - hot;
          /* The neighbours of the book you are on lean away from it a little. */
          const lean = hot === null || near === 0 ? 0 : Math.abs(near) === 1 ? Math.sign(near) * 4 : Math.abs(near) === 2 ? Math.sign(near) * 1.5 : 0;
          return (
            <button key={i} type="button" className={"spine band-" + L.band + (hot === i ? " hot" : "")}
              style={{ "--bg": L.bg, "--fg": L.fg, "--h": L.height + "px", "--w": L.width + "px", "--lean": lean + "deg", viewTransitionName: out === i ? "book" : undefined } as CSSProperties}
              onPointerEnter={() => setHot(i)} onFocus={() => setHot(i)}
              onClick={() => { setOut(i); requestAnimationFrame(() => { openBook(i); setOut(null); }); }}
              aria-label={`${b.title}, ${b.author}. Open the reading note`}>
              <span className="s-title">{b.title}</span>
              <span className="s-author">{b.author.split(/[ ,]/).filter(Boolean).slice(-1)[0]}</span>
            </button>
          );
        })}
        <div className="plank" aria-hidden="true" />
      </div>
      <p className="hint reveal">{matchMedia("(pointer: coarse)").matches ? "tap a book to open it" : "hover to tip a book off the shelf · click to open it · ← → to turn to the next"}</p>
    </section>
  );
}

function OpenBook({ i, close, step }: { i: number; close: () => void; step: (d: number) => void }) {
  const b = BOOKS[i], L = bookLook(b);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [step]);
  return (
    <div className="book-stage" onClick={close} role="dialog" aria-modal="true" aria-label={b.title}>
      <div className="book" onClick={e => e.stopPropagation()} style={{ "--bg": L.bg, "--fg": L.fg, viewTransitionName: "book" } as CSSProperties}>
        <div className="leaf left">
          <span className="b-kind">{b.kind}</span>
          {b.figs[0] && <img className="b-pic" src={media(b.figs[0].src)} alt="" />}
          <h2>{b.title}</h2>
          <p className="b-by">{b.author}</p>
          <p className="b-pub">{b.cite}</p>
        </div>
        <div className="leaf right">
          <div className="page-text">
            {b.noteLabel && <span className="label">{b.noteLabel}</span>}
            {b.note.map((p, j) => <p key={j} className="b-note">{p}</p>)}
            {b.quotes.length > 0 && <span className="label">Quotes and passages</span>}
            {b.quotes.map((q, j) => <blockquote key={j}>{q}</blockquote>)}
          </div>
          <div className="b-nav">
            <button type="button" onClick={() => step(-1)}>← previous</button>
            <span>{i + 1} / {BOOKS.length}</span>
            <button type="button" onClick={() => step(1)}>next →</button>
          </div>
        </div>
        <div className="cover-flap" aria-hidden="true"><span>{b.title}</span></div>
      </div>
      <button type="button" className="lb-close" onClick={close}>back to the shelf</button>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
