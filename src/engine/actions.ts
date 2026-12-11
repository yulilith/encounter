/* Enter, leave, meet, open. Ported from the reference. */
import { GUIDE_OPENS, GUIDE_STORE, PLANT_DROP, PLANT_ROW, PLANT_SPACING, STEER_ARMS_AT_START, TOAST_MS, WALK_MIN_POINTS } from "../config";
import { leaveLine, linesFor, saveWalk } from "../shared/store";
import { CARDS, coarse, S, type Card } from "./state";
import { $, activeEl, host } from "../host";
import { ui } from "./ui";
import { HOMESPACE_ON } from "../config";
import { HS, remember } from "../homespace/state";

let toastTimer = 0;
export function toast(text: string) {
  ui.set({ toast: text, toastOn: true });
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ui.set({ toastOn: false }), TOAST_MS);
}

export const isTyping = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);

/** From here on the cursor steers. */
export function arm() {
  if (S.armed) return;
  S.armed = true; ui.set({ armed: true });
}

/* The guide: the card that says what the field is and what the four sides mean. Whether it has been seen is kept in this
   browser only: in the extension's own storage, never the storage of the site you happen to be on. */
let guideSeen: boolean | null = null;
const guideStore = () => (typeof chrome !== "undefined" && chrome.storage?.local ? chrome.storage.local : null);
async function hasSeenGuide(): Promise<boolean> {
  try {
    const store = guideStore();
    if (store) return !!(await store.get(GUIDE_STORE))[GUIDE_STORE];
    /* Only the web app and the development page get here; the extension always has its own storage. */
    return !!localStorage.getItem(GUIDE_STORE);
  } catch { return true; }
}
export function openGuide() {
  if (!S.mode || S.into) return;
  ui.set({ guide: true, detail: null });
}
export function closeGuide() {
  if (!ui.get().guide) return;
  ui.set({ guide: false });
  if (guideSeen) return;
  guideSeen = true;
  try { const store = guideStore(); if (store) void store.set({ [GUIDE_STORE]: true }); else localStorage.setItem(GUIDE_STORE, "1"); } catch { /* it will open once more next time */ }
}
export const toggleGuide = () => (ui.get().guide ? closeGuide() : openGuide());
/** Opens the guide by itself as you step off, if this browser has not seen it (or it is set to open every time). */
async function guideOnEnter() {
  if (!host.extension || GUIDE_OPENS === "never") return;
  if (GUIDE_OPENS === "first") { guideSeen ??= await hasSeenGuide(); if (guideSeen) return; }
  openGuide();
}

export function enter() {
  if (S.mode) return;
  host.resting = false;
  /* The cursor is wherever it was left (by the toolbar icon, usually), so it does not steer yet. On a touch screen there is no cursor to wait for. */
  S.armed = !STEER_ARMS_AT_START || coarse; S.ptrFresh = false;
  S.into = null; S.gone = false; S.view = S.viewTo = 1; S.goTo = null;
  S.mode = true; S.moved = false; S.lateral = 0; S.hold = null; S.stroke.done = true; S.stroke.n = 0; S.enteredAt = performance.now();
  for (const n of S.drops) { n.x = S.ptr.x; n.y = S.ptr.y; n.vx = n.vy = 0; }
  S.wake = []; S.lastStamp.x = S.cam.x; S.lastStamp.y = S.cam.y; S.myWalk = [[0, 0]]; S.walkSaved = 0; S.walkMet = []; S.tracesLeft = 0;
  CARDS.forEach(c => { c.trip = false; c.skip = false; });
  $("space").classList.remove("into"); $("space").classList.add("out");
  ui.set({ mode: true, whisper: true, toastOn: false, summaryOn: false, armed: S.armed, guide: false });
  void guideOnEnter();
}

export function exit() {
  if (!S.mode) return;
  leaveHome();
  S.into = null;
  S.mode = false; S.met = null; S.hold = null; S.flow.x = S.flow.y = 0; S.wheel.x = S.wheel.y = 0; S.keys.clear();
  $("space").classList.remove("out");
  ui.set({ mode: false, whisper: false, traceOpen: false, detail: null });
  closeGuide();
  const a = activeEl(); if (a instanceof HTMLElement) a.blur();
  showSummary();
  saveMyWalk();
}

