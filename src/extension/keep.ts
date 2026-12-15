/* Keeping. This small script runs on every page (see content_scripts in extension/manifest.json).

   - What you select on a page is shown in your plant's ink, with grain, instead of the browser's blue. The garden says
     what that ink is (ME_STORE); until it has, a default is used.
   - Select some words and an "add to my plant" bar appears by them; pressing it keeps the passage, with the page's title and
     address, in this browser (chrome.storage.local).
   - Rest the pointer on an image and "add image to my plant" appears on its corner.
   - Right-click a page and choose "Add this page to my plant" to keep the page itself, as a link. (The menu is set up
     in background.ts, which also does the keeping for links and images; this script shows that it was done.)
   Nothing leaves the browser here.

   Kept things become branches of your plant in the garden (index.html, the extension's new tab page), which reads
   them from that storage itself. In development the garden also runs as an ordinary web page: there, and only on the
   addresses listed in PLACES_APP_ORIGINS, this script hands them over when the page asks. */
import { IMAGES_STORE, KEEP_DONE_MS, KEEP_IMAGE_HOVER_MS, KEEP_IMAGE_MIN_PX, KEEP_INK, KEEP_INK_ON, KEEP_MIN_CHARS, KEPT_STORE, ME_STORE, PLACE_TEXT_MAX, PLACES_APP_ORIGINS, SHOTS_STORE } from "../config";
import { grainLayer, linesOf } from "./grain";

type Kept = { id: string; text: string; title: string; url: string; site: string; at: number };
const KEPT_MAX = 500;
const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
const read = async (): Promise<Kept[]> => { try { return (await chrome.storage.local.get(KEPT_STORE))[KEPT_STORE] ?? []; } catch { return []; } };
const garden = PLACES_APP_ORIGINS.includes(location.origin);

/* ---------- On the places page: hand over what has been kept ---------- */
if (garden) {
  const hand = async () => {
    if (!alive()) return;
    window.postMessage({ type: "encounter-places:kept", items: await read() }, location.origin);
    try {
      const got = await chrome.storage.local.get([SHOTS_STORE, IMAGES_STORE]);
      window.postMessage({ type: "encounter-places:shots", shots: got[SHOTS_STORE] ?? {} }, location.origin);
      window.postMessage({ type: "encounter-places:images", images: got[IMAGES_STORE] ?? {} }, location.origin);
    } catch { /* no pictures */ }
  };
  window.addEventListener("message", e => { if (e.source === window && e.data?.type === "encounter-places:hello") void hand(); });
  try { chrome.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => { if (area === "local" && (KEPT_STORE in changes || SHOTS_STORE in changes || IMAGES_STORE in changes)) void hand(); }); } catch { /* cut off from the extension */ }
  void hand();
}

/* ---------- On every page: the bars ----------
   Each is an ink-bar label like the ones on a plant in the garden (places.css): Overprint capitals on a solid bar with
   rough edges and specks of grain, in your plant's ink. No corners rounded, no outline, no card behind them. Overprint
   is read from this computer's fonts, as it is there. */
