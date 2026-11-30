/* The extension's content script. The background worker injects it into the tab when you click the
   Encounter icon, and tells it to step off the page (with a picture of the page) or to step back. */
import { createRoot } from "react-dom/client";
import { enter, exit } from "../engine/actions";
import { wakeEngine } from "../engine";
import { startWalk } from "../directions/store";
import { initDirections, S } from "../engine/state";
import { host } from "../host";
import { App } from "../ui/App";
import css from "../styles.css?inline";
import { findIn, restore, type KeptPage, type KeptWorld } from "../engine/kept";
import fonts from "./fonts.json";
import { PAGE_LIVE } from "../config";
import { startLivePage } from "./livePage";
import { readPage } from "./readPage";

const HOST_ID = "encounter-extension-host";
let el: HTMLElement | null = null;
let mounting: Promise<void> | null = null;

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
    const app = document.createElement("div"); root.append(app);
    document.documentElement.append(el);
    host.onRest = () => { void chrome.runtime.sendMessage({ type: "rest" }).catch(() => {}); el?.classList.add("rest"); host.live?.stop(); host.live = null; el?.classList.remove("live"); };

    /* Nothing curated here: only places along four directions, which fill with real articles,
       and around them the pages already found earlier in this session, if this page belongs to that world. */
    if (back) restore(back.world, back.at);
    initDirections();
    host.keep = world => world ? chrome.runtime.sendMessage({ type: "keep", world }).catch(() => undefined) : Promise.resolve();
    host.frameUrl = url => chrome.runtime.getURL("frame.html") + "#" + encodeURIComponent(url);
    host.ask = msg => chrome.runtime.sendMessage(msg).catch(() => undefined);
    void loadFonts();
    await new Promise<void>(ready => createRoot(app).render(<App onReady={ready} />));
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
