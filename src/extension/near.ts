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
import { KEEP_INK, KEEP_INK_ON, KEEP_MIN_CHARS, KEPT_STORE, ME_STORE, NEAR_KEPT_DATA, NEAR_KEPT_EACH, NEAR_KEPT_GAP_PX, NEAR_KEPT_MAX, NEAR_KEPT_PEOPLE, NEAR_KEPT_PX, NEAR_KEPT_RETRY_MS, NEAR_KEPT_TINT, PLACE_NAME_MAX, PLACE_TEXT_MAX, NEAR_HOLD_MS, NEAR_HOLD_RADIUS_PX, NEAR_PEEK_SIZE, NEAR_SYNC_MS, NEAR_OPACITY, NEAR_PEEK_PX, NEAR_REST, NEAR_ROOM, NEAR_SIZE_PX, PLACE_BEAT_MS, PLACE_GONE_MS, PLACE_PRESENCE_MS, PLACES_APP_URL, BLOB_RADIUS } from "../config";
import { BLOBS, blobDefs, blobFor as blobOf, blobMarkup } from "../places/blob";
import { grainLayer, linesOf } from "./grain";

type Reader = { pid: string; x: number; y: number; p: number; g: string };
const garden = (hash: string) => chrome.runtime.getURL("index.html") + hash;
const fin = (v: unknown, a: number, b: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a);