const host = document.createElement("encounter-keep");
host.style.cssText = "all: initial; position: fixed; z-index: 2147483646; left: 0; top: 0; pointer-events: none;";
const root = host.attachShadow({ mode: "closed" });
root.innerHTML = `<style>
  .pop { position: fixed; display: flex; gap: 5px; align-items: flex-start; transform: translate(-50%, calc(-100% - 10px)); pointer-events: auto; white-space: nowrap;
         filter: url(#enc-bar); animation: pop .18s cubic-bezier(.2, .8, .2, 1.6); }
  .pop.below { transform: translate(-50%, 10px); }
  .pop.corner { transform: none; animation-name: on; }
  .pop > * { display: block; margin: 0; border: 0; border-radius: 0; padding: 7px 7px 2.5px; background: var(--ink); color: var(--on); text-decoration: none;
             font: 400 12.5px/1 "Overprint TM", "Helvetica Neue", Helvetica, Arial, sans-serif; letter-spacing: .05em; text-transform: uppercase; }
  .pop > button, .pop > a { cursor: pointer; }
  .pop svg { display: inline-block; width: 11px; height: 11px; margin: -3px 5px 0 0; vertical-align: middle; fill: currentColor; }
  .pop > button:hover, .pop > a:hover, .pop > button:focus-visible, .pop > a:focus-visible { background: var(--on); color: var(--ink); outline: none; }
  @keyframes pop { from { transform: translate(-50%, calc(-100% - 2px)) scale(.6); opacity: 0; } }
  @keyframes on { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .pop { animation: none; } }
</style><svg width="0" height="0" style="position: absolute" aria-hidden="true"><filter id="enc-bar" x="-5%" y="-15%" width="110%" height="130%">
  <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="11" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 20 -3.4" result="m"/><feComposite in="d" in2="m" operator="in"/>
</filter></svg>`;

/* ---------- Your ink ---------- */
const hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
let sheet: CSSStyleSheet | null = null;
function wear(ink: string, on: string) {
  host.style.setProperty("--ink", ink); host.style.setProperty("--on", on);
  if (garden) return;   // the garden has its own way with selected words
  try {
    if (!sheet) { sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
    sheet.replaceSync(`::selection { background-color: ${ink} !important; color: ${on} !important; -webkit-text-fill-color: ${on} !important; text-shadow: none !important; }`);
  } catch { /* an old browser: the browser's own highlight stays */ }
}
async function readInk() {
  let me: { ink?: unknown; on?: unknown } = {};
  try { me = (await chrome.storage.local.get(ME_STORE))[ME_STORE] ?? {}; } catch { /* cut off from the extension */ }
  wear(hex(me.ink, KEEP_INK), hex(me.on, KEEP_INK_ON));
}
wear(KEEP_INK, KEEP_INK_ON); void readInk();
try { chrome.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => { if (area === "local" && ME_STORE in changes) void readInk(); }); } catch { /* cut off from the extension */ }

/* The grain on what is selected right now. */
const grain = grainLayer("encounter-grain");
let grainWait = 0;
function grainNow() {
  grainWait = 0;
  const sel = getSelection();
  grain.set(!garden && alive() && sel && !sel.isCollapsed && sel.rangeCount ? linesOf(sel.getRangeAt(0)) : []);
}
const grainSoon = () => { if (!grainWait) grainWait = requestAnimationFrame(grainNow); };

/* ---------- The bars themselves ---------- */
type Mode = "" | "words" | "image" | "done";
let pop: HTMLElement | null = null, mode: Mode = "", hideTimer = 0;
const hide = () => { pop?.remove(); pop = null; mode = ""; };
const part = <K extends "button" | "span" | "a">(tag: K, words: string) => { const el = document.createElement(tag); el.textContent = words; return el; };
/** A small sprout, set before the words on a bar that adds to your plant, so the bar says what it is for
    (Lilith, 11 December 2026: "keep this" alone did not). */
