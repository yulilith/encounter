/* The extension's background worker.
   - Clicking the Encounter icon steps off the page in that tab, or steps back if you are already off it.
     The click gives access to that one tab only (activeTab); no other site is touched.
   - It holds the API key and makes the LLM calls, so the key never enters a web page. */
import type { Answer, Ask } from "../directions/types";
import { askArticles, askDirections, explain } from "./llm";
import { FIELD_ON, IMAGES_STORE, KEEP_MIN_CHARS, PLACE_TEXT_MAX, KEEP_IMAGES_MAX, KEEP_IMAGE_MAX_CHARS, KEEP_IMAGE_PX, KEEP_IMAGE_QUALITY, KEPT_STORE, PLANT_SHOTS_MAX, PLANT_SHOT_KEEP_QUALITY, PLANT_SHOT_KEEP_W, SHOTS_STORE } from "../config";

const tell = (tabId: number, msg: unknown) => chrome.tabs.sendMessage(tabId, msg).catch(() => null);

chrome.action.onClicked.addListener(async (tab: { id?: number; windowId: number }) => {
  /* The field is set aside for now (FIELD_ON in config): the icon opens the garden instead. */
  if (!FIELD_ON) { await chrome.tabs.create({ url: chrome.runtime.getURL("index.html") }); return; }
  if (!tab.id) return;
  try {
    const there = await tell(tab.id, { type: "ping" });
    if (there?.open) { await tell(tab.id, { type: "leave" }); return; }
    await allowFraming(tab.id);
    /* A picture of the page as it looks now, used where the page itself can't be moved. */
    const shot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
    if (!there) await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    /* The world kept when you last clicked into a page in this tab, if any. The page itself decides whether it belongs to it. */
    const key = "world:" + tab.id, world = (await chrome.storage.session.get(key))[key] ?? null;
    await tell(tab.id, { type: "enter", shot, world });
  } catch (err) {
    /* Chrome's own pages (new tab, settings, the web store) never allow extensions. */
    console.warn("[encounter] can't run on this page:", err);
    chrome.action.setBadgeText({ tabId: tab.id, text: "×" });
    setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: "" }), 2500);
  }
});

/* Many sites tell browsers not to show them inside another page. While you are off the page in a tab, those
   instructions are removed for frames in that tab only, so the pages in the field can show. The rule is lifted
   again as soon as you step back, or the tab goes anywhere else. */
const FRAMING_HEADERS = ["x-frame-options", "content-security-policy", "content-security-policy-report-only"];
const allowFraming = (tabId: number) => chrome.declarativeNetRequest.updateSessionRules({
  removeRuleIds: [tabId],
  addRules: [{
    id: tabId, priority: 1,
    action: { type: "modifyHeaders", responseHeaders: FRAMING_HEADERS.map(header => ({ header, operation: "remove" })) },
    condition: { tabIds: [tabId], resourceTypes: ["sub_frame"] },
  }],
});
const forbidFraming = (tabId: number) => chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [tabId] }).catch(() => {});
chrome.tabs.onRemoved.addListener((tabId: number) => { void forbidFraming(tabId); void chrome.storage.session.remove("world:" + tabId); });
chrome.tabs.onUpdated.addListener((tabId: number, change: { status?: string }) => { if (change.status === "loading") void forbidFraming(tabId); });

/* Chrome puts an idle worker to sleep after about half a minute, and a search can take longer.
   A small call now and then keeps it awake while a request is out. */
let busy = 0, awake = 0;
async function whileAwake<T>(work: () => Promise<T>): Promise<T> {
  if (!busy++) awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20000) as unknown as number;
  try { return await work(); } finally { if (!--busy) clearInterval(awake); }
}

async function answer(msg: Ask): Promise<Answer<unknown>> {
  if (msg.type === "settings") { chrome.runtime.openOptionsPage(); return { ok: true, value: null }; }
  const { apiKey } = await chrome.storage.local.get("apiKey");
  if (!apiKey) return { ok: false, reason: "nokey", message: "no API key yet" };
  try {
    const value = await whileAwake<unknown>(() => msg.type === "directions"
      ? askDirections(apiKey, msg.page)
      : askArticles(apiKey, msg.page, msg.place, msg.subject, msg.direction, msg.opposite, msg.count, msg.also, msg.alsoOpposite, msg.already));
    return { ok: true, value };
  } catch (err) {
    console.warn("[encounter]", err);
    return { ok: false, reason: "error", message: explain(err) };
  }
}

/** A picture, made w by h pixels, as a JPEG held as text. Anything see-through in it is put on white. */
async function asJpeg(bmp: ImageBitmap, w: number, h: number, quality: number): Promise<string> {
  const cv = new OffscreenCanvas(w, h), ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h);
  const bytes = new Uint8Array(await (await cv.convertToBlob({ type: "image/jpeg", quality })).arrayBuffer());
  let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return "data:image/jpeg;base64," + btoa(s);
}