/** Saves the part of your walk that hasn't been saved yet, so it wears the ground for whoever comes next. */
export function saveMyWalk() {
  const fresh = S.myWalk.slice(S.walkSaved);
  if (fresh.length < WALK_MIN_POINTS) return;
  saveWalk(fresh);
  S.walkSaved = S.myWalk.length - 1;
}

export const toggle = () => (S.mode ? exit() : enter());

/** Goes to your home space. The field stays as it is, and you come back to where you left it. */
export function goHome() {
  if (!HOMESPACE_ON || HS.on || !S.mode || S.into) return;
  release(); arm(); closeGuide();
  HS.on = true; S.hold = null; S.keys.clear(); S.moved = false;
  $("space").classList.add("athome");
  ui.set({ atHome: true, whisper: !HS.visited, detail: null, traceOpen: false });
  HS.visited = true;
}
export function leaveHome() {
  if (!HS.on) return;
  HS.on = false; HS.drag = null; HS.hover = null; S.keys.clear();
  $("space").classList.remove("athome");
  ui.set({ atHome: false, whisper: false });
}
export const toggleHome = () => (HS.on ? leaveHome() : goHome());

export function meet(c: Card, ux = 0, uy = 0) {
  if (S.met && S.met !== c) S.met.skip = true;
  S.met = c; S.hold = null; S.metAt = performance.now(); S.relaxed = false; S.metDir.x = ux; S.metDir.y = uy;
  c.seen = true; c.el.classList.add("met");
  if (!c.trip) { c.trip = true; S.walkMet.push(c); }
  /* What you meet waits on the shelf of your home space, where you can keep it. */
  remember(c);
  /* Lines left on things belong to the shared layer, which the extension leaves out for now. */
  ui.set({ traceOpen: !host.extension && !c.leftTrace });
}

/** Turning away, pushing on, or a timeout lets go of what you met. */
export function release() {
  if (!S.met) return;
  S.met.skip = true; S.met = null;
  const a = activeEl(); if (a instanceof HTMLElement && a.id === "traceIn") a.blur();
  ui.set({ detail: null, traceOpen: false });
}

/** Opens what you met. A real page in the field is entered: it grows to fill the screen, the reverse of stepping off. */
export function openDetail(c: Card) {
  if (c.dir) {
    if (c.link && !S.into) {
      closeGuide();
      S.into = c; S.gone = false; $("space").classList.add("into"); S.hold = null; S.keys.clear(); ui.set({ whisper: false });
      /* A page entered while it is still loading shows what it has, so it is not an empty box that grows. */
      c.el?.querySelector("iframe")?.classList.add("shown");
    }
    return;
  }
  ui.set({ detail: c.id });
}
export const closeDetail = () => ui.set({ detail: null });

/** "Walk on to" in the reading panel. */
export function walkOnTo(c: Card) { closeDetail(); meet(c, 0, 0); }

export function plantLine(text: string) {
  const v = text.trim(), c = S.met;
  if (!v || !c) return;
  ui.set({ traceOpen: false });
  /* Its sprout stands under the card, beside the ones already there. */
  const beside = linesFor(c.id).length % PLANT_ROW;
  const ok = leaveLine(c.id, c.x - c.w / 2 + 60 + beside * PLANT_SPACING, c.y + c.h / 2 + PLANT_DROP, v);
  if (ok) { S.tracesLeft++; c.leftTrace = true; toast("left. the next walker will find it here."); }
}

/* What came back with you. */
function showSummary() {
  const things = S.walkMet;
  if (!things.length && S.myWalk.length < WALK_MIN_POINTS) return;
  const strands = new Set(things.flatMap(c => c.strands));
  const mins = Math.max(1, Math.round((performance.now() - S.enteredAt) / 60000));
  const line = `${mins} minute${mins > 1 ? "s" : ""} off the page · ${things.length} thing${things.length === 1 ? "" : "s"} met`
    + (host.extension ? "" : ` · ${strands.size} strand${strands.size === 1 ? "" : "s"} crossed`)
    + (S.tracesLeft ? ` · ${S.tracesLeft} line${S.tracesLeft > 1 ? "s" : ""} left behind` : "");
  ui.set({
    summaryOn: true,
    summary: { line, things: things.map(c => c.id), kept: things.map(c => ({ title: c.title, src: c.src ?? "", link: c.link })), walk: S.myWalk.slice(), met: things.map(c => [c.x, c.y]) },
  });
}