function sprout() {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 12 12"); svg.setAttribute("aria-hidden", "true");
  for (const d of ["M5.4 5h1.2v7H5.4z", "M6 7.4C3 7.4 1 5.6 1 2.8c3 0 5 1.6 5 4.6z", "M6 5.6C6 3 8 1 11 1c0 2.9-2 4.6-5 4.6z"]) { const p = document.createElementNS(ns, "path"); p.setAttribute("d", d); svg.append(p); }
  return svg;
}
function put(m: Mode, x: number, y: number, parts: HTMLElement[], place: "" | "below" | "corner" = "") {
  if (!host.isConnected) document.documentElement.append(host);
  if (!pop) { pop = document.createElement("div"); root.append(pop); }
  mode = m; pop.className = "pop" + (place ? " " + place : ""); pop.style.visibility = "";
  pop.replaceChildren(...parts);
  const half = place === "corner" ? 0 : Math.min(pop.offsetWidth / 2 + 8, innerWidth / 2);
  pop.style.left = Math.min(innerWidth - half, Math.max(half, x)) + "px"; pop.style.top = y + "px";
}
/** Says what happened, with a way to see the plant. */
function done(x: number, y: number, words: string, place: "" | "below" | "corner" = "", see = true) {
  const said = part("span", words); if (see) said.prepend(sprout());
  const parts: HTMLElement[] = [said];
  if (see) { const a = part("a", "see it ↗"); a.href = chrome.runtime.getURL("index.html") + "#/mine"; a.target = "_blank"; a.rel = "noopener"; parts.push(a); }
  put("done", x, y, parts, place);
  clearTimeout(hideTimer); hideTimer = window.setTimeout(hide, KEEP_DONE_MS);
}
/** The bar is taken off the screen for a moment, so that it is not in a picture taken of the page. */
async function outOfShot() { if (pop) pop.style.visibility = "hidden"; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }

/* ---------- Words ---------- */
/** The words selected right now, if they are ordinary page text: not something being typed, and not Encounter's own field. */
function selected() {
  const sel = getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const node = sel.anchorNode, el = node instanceof Element ? node : node?.parentElement;
  if (!el || el.closest("input, textarea, [contenteditable=''], [contenteditable='true'], #encounter-extension-host, [data-keepable]")) return null;
  const text = sel.toString().replace(/\s+/g, " ").trim();
  if (text.length < KEEP_MIN_CHARS) return null;
  const box = sel.getRangeAt(0).getBoundingClientRect();
  if (!box.width && !box.height) return null;
  const below = box.top < 46;
  return { text: text.slice(0, PLACE_TEXT_MAX), x: box.left + box.width / 2, y: below ? Math.max(0, box.bottom) : box.top, below };
}
let offered = "";
function offer() {
  if (mode === "done") return;
  const s = alive() ? selected() : null;
  if (!s) { if (mode === "words") hide(); return; }
  offered = s.text;
  if (mode === "words" && pop) { pop.className = "pop" + (s.below ? " below" : ""); pop.style.left = Math.min(innerWidth - 60, Math.max(60, s.x)) + "px"; pop.style.top = s.y + "px"; return; }
  const b = part("button", "add to my plant"); b.prepend(sprout()); b.type = "button";
  b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); void keepWords(offered); };
  put("words", s.x, s.y, [b], s.below ? "below" : "");
}
async function keepWords(text: string) {
  if (!alive() || text.length < KEEP_MIN_CHARS) return false;
  const at = pop && mode === "words" ? { x: parseFloat(pop.style.left), y: parseFloat(pop.style.top), place: pop.classList.contains("below") ? "below" as const : "" as const } : { x: menuAt.x, y: menuAt.y, place: "" as const };
  const item: Kept = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), text, title: document.title.slice(0, 200), url: location.href.split("#")[0], site: location.hostname.replace(/^www\./, ""), at: Date.now() };
  try { await chrome.storage.local.set({ [KEPT_STORE]: [...(await read()), item].slice(-KEPT_MAX) }); }
  catch { done(at.x, at.y, "couldn't keep that", at.place, false); return false; }
  /* A small picture of the page as it is now, with the words still highlighted and the bar out of the way. It is
     shown with the passage on your plant, and stays in this browser. The passage is kept whether or not this works. */
  await outOfShot();
  try { await chrome.runtime.sendMessage({ type: "shot", url: item.url }); } catch { /* no picture this time */ }
  done(at.x, at.y, "your plant grew a branch", at.place);
  getSelection()?.removeAllRanges();
  return true;
}

/* ---------- Images ----------
   The pointer rests on an image and a bar appears on the image's corner. Pressing it keeps a small copy of the picture
   (made by background.ts, kept in this browser only) with the page's title and address. */
