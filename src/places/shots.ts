/* Pictures of the pages your passages are from.
   A picture is a small screenshot taken when the passage was kept. It stays in this browser (localStorage) under the
   page's address and is never sent to anyone: a screenshot shows whatever was on your screen. */
import { PLANT_SHOTS_MAX, PLANT_SHOT_MAX_CHARS, SHOTS_STORE } from "../config";
import greatwork from "./starter-shots/greatwork.jpg?inline";
import tinydesk from "./starter-shots/tinydesk.jpg?inline";
import lastlecture from "./starter-shots/lastlecture.jpg?inline";

const STORE = "encounter-place-shots";
type Shots = Record<string, { img: string; at: number }>;
const read = (): Shots => { try { return JSON.parse(localStorage.getItem(STORE) ?? "{}") ?? {}; } catch { return {}; } };
const ok = (img: unknown): img is string => typeof img === "string" && img.length <= PLANT_SHOT_MAX_CHARS && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img);

/* The extension takes the pictures (chrome.storage.local). When this page is the extension's own it reads them itself;
   when it is an ordinary web page (in development) the extension's script on the page hands them over. */
/* Pictures that come with the build, for Lilith's starter links (starter.json). They were taken of the public pages in
   a clean test browser, signed in to nothing, so they show nobody's screen. A picture you take yourself comes first.
   The Atlantic page has none: the site refuses automated visits. */
const BUILT: Shots = {
  "https://www.paulgraham.com/greatwork.html": { img: greatwork, at: 0 },
  "https://www.youtube.com/watch?v=rGyQHyDMZZI": { img: tinydesk, at: 0 },
  "https://www.youtube.com/watch?v=ji5_MqicxSo": { img: lastlecture, at: 0 },
};
let fromExtension: Shots = {};
const take = (shots: unknown) => { if (shots && typeof shots === "object") fromExtension = shots as Shots; };
if (typeof window !== "undefined") {
  let store: { get: (k: string) => Promise<Record<string, unknown>> } | null = null;
  try { store = typeof chrome !== "undefined" && chrome.storage?.local ? chrome.storage.local : null; } catch { /* not in the extension */ }
  if (store) {
    const load = async () => { try { take((await store!.get(SHOTS_STORE))[SHOTS_STORE]); } catch { /* cut off from the extension */ } };
    try { chrome.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => { if (area === "local" && SHOTS_STORE in changes) void load(); }); } catch { /* cut off */ }
    void load();
  } else addEventListener("message", e => { if (e.source === window && e.data?.type === "encounter-places:shots") take(e.data.shots); });
}
/** An address without its fragment and without a trailing slash, so the same page is found however it was written down. */
const plain = (url: string) => url.split("#")[0].replace(/\/$/, "");

/** The picture kept for a page, if there is one. */
export function shotOf(url?: string): string | null {
  if (!url) return null;
  const want = plain(url);
  for (const all of [fromExtension, read(), BUILT]) for (const [at, s] of Object.entries(all)) if (plain(at) === want && s && ok(s.img)) return s.img;
  return null;
}
/** Keeps a picture for a page. Only a small picture held as data is taken; the oldest are dropped past the limit. */
export function saveShot(url: string, img: string): boolean {
  if (!url || !ok(img)) return false;
  const all = read(); all[url] = { img, at: Date.now() };
  const keep = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, PLANT_SHOTS_MAX);
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(keep))); return true; } catch { return false; }
}
