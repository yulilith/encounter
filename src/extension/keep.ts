/* Highlight to keep. This small script runs on every page (see content_scripts in extension/manifest.json). Select some words and a "keep this" button appears by them; pressing it
   keeps the passage, with the page's title and address, in this browser (chrome.storage.local). Nothing leaves the browser here.

   Kept passages become branches of your plant in the garden (places.html, the extension's new tab page), which reads
   them from that storage itself. In development the garden also runs as an ordinary web page: there, and only on the
   addresses listed in PLACES_APP_ORIGINS, this script hands them over when the page asks. */
import { KEEP_MIN_CHARS, KEPT_STORE, PLACE_TEXT_MAX, PLACES_APP_ORIGINS, SHOTS_STORE } from "../config";

type Kept = { id: string; text: string; title: string; url: string; site: string; at: number };
const KEPT_MAX = 500;
const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
const read = async (): Promise<Kept[]> => { try { return (await chrome.storage.local.get(KEPT_STORE))[KEPT_STORE] ?? []; } catch { return []; } };

/* ---------- On the places page: hand over what has been kept ---------- */
if (PLACES_APP_ORIGINS.includes(location.origin)) {
  const hand = async () => {
    if (!alive()) return;
    window.postMessage({ type: "encounter-places:kept", items: await read() }, location.origin);
    try { window.postMessage({ type: "encounter-places:shots", shots: (await chrome.storage.local.get(SHOTS_STORE))[SHOTS_STORE] ?? {} }, location.origin); } catch { /* no pictures */ }
  };
  window.addEventListener("message", e => { if (e.source === window && e.data?.type === "encounter-places:hello") void hand(); });
  try { chrome.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => { if (area === "local" && (KEPT_STORE in changes || SHOTS_STORE in changes)) void hand(); }); } catch { /* cut off from the extension */ }
  void hand();
}

/* ---------- On every page: the button ---------- */
const host = document.createElement("encounter-keep");
host.style.cssText = "all: initial; position: fixed; z-index: 2147483646; left: 0; top: 0; pointer-events: none;";
const root = host.attachShadow({ mode: "closed" });
root.innerHTML = `<style>
  button, a, span { font: 14px/1.2 ui-rounded, "Avenir Next", system-ui, sans-serif; }
  .b { position: fixed; transform: translate(-50%, calc(-100% - 10px)); pointer-events: auto; cursor: pointer; white-space: nowrap;
       border: 2px solid #141414; border-radius: 999px; padding: 7px 15px; background: #c6ff3d; color: #141414; box-shadow: 3px 3px 0 #141414;
       animation: pop .18s cubic-bezier(.2, .8, .2, 1.6); }
  .b.done { background: #fff; cursor: default; }
  .b a { color: #d4006f; margin-left: 8px; }
  @keyframes pop { from { transform: translate(-50%, calc(-100% - 2px)) scale(.6); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .b { animation: none; } }
</style>`;
let button: HTMLElement | null = null, hideTimer = 0;
const hide = () => { button?.remove(); button = null; };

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
  return { text: text.slice(0, PLACE_TEXT_MAX), x: box.left + box.width / 2, y: Math.max(46, box.top) };
}

function show() {
  if (button?.classList.contains("done")) return;
  const s = alive() ? selected() : null;
  if (!s) { hide(); return; }
  if (!host.isConnected) document.documentElement.append(host);
  if (!button) { button = document.createElement("button"); button.className = "b"; button.textContent = "keep this"; root.append(button); }
  button.style.left = s.x + "px"; button.style.top = s.y + "px";
  button.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); void keepIt(s.text); };
}

async function keepIt(text: string) {
  if (!button || !alive()) return;
  const item: Kept = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), text, title: document.title.slice(0, 200), url: location.href.split("#")[0], site: location.hostname.replace(/^www\./, ""), at: Date.now() };
  try { await chrome.storage.local.set({ [KEPT_STORE]: [...(await read()), item].slice(-KEPT_MAX) }); }
  catch { button.textContent = "couldn't keep that"; return; }
  /* A small picture of the page as it is now, with the words still highlighted and this button out of the way. It is
     shown with the passage on your plant, and stays in this browser. The passage is kept whether or not this works. */
  button.style.visibility = "hidden";
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  try { await chrome.runtime.sendMessage({ type: "shot", url: item.url }); } catch { /* no picture this time */ }
  if (!button) return;
  button.style.visibility = "";
  button.className = "b done"; button.onpointerdown = null;
  button.innerHTML = `<span>your plant grew a branch</span><a href="${chrome.runtime.getURL("places.html")}#/mine" target="_blank" rel="noopener">see it ↗</a>`;
  getSelection()?.removeAllRanges();
  clearTimeout(hideTimer); hideTimer = window.setTimeout(hide, 3200);
}

let wait = 0;
document.addEventListener("selectionchange", () => { clearTimeout(wait); wait = window.setTimeout(show, 160); });
document.addEventListener("scroll", () => { if (button && !button.classList.contains("done")) show(); }, { passive: true, capture: true });