let px = -1, py = -1, hoverTimer = 0, over: HTMLImageElement | null = null;
function imageAt(x: number, y: number) {
  for (const el of document.elementsFromPoint(x, y).slice(0, 5)) {
    if (!(el instanceof HTMLImageElement)) continue;
    const r = el.getBoundingClientRect();
    return r.width >= KEEP_IMAGE_MIN_PX && r.height >= KEEP_IMAGE_MIN_PX && (el.currentSrc || el.src) && !el.closest("[contenteditable=''], [contenteditable='true'], #encounter-extension-host") ? el : null;
  }
  return null;
}
function offerImage() {
  if (!alive() || garden || mode || !getSelection()?.isCollapsed) return;
  const img = imageAt(px, py); if (!img) return;
  over = img;
  const r = img.getBoundingClientRect(), b = part("button", "add image to my plant"); b.prepend(sprout()); b.type = "button";
  b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); };
  b.onclick = e => { e.preventDefault(); e.stopPropagation(); void keepImage(img); };
  put("image", Math.max(r.left, 0) + 8, Math.max(r.top, 0) + 8, [b], "corner");
}
async function keepImage(img: HTMLImageElement) {
  if (!alive() || !pop) return;
  const r = img.getBoundingClientRect(), x = parseFloat(pop.style.left), y = parseFloat(pop.style.top);
  await outOfShot();
  let got: { ok?: boolean; already?: boolean } | null = null;
  try { got = await chrome.runtime.sendMessage({ type: "keep-image", src: img.currentSrc || img.src, rect: { x: r.left, y: r.top, w: r.width, h: r.height }, vw: innerWidth }); } catch { /* cut off from the extension */ }
  over = null;
  done(x, y, got?.already ? "already on your plant" : got?.ok ? "your plant grew a branch" : "couldn't keep that image", "corner", !!got?.ok || !!got?.already);
}

/* ---------- From the right-click menu (background.ts) ---------- */
const menuAt = { x: innerWidth / 2, y: 90 };
document.addEventListener("contextmenu", e => { menuAt.x = e.clientX; menuAt.y = Math.max(46, e.clientY); }, { passive: true, capture: true });
try {
  chrome.runtime.onMessage.addListener((msg: { type?: string; ok?: boolean; already?: boolean }, _from: unknown, reply: (v: unknown) => void) => {
    if (msg?.type === "encounter:keep-words") { const s = selected(); if (!s) { reply({ ok: false }); return; } void keepWords(s.text).then(ok => reply({ ok })); return true; }
    if (msg?.type === "encounter:kept") {
      if (mode === "words" || mode === "image") hide();
      done(menuAt.x, menuAt.y, msg.already ? "already on your plant" : msg.ok ? "your plant grew a branch" : "couldn't keep that", "", !!msg.ok || !!msg.already);
      reply({ ok: true });
    }
  });
} catch { /* cut off from the extension */ }

let wait = 0;
document.addEventListener("selectionchange", () => { clearTimeout(wait); wait = window.setTimeout(offer, 160); grainSoon(); });
document.addEventListener("scroll", () => { if (mode === "words") offer(); else if (mode === "image") hide(); grainSoon(); }, { passive: true, capture: true });
addEventListener("resize", grainSoon, { passive: true });
addEventListener("pointermove", e => {
  px = e.clientX; py = e.clientY;
  if (mode === "image") {
    if (e.target === host) return;
    const r = over?.getBoundingClientRect();
    if (!r || px < r.left || px > r.right || py < r.top || py > r.bottom) hide();
    return;
  }
  clearTimeout(hoverTimer);
  if (!mode && !e.buttons && !garden) hoverTimer = window.setTimeout(offerImage, KEEP_IMAGE_HOVER_MS);
}, { passive: true, capture: true });