/* ---------- Keeping a page as a link, and keeping an image ----------
   Words are kept by the page script (keep.ts). A whole page and an image are kept here, because the right-click menu
   answers here and because only this worker may read a picture from another site. Everything stays in this browser. */
type Kept = { id: string; kind?: "link" | "image"; text: string; title: string; url: string; site: string; at: number; src?: string };
type Tab = { id?: number; windowId?: number; title?: string; url?: string };
const KEPT_MAX = 500;
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const readKept = async (): Promise<Kept[]> => (await chrome.storage.local.get(KEPT_STORE))[KEPT_STORE] ?? [];
/** What a kept thing says about the page it is from. A count of notifications at the front of a title ("(3) ") is left off. */
function from(tab: Tab): Omit<Kept, "id" | "kind" | "text" | "at"> | null {
  let u: URL; try { u = new URL(tab.url ?? ""); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  return { title: (tab.title ?? "").replace(/^\(\d+\+?\)\s+/, "").slice(0, 200), url: u.href.split("#")[0], site: u.hostname.replace(/^www\./, "") };
}
type Done = { ok: boolean; already?: boolean };
async function keepLink(tab: Tab): Promise<Done> {
  const page = from(tab); if (!page) return { ok: false };
  try {
    const all = await readKept();
    if (all.some(k => k.kind === "link" && k.url === page.url)) return { ok: false, already: true };
    await chrome.storage.local.set({ [KEPT_STORE]: [...all, { id: newId(), kind: "link", text: "", ...page, at: Date.now() }].slice(-KEPT_MAX) });
    await takeShot(tab.windowId, page.url);   // the page as it looks now, for the branch's picture; the link is kept whether or not this works
    return { ok: true };
  } catch (err) { console.warn("[encounter] couldn't keep this page:", err); return { ok: false }; }
}
/** Keeps an image: a small copy of the picture, and a kept thing that names it. The picture is read from its address;
    if the site won't give it (or it has no address of its own), it is cut out of a picture of the page as it is now. */
async function keepImage(tab: Tab, src: unknown, rect?: { x: number; y: number; w: number; h: number }, vw?: number): Promise<Done> {
  const page = from(tab); if (!page || typeof src !== "string" || !src) return { ok: false };
  try {
    const all = await readKept();
    if (all.some(k => k.kind === "image" && k.src === src && k.url === page.url)) return { ok: false, already: true };
    let bmp: ImageBitmap | null = null;
    if (/^(https?|data):/.test(src)) try { const r = await fetch(src); if (r.ok) bmp = await createImageBitmap(await r.blob()); } catch { /* cut it out of the page instead */ }
    if (!bmp && rect && vw && tab.windowId != null) try {
      const full = await createImageBitmap(await (await fetch(await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" }))).blob()), k = full.width / vw;
      const x = Math.max(0, Math.round(rect.x * k)), y = Math.max(0, Math.round(rect.y * k)), w = Math.min(full.width - x, Math.round(rect.w * k)), h = Math.min(full.height - y, Math.round(rect.h * k));
      if (w > 8 && h > 8) bmp = await createImageBitmap(full, x, y, w, h);
    } catch { /* no picture */ }
    if (!bmp) return { ok: false };
    const k = Math.min(1, KEEP_IMAGE_PX / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const img = await asJpeg(bmp, w, h, KEEP_IMAGE_QUALITY);
    if (img.length > KEEP_IMAGE_MAX_CHARS) return { ok: false };
    const id = newId(), pics: Record<string, { img: string; at: number; w: number; h: number }> = (await chrome.storage.local.get(IMAGES_STORE))[IMAGES_STORE] ?? {};
    pics[id] = { img, at: Date.now(), w, h };
    const item: Kept = { id, kind: "image", text: "", ...page, at: Date.now(), src: src.startsWith("data:") ? "" : src.slice(0, 600) };
    /* The picture first, then the thing that names it, so the garden never meets a branch whose picture has not arrived. */
    await chrome.storage.local.set({ [IMAGES_STORE]: Object.fromEntries(Object.entries(pics).sort((a, b) => b[1].at - a[1].at).slice(0, KEEP_IMAGES_MAX)) });
    await chrome.storage.local.set({ [KEPT_STORE]: [...all, item].slice(-KEPT_MAX) });
    return { ok: true };
  } catch (err) { console.warn("[encounter] couldn't keep this image:", err); return { ok: false }; }
}

/* The right-click menu. One entry for whatever was clicked: the page, an image, or selected words. The page script
   then says on the page that it was kept; on a page it isn't running in (one open since before the extension was
   loaded), the icon shows a tick instead. */
const MENU = { page: "encounter-keep-page", image: "encounter-keep-image", words: "encounter-keep-words" };
function setMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU.page, title: "Add this page to my plant", contexts: ["page", "frame", "video", "audio"], documentUrlPatterns: ["http://*/*", "https://*/*"] });
    chrome.contextMenus.create({ id: MENU.image, title: "Add this image to my plant", contexts: ["image"], documentUrlPatterns: ["http://*/*", "https://*/*"] });
    chrome.contextMenus.create({ id: MENU.words, title: "Add these words to my plant", contexts: ["selection"], documentUrlPatterns: ["http://*/*", "https://*/*"] });
  });
}
chrome.runtime.onInstalled.addListener(setMenu);
chrome.runtime.onStartup.addListener(setMenu);
async function fromMenu(what: string, tab: Tab | undefined, info: { srcUrl?: string; selectionText?: string } = {}) {
  if (!tab?.id) return;
  const mark = (text: string) => { chrome.action.setBadgeText({ tabId: tab.id, text }); setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: "" }), 2500); };
  if (what === MENU.words) {
    if (await tell(tab.id, { type: "encounter:keep-words" })) return;
    /* No page script here: the words are kept as the menu gave them. */
    const page = from(tab), text = (info.selectionText ?? "").replace(/\s+/g, " ").trim().slice(0, PLACE_TEXT_MAX);
    if (!page || text.length < KEEP_MIN_CHARS) { mark("×"); return; }
    await chrome.storage.local.set({ [KEPT_STORE]: [...(await readKept()), { id: newId(), text, ...page, at: Date.now() }].slice(-KEPT_MAX) });
    mark("✓"); return;
  }
  const done = what === MENU.image ? await keepImage(tab, info.srcUrl) : await keepLink(tab);
  if (!(await tell(tab.id, { type: "encounter:kept", ...done }))) mark(done.ok || done.already ? "✓" : "×");
}
chrome.contextMenus.onClicked.addListener((info: { menuItemId: string; srcUrl?: string; selectionText?: string }, tab?: Tab) => { void fromMenu(info.menuItemId, tab, info); });

