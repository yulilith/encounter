/* Other readers. This script runs on every ordinary web page (see content_scripts in extension/manifest.json). If someone
   else with Encounter has the same page open right now, they show as one small soft blob about where they are on the page,
   and you show as one to them. Nobody has a name, nothing is written beside a blob, and its tint is picked afresh on
   every page load.

   What leaves the browser, and only while the tab is on screen:
   - to the public playhtml server, the room you join. playhtml puts the site's name (location.hostname) at the front of
     every room, so the server learns which site you are on. The rest of the room is the page's path, scrambled
     (see `scramble`), so the path is not sent in a readable form. Scrambling is not secrecy: someone who already knows
     an address can work out its room.
   - to the other readers of that same page: how far across and down the page you are, which of six blobs you are, and,
     only if you have opened your window in the garden, the id of your plant (so they can look in).
   Nothing you read, select or type is sent by this script. playhtml also keeps a random per-site identity in that site's localStorage.

   Looking in: hold your pointer on a blob whose owner has their window open and their plant opens over the page (the
   garden's own page, in a frame). Esc, the cross or a click beside it closes it.

   Growing: when you keep a highlight, the garden is loaded out of sight for a few seconds, so the passage becomes a
   branch of your plant straight away (and, if your window is open, other people see it).

   The garden page has its own way of showing people, so this script stays out of it. */
import { playhtml } from "playhtml";
import { KEPT_STORE, ME_STORE, NEAR_HOLD_MS, NEAR_HOLD_RADIUS_PX, NEAR_PEEK_SIZE, NEAR_SYNC_MS, NEAR_OPACITY, NEAR_PEEK_PX, NEAR_REST, NEAR_ROOM, NEAR_SIZE_PX, PLACE_BEAT_MS, PLACE_GONE_MS, PLACE_PRESENCE_MS, PLACES_APP_URL, BLOB_RADIUS } from "../config";
import { BLOBS, BLOB_CSS, blobDefs, blobMarkup } from "../places/blob";

type Reader = { pid: string; x: number; y: number; p: number; g: string };
const garden = (hash: string) => chrome.runtime.getURL("places.html") + hash;
const fin = (v: unknown, a: number, b: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a);

