/* The extension's content script. The background worker injects it into the tab when you click the
   Encounter icon, and tells it to step off the page (with a picture of the page) or to step back. */
import { createRoot, type Root } from "react-dom/client";
import { enter, exit } from "../engine/actions";
import { wakeEngine } from "../engine";
import { startWalk } from "../directions/store";
import { initDirections, S } from "../engine/state";
import { host } from "../host";
import { ui } from "../engine/ui";
import { App } from "../ui/App";
import css from "../styles.css?inline";
import { findIn, restore, type KeptPage, type KeptWorld } from "../engine/kept";
import fonts from "./fonts.json";
import { EXTENSION_CHECK_MS, PAGE_LIVE } from "../config";
import { startLivePage } from "./livePage";
import { readPage } from "./readPage";
import { loadHomespace } from "../homespace/state";

const HOST_ID = "encounter-extension-host";
let el: HTMLElement | null = null;
let mounting: Promise<void> | null = null;
let app: Root | null = null;

/* Only one copy of Encounter may run on a page. When the extension is reloaded while a page stays open, the copy
   already on that page is cut off from the extension but keeps running, and the next click on the icon brings in
   a second one on top of it. So a copy that arrives tells any copy before it to pack up, and clears away whatever
   an older build left on screen. */
const RETIRE = "encounter:retire";
window.dispatchEvent(new Event(RETIRE));
document.querySelectorAll("#" + HOST_ID).forEach(old => old.remove());
let retired = false;
/** Packs this copy up for good: the interface is taken down, its frames stop, and the page is put back as it was. */
function retire() {
  if (retired) return;
  retired = true; clearInterval(watch);
  try { app?.unmount(); } catch { /* already gone */ }
  host.live?.stop(); host.live = null; host.resting = true;
  el?.remove(); el = null;
}
window.addEventListener(RETIRE, retire, { once: true });

/* A copy that has been cut off from the extension (the extension was reloaded or updated under it) can find no pages and
   can't be reached by the icon any more. It does not wait to be told: it notices, and packs up by itself, wherever you are
   in the walk. It is done a moment later and not on the spot, because this can be noticed in the middle of drawing a frame. */
const cutOff = () => { try { return !chrome.runtime?.id; } catch { return true; } };
const watch = window.setInterval(() => { if (cutOff()) retire(); }, EXTENSION_CHECK_MS);

/** Asks the background worker something. A copy that has been cut off from the extension gets no answer, where the call itself would throw. */
const tell = (msg: unknown): Promise<unknown> => {
  if (cutOff()) { setTimeout(retire, 0); return Promise.resolve(undefined); }
  try { return chrome.runtime.sendMessage(msg).catch(() => undefined); } catch { return Promise.resolve(undefined); }
};

/* Leaving the page, by a click into a page in the field or by the browser's own back and forward: the page is put back
   as it was at once. If the browser later brings this page back from its memory, it is a plain page again,
   not a walk frozen half way into another page. */
window.addEventListener("pagehide", () => {
  if (!el || host.resting) return;
  S.into = null; S.gone = false;
  host.root.getElementById("space")?.classList.remove("into");
  exit(); ui.set({ summaryOn: false });
  S.k = 0; S.stickK = 0; S.cam.x = S.cam.y = 0; S.view = S.viewTo = 1;
  host.resting = true; host.onRest?.();
});

/* Fonts have to be given to the page itself: a shadow root can't declare them. They are loaded as data,
   so a site's rules about outside fonts don't block them. */
async function loadFonts() {
  await Promise.all(fonts.map(async f => {
    try {
      const data = await (await fetch(chrome.runtime.getURL("fonts/" + f.file))).arrayBuffer();
      const face = new FontFace(f.family, data, { style: f.style, weight: f.weight, unicodeRange: f.range });
      document.fonts.add(await face.load());
    } catch (err) { console.warn("[encounter] a font could not be loaded", f.file, err); }
  }));
}

function mount(): Promise<void> {
  return mounting ??= (async () => {
    host.extension = true; host.resting = true;
    el = document.createElement("div"); el.id = HOST_ID; el.className = "rest";
    const root = el.attachShadow({ mode: "open" });
    host.root = root;
    const style = document.createElement("style"); style.textContent = css; root.append(style);
    const box = document.createElement("div"); root.append(box);
    document.documentElement.append(el);
    host.onRest = () => { void tell({ type: "rest" }); el?.classList.add("rest"); host.live?.stop(); host.live = null; el?.classList.remove("live"); };

    /* Nothing curated here: only places along four directions, which fill with real articles,
       and around them the pages already found earlier in this session, if this page belongs to that world. */
    if (back) restore(back.world, back.at);
    initDirections();
    host.keep = world => world ? tell({ type: "keep", world }) : Promise.resolve();
    /* Asked for once: later, when pages are drawn again, the extension may no longer be there to ask. */
    const frame = chrome.runtime.getURL("frame.html");
    host.frameUrl = url => frame + "#" + encodeURIComponent(url);
    host.ask = tell;
    void loadFonts();
    /* Your home space, kept in the extension's own storage. */
    void loadHomespace();
    app = createRoot(box);
    await new Promise<void>(ready => app!.render(<App onReady={ready} />));
  })();
}

/* Set once, the first time you step off this page: the kept world this page belongs to, and which of its pages this is. */
let back: { world: KeptWorld; at: KeptPage } | null = null;

async function stepOff(shot: string, world?: KeptWorld | null) {
  /* Read the page before anything is drawn over it. */
  host.page = readPage(); host.shot = shot;
  if (!mounting && world) { const at = findIn(world, [host.page.url, location.href]); if (at) back = { world, at }; }
  console.info("[encounter] read from this page:", host.page);
  await mount();
  const img = host.root.getElementById("pageShot") as HTMLImageElement | null;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  /* The real page itself where that works; otherwise the picture of it. */
  host.live?.stop();
  host.live = PAGE_LIVE ? startLivePage() : null;
  el!.classList.toggle("live", !!host.live);
  if (img && !host.live) { img.src = shot; await img.decode().catch(() => {}); }
  el!.classList.remove("rest");
  enter(); wakeEngine();
  void startWalk(host.page);
}

chrome.runtime.onMessage.addListener((msg: { type: string; shot?: string; world?: KeptWorld | null }, _sender: unknown, reply: (r: unknown) => void) => {
  if (msg.type === "ping") reply({ open: S.mode });
  else if (msg.type === "leave") { exit(); reply({ ok: true }); }
  else if (msg.type === "enter") {
    stepOff(msg.shot ?? "", msg.world).then(() => reply({ ok: true }), err => { console.error("[encounter]", err); reply({ ok: false }); });
    return true; // the reply comes later
  }
});