/** The page, as two readers must agree on it: its path, and its query without the bits that only track where a click came from. */
function pageKey(at: { pathname: string; search: string } = location) {
  const q = new URLSearchParams(at.search);
  for (const k of [...q.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|ref$|ref_|igshid$|si$)/i.test(k)) q.delete(k);
  q.sort();
  const rest = q.toString();
  return at.pathname.replace(/\/+$/, "") + (rest ? "?" + rest : "");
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
    .one.kept { width: ${NEAR_KEPT_PX}px; transition: opacity .8s ease; }
    .sync { position: fixed; left: -9999px; top: 0; width: 320px; height: 240px; border: 0; visibility: hidden; }
    /* The blob's slow breathing (as BLOB_CSS has it), put on the whole picture here: the browser then turns the finished
       print as it is, and doesn't print the grain afresh on every frame. */
    .one svg { animation: enc-breath 9s ease-in-out infinite alternate; }
    @keyframes enc-breath { from { rotate: -12deg; scale: .95 1.03; } to { rotate: 12deg; scale: 1.05 .97; } }
    @media (prefers-reduced-motion: reduce) { .one svg { animation: none; } }
  </style><div class="all"></div>`;
  const all = root.querySelector(".all") as HTMLElement;
  const drawn = new Map<string, { el: HTMLElement; p: number; x: number; y: number }>();
  let readers: Reader[] = [];
  /* Where your own pointer is, and what it is holding on (see "Looking in"). Set up here because the first word from the
     room can arrive before the rest of this function has run. */
  let cx = innerWidth * NEAR_REST[0], cy = innerHeight * NEAR_REST[1];
  let px = -1e4, py = -1e4;   // your real pointer; far away until it has actually moved on this page
  let holding = "", holdTimer = 0, veil: HTMLElement | null = null;
  /* Passages kept from this page, by anyone (see "What has been kept here"). */
  type Mark = { key: string; who: string; name: string; open: boolean; p: number; text: string; at: number; range: Range | null; el: HTMLElement | null; x: number; y: number };
  let marks: Mark[] = [], me: { id?: string; open?: boolean; name?: string; ink?: string; on?: string } = {};
  const grain = grainLayer("encounter-kept-grain");
  const blobSvg = (p: number) => `<svg viewBox="${-box} ${-box} ${box * 2} ${box * 2}" aria-hidden="true"><defs>${blobDefs()}</defs>${blobMarkup(p)}</svg>`;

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
    /* A keeper's blob stands in the margin beside the first line of what they kept; two beside one line stand side by side. */
    const kh = NEAR_KEPT_PX / 2, beside = new Map<number, number>();
    for (const m of marks) {
      const r = m.range?.getClientRects()[0]; if (!m.el || !r) continue;
      const line = Math.round((r.top + scrollY) / 12), n = beside.get(line) ?? 0; beside.set(line, n + 1);
      m.x = Math.max(kh + 2, r.left - NEAR_KEPT_GAP_PX - kh - n * NEAR_KEPT_PX * 0.55); m.y = r.top + r.height / 2;
      m.el.style.transform = `translate(${Math.round(m.x - kh)}px, ${Math.round(m.y - kh)}px)`;
    }
    /* The kept words carry the same grain as words you have selected (grain.ts). */
    grain.set(marks.flatMap(m => (m.range ? linesOf(m.range) : [])));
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
      el.innerHTML = blobSvg(r.p);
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
  /* Which blob you are: the one that goes with your plant, once the garden has said which plant is yours. */
  let mine = Math.floor(Math.random() * BLOBS.length);
  /* Which plant is yours, and whether your window is open: written by the garden page, read here. */
  const store = (() => { try { return chrome.storage.local; } catch { return null; } })();
  const readMe = async () => { try { me = (await store?.get(ME_STORE))?.[ME_STORE] ?? {}; if (me.id) mine = blobOf(me.id); wearMine(); anchor(); saySoon(); void publishKept(); } catch { /* cut off from the extension */ } };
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
  const heldEl = (id: string) => (id.startsWith("kept:") ? marks.find(m => "kept:" + m.key === id)?.el : drawn.get(id)?.el);
  function letGo() { if (holding) heldEl(holding)?.classList.remove("held"); holding = ""; clearTimeout(holdTimer); }
  function hover() {
    if (veil) return;
    let on = "", plant = "";
    for (const r of readers) { const d = drawn.get(r.pid); if (d && r.g && Math.hypot(px - d.x, py - d.y) < NEAR_HOLD_RADIUS_PX) { on = r.pid; plant = r.g; break; } }
    /* The blob beside a kept passage answers a held pointer too, if its owner's window is open. */
    const by = on ? undefined : marks.find(m => m.el && m.open && m.who !== me.id && Math.hypot(px - m.x, py - m.y) < NEAR_KEPT_PX / 2 + 6);
    if (by) { on = "kept:" + by.key; plant = by.who; }
    if (on === holding) return;
    letGo();
    if (!on) return;
    holding = on; heldEl(on)?.classList.add("held");
    holdTimer = window.setTimeout(() => { letGo(); lookIn(plant); }, NEAR_HOLD_MS);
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

  /* ---------- What has been kept here ----------
     Every passage anyone has kept from this page is marked in the page for whoever reads it next: the words are tinted
     in the keeper's ink and their blob stands beside them. The list is in this page's own shared room, so it is there
     when the keeper is not. What leaves your browser for it: the passages you kept from this page and when, the id of
     your plant, and, only if your window is open, your plant's name. (Lilith, 11 December 2026: always shown, whether
     or not your window is open.) Anyone can write to that room, so what is read back is checked, capped and only ever
     shown as plain text. The page itself is not changed: the tint is laid over its words (CSS highlights). */
  const keptData = playhtml.createPageData<{ by: Record<string, unknown> }>(NEAR_KEPT_DATA, { by: {} });
  const plain = (v: unknown) => { try { return JSON.parse(JSON.stringify(v ?? null)); } catch { return null; } };
  const inks = BLOBS.map((_, i) => "encounter-kept-" + i), MINE = "encounter-kept-mine";
  /* Other people's passages are tinted in their blob's colour. Your own are in your plant's ink, as solid as the words
     you select (keep.ts), so that what you kept looks like what you highlighted. */
  let sheet: CSSStyleSheet | null = null;
  const hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
  function wearMine() {
    try {
      if (!sheet) { sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
      sheet.replaceSync(BLOBS.map((c, i) => `::highlight(${inks[i]}) { background-color: color-mix(in srgb, ${c} ${Math.round(NEAR_KEPT_TINT * 100)}%, transparent); }`).join("\n")
        + `\n::highlight(${MINE}) { background-color: ${hex(me.ink, KEEP_INK)}; color: ${hex(me.on, KEEP_INK_ON)}; }`);
    } catch { /* an old browser: the blobs still stand by the words */ }
  }
  wearMine();

  /** Finds each passage in the page's words. White space is left out of the comparison, since a selection and the page's
      own text disagree about it. A passage that isn't found whole is looked for by its first and last words. */
  function find(texts: string[]): (Range | null)[] {
    const nodes: Text[] = [], inNode: number[] = [], at: number[] = [], shown = new WeakMap<Element, boolean>();
    let hay = "";
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
      const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA)$/.test(el.tagName)) continue;
      let ok = shown.get(el); if (ok === undefined) { ok = el.checkVisibility?.() ?? true; shown.set(el, ok); }
      if (!ok) continue;
      const s = n.data, k = nodes.push(n) - 1;
      for (let i = 0; i < s.length; i++) { const c = s[i]; if (c.trim()) { hay += c; inNode.push(k); at.push(i); } }
    }
    const span = (a: number, b: number) => { const r = document.createRange(); r.setStart(nodes[inNode[a]], at[a]); r.setEnd(nodes[inNode[b]], at[b] + 1); return r; };
    return texts.map(t => {
      const need = t.replace(/\s+/g, ""); if (!need) return null;
      const i = hay.indexOf(need); if (i >= 0) return span(i, i + need.length - 1);
      if (need.length < 60) return null;
      const a = hay.indexOf(need.slice(0, 30)), b = a < 0 ? -1 : hay.indexOf(need.slice(-30), a);
      return a >= 0 && b > a && b - a < need.length * 1.5 ? span(a, b + 29) : null;
    });
  }
  function anchor() {
    const found = document.body ? find(marks.map(m => m.text)) : [];
    try { for (const name of [...inks, MINE]) CSS.highlights.delete(name); } catch { /* no highlights here */ }
    marks.forEach((m, i) => {
      m.range = found[i] ?? null;
      if (!m.range) { m.el?.remove(); m.el = null; return; }
      try { const ink = m.who === me.id ? MINE : inks[m.p], h = CSS.highlights.get(ink) ?? new Highlight(); h.add(m.range); CSS.highlights.set(ink, h); } catch { /* no highlights here */ }
      if (m.el) return;
      const el = m.el = document.createElement("div");
      el.className = "one kept"; el.innerHTML = blobSvg(m.p); all.append(el);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
    });
    if (marks.some(m => m.el) && !host.isConnected) document.documentElement.append(host);
    place(); hover();
  }
  let keptSig = "", again = 0;
  function readKept() {
    const next: Mark[] = [];
    for (const [who, v] of Object.entries((plain(keptData.getData())?.by ?? {}) as Record<string, Record<string, unknown>>).slice(0, NEAR_KEPT_PEOPLE)) {
      if (!/^p[a-z0-9]{6,20}$/.test(who) || !v || typeof v !== "object" || !Array.isArray(v.items)) continue;
      const name = typeof v.name === "string" ? v.name.replace(/[\u0000-\u001f]/g, "").slice(0, PLACE_NAME_MAX).trim() : "";
      for (const it of (v.items as Record<string, unknown>[]).slice(-NEAR_KEPT_EACH)) {
        const text = typeof it?.text === "string" ? it.text.slice(0, PLACE_TEXT_MAX) : ""; if (text.length < KEEP_MIN_CHARS) continue;
        next.push({ key: who + "/" + String(it.id ?? "").slice(0, 40), who, name, open: v.open === true, p: blobOf(who), text, at: fin(it.at, 0, Date.now()), range: null, el: null, x: -1e4, y: -1e4 });
      }
    }
    next.splice(NEAR_KEPT_MAX);
    const sig = JSON.stringify(next.map(m => [m.key, m.text, m.name, m.open, m.at]));
    if (sig === keptSig) return;
    keptSig = sig;
    for (const m of marks) m.el?.remove();
    marks = next; anchor();
    /* A page that is still filling in its words gets a second look. */
    clearTimeout(again); again = window.setTimeout(anchor, NEAR_KEPT_RETRY_MS);
  }
  /* Nothing is written beside a kept passage (Lilith, 11 December 2026). Click the tinted words and you are in the
     keeper's plant: theirs opens over the page if their window is open, and your own opens in the garden. A link inside
     the words still works as a link, and dragging to select them is not a click. */
  const enters = (m: Mark) => m.who === me.id || m.open;
  function markAt(x: number, y: number) {
    return marks.find(m => {
      if (!m.range || !enters(m)) return false;
      const b = m.range.getBoundingClientRect(); if (x < b.left || x > b.right || y < b.top || y > b.bottom) return false;
      return [...m.range.getClientRects()].some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
    });
  }
  const plainWords = (t: EventTarget | null) => t instanceof Element && !t.closest("a, button, input, textarea, select, summary, [contenteditable=''], [contenteditable='true']");
  let pointing = false;
  addEventListener("pointermove", e => {
    const on = !veil && plainWords(e.target) && !!markAt(e.clientX, e.clientY);
    if (on === pointing) return;
    pointing = on;
    if (on) document.documentElement.style.setProperty("cursor", "pointer"); else document.documentElement.style.removeProperty("cursor");
  }, { passive: true, capture: true });
  addEventListener("click", e => {
    if (veil || e.button !== 0 || !plainWords(e.target) || !getSelection()?.isCollapsed) return;
    const m = markAt(e.clientX, e.clientY); if (!m) return;
    e.preventDefault(); e.stopPropagation();
    if (m.who === me.id) window.open(garden("#/mine"), "_blank", "noopener"); else lookIn(m.who);
  }, true);

  /** Puts what you have kept from this page into the page's room, and takes out what you no longer keep. */
  async function publishKept() {
    const id = me.id; if (!id || !/^p[a-z0-9]{6,20}$/.test(id)) return;
    let all: { id?: string; text?: string; url?: string; at?: number }[] = [];
    try { all = (await store?.get(KEPT_STORE))?.[KEPT_STORE] ?? []; } catch { return; }
    /* Only passages: a page kept as a link, or an image, has no words to mark here. */
    const here = pageKey(), items = all.filter(it => { if ((it.text ?? "").length < KEEP_MIN_CHARS) return false; try { const u = new URL(it.url ?? ""); return u.hostname === location.hostname && pageKey(u) === here; } catch { return false; } })
      .slice(-NEAR_KEPT_EACH).map(it => ({ id: String(it.id ?? "").slice(0, 40), text: String(it.text ?? "").slice(0, PLACE_TEXT_MAX), at: it.at ?? 0 }));
    const next = items.length ? { items, open: !!me.open, ...(me.open && me.name ? { name: me.name.slice(0, PLACE_NAME_MAX) } : {}) } : null;
    const was = plain(keptData.getData())?.by?.[id] ?? null;
    if (JSON.stringify(was) === JSON.stringify(next)) return;
    keptData.setData(d => { if (!d.by) d.by = {}; if (next) d.by[id] = next; else delete d.by[id]; });
  }
  keptData.onUpdate(readKept); readKept();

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
      if (KEPT_STORE in changes) { grow(); void publishKept(); }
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
