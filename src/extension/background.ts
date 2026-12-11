/* The extension's background worker.
   - Clicking the Encounter icon steps off the page in that tab, or steps back if you are already off it.
     The click gives access to that one tab only (activeTab); no other site is touched.
   - It holds the API key and makes the LLM calls, so the key never enters a web page. */
import type { Answer, Ask } from "../directions/types";
import { askArticles, askDirections, explain } from "./llm";
import { FIELD_ON, PLANT_SHOTS_MAX, PLANT_SHOT_KEEP_QUALITY, PLANT_SHOT_KEEP_W, SHOTS_STORE } from "../config";

const tell = (tabId: number, msg: unknown) => chrome.tabs.sendMessage(tabId, msg).catch(() => null);

chrome.action.onClicked.addListener(async (tab: { id?: number; windowId: number }) => {
  /* The field is set aside for now (FIELD_ON in config): the icon opens the garden instead. */
  if (!FIELD_ON) { await chrome.tabs.create({ url: chrome.runtime.getURL("places.html") }); return; }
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

/** A small picture of the page a passage was just kept from, as it looked at that moment (the highlighted words included).
    It is made small here and kept in this browser only, under the page's address; it is never sent anywhere. */
async function takeShot(windowId: number | undefined, url: unknown): Promise<boolean> {
  if (windowId == null || typeof url !== "string" || !/^https?:/.test(url)) return false;
  try {
    const full: string = await chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 85 });
    const bmp = await createImageBitmap(await (await fetch(full)).blob());
    const w = Math.min(PLANT_SHOT_KEEP_W, bmp.width), h = Math.round((bmp.height * w) / bmp.width);
    const cv = new OffscreenCanvas(w, h); cv.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    const bytes = new Uint8Array(await (await cv.convertToBlob({ type: "image/jpeg", quality: PLANT_SHOT_KEEP_QUALITY })).arrayBuffer());
    let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    const all: Record<string, { img: string; at: number }> = (await chrome.storage.local.get(SHOTS_STORE))[SHOTS_STORE] ?? {};
    all[url] = { img: "data:image/jpeg;base64," + btoa(s), at: Date.now() };
    const newest = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, PLANT_SHOTS_MAX);
    await chrome.storage.local.set({ [SHOTS_STORE]: Object.fromEntries(newest) });
    return true;
  } catch (err) { console.warn("[encounter] no picture of this page:", err); return false; }
}

chrome.runtime.onMessage.addListener((msg: Ask | { type: "rest" }, sender: { tab?: { id?: number } }, reply: (a: Answer<unknown>) => void) => {
  /* Kept in the browser's session storage only: it is gone when the browser closes, and it is never sent anywhere. */
  if ((msg as { type?: string })?.type === "keep") { if (sender.tab?.id) void chrome.storage.session.set({ ["world:" + sender.tab.id]: (msg as unknown as { world: unknown }).world }).then(() => reply({ ok: true } as never)); return true; }
  if (msg?.type === "rest") { if (sender.tab?.id) void forbidFraming(sender.tab.id); return; }
  if ((msg as { type?: string })?.type === "shot") { void takeShot((sender.tab as { windowId?: number } | undefined)?.windowId, (msg as unknown as { url: unknown }).url).then(ok => reply({ ok } as never)); return true; }
  if (msg?.type !== "directions" && msg?.type !== "articles" && msg?.type !== "settings") return;
  void answer(msg as Ask).then(reply);
  return true; // the reply comes later
});