/** A small picture of the page a passage was just kept from, as it looked at that moment (the highlighted words included).
    It is made small here and kept in this browser only, under the page's address; it is never sent anywhere. */
async function takeShot(windowId: number | undefined, url: unknown): Promise<boolean> {
  if (windowId == null || typeof url !== "string" || !/^https?:/.test(url)) return false;
  try {
    const full: string = await chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 85 });
    const bmp = await createImageBitmap(await (await fetch(full)).blob());
    const w = Math.min(PLANT_SHOT_KEEP_W, bmp.width), h = Math.round((bmp.height * w) / bmp.width);
    const img = await asJpeg(bmp, w, h, PLANT_SHOT_KEEP_QUALITY);
    const all: Record<string, { img: string; at: number }> = (await chrome.storage.local.get(SHOTS_STORE))[SHOTS_STORE] ?? {};
    all[url] = { img, at: Date.now() };
    const newest = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, PLANT_SHOTS_MAX);
    await chrome.storage.local.set({ [SHOTS_STORE]: Object.fromEntries(newest) });
    return true;
  } catch (err) { console.warn("[encounter] no picture of this page:", err); return false; }
}

chrome.runtime.onMessage.addListener((msg: Ask | { type: "rest" }, sender: { tab?: { id?: number } }, reply: (a: Answer<unknown>) => void) => {
  /* Kept in the browser's session storage only: it is gone when the browser closes, and it is never sent anywhere. */
  if ((msg as { type?: string })?.type === "keep") { if (sender.tab?.id) void chrome.storage.session.set({ ["world:" + sender.tab.id]: (msg as unknown as { world: unknown }).world }).then(() => reply({ ok: true } as never)); return true; }
  if (msg?.type === "rest") { if (sender.tab?.id) void forbidFraming(sender.tab.id); return; }
  if ((msg as { type?: string })?.type === "keep-image") { const m = msg as unknown as { src: unknown; rect?: { x: number; y: number; w: number; h: number }; vw?: number }; void keepImage(sender.tab as Tab, m.src, m.rect, m.vw).then(r => reply(r as never)); return true; }
  if ((msg as { type?: string })?.type === "shot") { void takeShot((sender.tab as { windowId?: number } | undefined)?.windowId, (msg as unknown as { url: unknown }).url).then(ok => reply({ ok } as never)); return true; }
  if (msg?.type !== "directions" && msg?.type !== "articles" && msg?.type !== "settings") return;
  void answer(msg as Ask).then(reply);
  return true; // the reply comes later
});