/** The page, as two readers must agree on it: its path, and its query without the bits that only track where a click came from. */
function pageKey() {
  const q = new URLSearchParams(location.search);
  for (const k of [...q.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|ref$|ref_|igshid$|si$)/i.test(k)) q.delete(k);
  q.sort();
  const rest = q.toString();
  return location.pathname.replace(/\/+$/, "") + (rest ? "?" + rest : "");
}
/** A short scramble of some text (cyrb53). The same text always gives the same letters; the text can't be read back from them. */
function scramble(s: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

function start() {
  /* ---------- Drawing ---------- */
  const host = document.createElement("encounter-near");
  host.style.cssText = "all: initial; position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 2147483645; pointer-events: none;";
  const root = host.attachShadow({ mode: "closed" });
  const half = NEAR_SIZE_PX / 2, box = BLOB_RADIUS * 1.28;
  root.innerHTML = `<style>
    .one { position: fixed; left: 0; top: 0; width: ${NEAR_SIZE_PX}px; pointer-events: none; opacity: 0;
           transition: transform .7s cubic-bezier(.2, .7, .3, 1), opacity .8s ease; will-change: transform; }
    .one.in { opacity: ${NEAR_OPACITY}; }
    .still .one { transition: opacity .8s ease; }
    .one svg { display: block; width: 100%; height: auto; overflow: visible; transition: transform .5s cubic-bezier(.2, .8, .2, 1); }
    .one.held svg { transform: scale(1.55); transition: transform ${NEAR_HOLD_MS}ms cubic-bezier(.3, 0, .6, 1); }
    .veil { position: fixed; inset: 0; pointer-events: auto; background: rgba(19, 19, 19, 0); transition: background .45s ease; }
    .veil.in { background: rgba(19, 19, 19, .42); }
    .veil iframe { position: fixed; left: 50%; top: 50%; width: min(${NEAR_PEEK_SIZE[0]}px, calc(100vw - 48px)); height: min(${NEAR_PEEK_SIZE[1]}px, calc(100vh - 48px));
                   border: 0; border-radius: 28px; background: #131313; box-shadow: 0 24px 80px rgba(0, 0, 0, .45); color-scheme: normal;
                   transform: translate(-50%, -50%) scale(.2); opacity: 0; transition: transform .55s cubic-bezier(.2, .8, .2, 1.05), opacity .35s ease; }
    .veil.in iframe { transform: translate(-50%, -50%) scale(1); opacity: 1; }
    .sync { position: fixed; left: -9999px; top: 0; width: 320px; height: 240px; border: 0; visibility: hidden; }
    ${BLOB_CSS}
  </style><div class="all"></div>`;
  const all = root.querySelector(".all") as HTMLElement;
  const drawn = new Map<string, { el: HTMLElement; p: number; x: number; y: number }>();
  let readers: Reader[] = [];
  /* Where your own pointer is, and what it is holding on (see "Looking in"). Set up here because the first word from the
     room can arrive before the rest of this function has run. */
  let cx = innerWidth * NEAR_REST[0], cy = innerHeight * NEAR_REST[1];
  let px = -1e4, py = -1e4;   // your real pointer; far away until it has actually moved on this page
  let holding = "", holdTimer = 0, veil: HTMLElement | null = null;

  function place() {
    const doc = document.documentElement, w = Math.max(doc.scrollWidth, innerWidth), h = Math.max(doc.scrollHeight, innerHeight);
    for (const r of readers) {
      const d = drawn.get(r.pid); if (!d) continue;
      /* Someone further up or down the page than your screen reaches stays in sight, peeking in at that edge. */
      const x = Math.min(innerWidth - NEAR_PEEK_PX, Math.max(NEAR_PEEK_PX, r.x * w - scrollX));
      const y = Math.min(innerHeight + half - NEAR_PEEK_PX, Math.max(NEAR_PEEK_PX - half, r.y * h - scrollY));
      d.x = x; d.y = y;
      d.el.style.transform = `translate(${Math.round(x - half)}px, ${Math.round(y - half)}px)`;
    }
  }
  function draw() {
    const here = new Set(readers.map(r => r.pid));
    for (const [pid, d] of drawn) if (!here.has(pid)) { d.el.classList.remove("in"); setTimeout(() => d.el.remove(), 900); drawn.delete(pid); }
    for (const r of readers) {
      const was = drawn.get(r.pid);
      if (was && was.p === r.p) continue;
      was?.el.remove();
      const el = document.createElement("div");
      el.className = "one";
      el.innerHTML = `<svg viewBox="${-box} ${-box} ${box * 2} ${box * 2}" aria-hidden="true"><defs>${blobDefs()}</defs>${blobMarkup(r.p)}</svg>`;
      all.append(el); drawn.set(r.pid, { el, p: r.p, x: -9999, y: -9999 });
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
    }
    if (readers.length && !host.isConnected) document.documentElement.append(host);
    place(); hover();
  }
  let stillTimer = 0;
  const moved = () => { all.classList.add("still"); place(); clearTimeout(stillTimer); stillTimer = window.setTimeout(() => all.classList.remove("still"), 160); };

  /* ---------- Who is here ----------
     The room keeps a person's last word long after their page has gone, so each reader sends a beat while their tab is on
     screen, takes themself out when it is hidden, and is dropped by everyone else once their beat has stopped. */
  const people = playhtml.people;
  const seen = new Map<string, { sig: string; at: number }>();
  let everyone: { pid: string; isMe: boolean; presence: Record<string, unknown> }[] = [];
  function read() {
    const now = Date.now(), next: Reader[] = [], pids = new Set<string>();
    for (const p of everyone) {
      const v = p.presence?.read as Record<string, unknown> | undefined;
      if (p.isMe || !v || typeof v.x !== "number") continue;
      pids.add(p.pid);
      const sig = JSON.stringify(v), was = seen.get(p.pid);
      if (!was || was.sig !== sig) seen.set(p.pid, { sig, at: now });
      if (now - seen.get(p.pid)!.at > PLACE_GONE_MS) continue;
      next.push({ pid: p.pid, x: fin(v.x, 0, 1), y: fin(v.y, 0, 1), p: Math.round(fin(v.p, 0, 99)), g: typeof v.g === "string" && /^[\w-]{1,40}$/.test(v.g) ? v.g : "" });
    }
    for (const pid of seen.keys()) if (!pids.has(pid)) seen.delete(pid);
    readers = next.slice(0, 12);
    draw();
  }
  people.onChange("read", list => { everyone = list as typeof everyone; read(); });

  /* ---------- Where you are ---------- */
  const mine = Math.floor(Math.random() * BLOBS.length);
  /* Which plant is yours, and whether your window is open: written by the garden page, read here. */
  let me: { id?: string; open?: boolean } = {};
  const store = (() => { try { return chrome.storage.local; } catch { return null; } })();
  const readMe = async () => { try { me = (await store?.get(ME_STORE))?.[ME_STORE] ?? {}; saySoon(); } catch { /* cut off from the extension */ } };
  let beat = 0, sentAt = 0, later = 0;
  const say = () => {
    sentAt = performance.now();
    if (document.hidden) { people.setMyPresence("read", null); return; }
    const doc = document.documentElement, w = Math.max(doc.scrollWidth, innerWidth), h = Math.max(doc.scrollHeight, innerHeight);
    people.setMyPresence("read", { x: Math.round(((cx + scrollX) / w) * 1e4) / 1e4, y: Math.round(((cy + scrollY) / h) * 1e4) / 1e4, p: mine, n: beat, ...(me.open && me.id ? { g: me.id } : {}) });
  };
  const saySoon = () => {
    const wait = PLACE_PRESENCE_MS - (performance.now() - sentAt);
    if (wait <= 0) say(); else { clearTimeout(later); later = window.setTimeout(say, wait); }
  };
  const point = (e: PointerEvent) => { cx = px = e.clientX; cy = py = e.clientY; saySoon(); hover(); };

  /* ---------- Looking in ----------
     Hold your pointer on a blob and it swells; hold on, and you are looking through that person's window. Only a blob
     whose owner has their window open answers. Moving away lets it go. */
  function letGo() { if (holding) drawn.get(holding)?.el.classList.remove("held"); holding = ""; clearTimeout(holdTimer); }
  function hover() {
    if (veil) return;
    let on = "";
    for (const r of readers) { const d = drawn.get(r.pid); if (d && r.g && Math.hypot(px - d.x, py - d.y) < NEAR_HOLD_RADIUS_PX) { on = r.pid; break; } }
    if (on === holding) return;
    letGo();
    if (!on) return;
    holding = on; drawn.get(on)!.el.classList.add("held");
    holdTimer = window.setTimeout(() => { const r = readers.find(r => r.pid === on); letGo(); if (r?.g) lookIn(r.g); }, NEAR_HOLD_MS);
  }
  function lookIn(id: string) {
    if (veil) return;
    const v = document.createElement("div"); v.className = "veil";
    const frame = document.createElement("iframe");
    frame.src = garden("#/p/" + encodeURIComponent(id) + "/peek"); frame.title = "Encounter: someone's plant";
    v.append(frame); root.append(v); veil = v;
    if (!host.isConnected) document.documentElement.append(host);
    v.addEventListener("click", e => { if (e.target === v) shut(); });
    requestAnimationFrame(() => requestAnimationFrame(() => v.classList.add("in")));
  }
  function shut() {
    const v = veil; if (!v) return;
    veil = null; v.classList.remove("in"); setTimeout(() => v.remove(), 500);
  }
  document.documentElement.addEventListener("pointerleave", () => { px = py = -1e4; hover(); });
  addEventListener("keydown", e => { if (veil && e.key === "Escape") { e.stopPropagation(); shut(); } }, true);
  addEventListener("message", e => { if (veil && e.data?.type === "encounter-near:close" && e.origin === new URL(garden("")).origin) shut(); });

  /* ---------- Growing ----------
     A highlight you just kept on this page: the garden is loaded out of sight for a moment, takes the passage in, and
     your plant has its new branch before you next look at it. Only the tab you are in does this. */
  let syncing: HTMLIFrameElement | null = null;
  function grow() {
    if (document.hidden || !document.hasFocus() || syncing) return;
    const frame = syncing = document.createElement("iframe");
    frame.className = "sync"; frame.src = garden("#/sync"); frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1;
    root.append(frame);
    if (!host.isConnected) document.documentElement.append(host);
    setTimeout(() => { frame.remove(); syncing = null; }, NEAR_SYNC_MS);
  }
  try {
    chrome.storage.onChanged.addListener((changes: Record<string, unknown>, area: string) => {
      if (area !== "local") return;
      if (ME_STORE in changes) void readMe();
      if (KEPT_STORE in changes) grow();
    });
  } catch { /* cut off from the extension */ }
  void readMe();
  addEventListener("pointermove", point, { passive: true, capture: true });
  addEventListener("pointerdown", point, { passive: true, capture: true });
  addEventListener("scroll", () => { moved(); saySoon(); hover(); }, { passive: true, capture: true });
  addEventListener("resize", () => { moved(); saySoon(); }, { passive: true });
  setInterval(() => { if (!document.hidden) { beat++; say(); } read(); }, PLACE_BEAT_MS);
  document.addEventListener("visibilitychange", say);
  addEventListener("pagehide", () => people.setMyPresence("read", null));
  addEventListener("pageshow", say);
  say();
}

/* Only the page itself (not frames inside it), only real web pages, and only once the tab has actually been looked at. */
let begun = false;
function begin() {
  if (begun || document.hidden) return;
  begun = true;
  try {
    void playhtml.init({ room: () => NEAR_ROOM + scramble(pageKey()), onError: () => { /* alone on this page; nothing to show */ } });
    void playhtml.ready.then(start, () => { /* the room can't be reached */ });
  } catch { /* the room can't be reached */ }
}
if (window.top === window && /^https?:$/.test(location.protocol) && location.href.split(/[?#]/)[0] !== PLACES_APP_URL) {
  if (document.hidden) document.addEventListener("visibilitychange", begin); else begin();
}
