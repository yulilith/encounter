/* Keys, pointer, touch and trackpad. Ported from the reference. */
import {
  CLICK_FOCUS, CLICK_SLOP, DRAG, HOLD_CANCEL_PX, HOLD_IGNORE_MAG, PEEK_MS, POINTER_GAIN, STROKE_GAP_MS,
  SWIPE_BIAS, SWIPE_ENTER, SWIPE_MAX, WHEEL_LINE,
  STEER_BY_CURSOR, DEPTH_SCROLL_PER_LAYER, VIEW_WHEEL_RATE, VIEW_WIDEST, DIRECTION_LABELS_PAUSE,
} from "../config";
import { closeDetail, closeGuide, enter, exit, isTyping, leaveHome, meet, openDetail, toggleGuide, toggleHome } from "./actions";
import { HS } from "../homespace/state";
import { clamp } from "./math";
import { byId, layered, S } from "./state";
import { activeEl, host, targetOf } from "../host";
import { ui } from "./ui";

export const KEYMAP: Record<string, [number, number]> = {
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
};

/* Pointing at these is not walking. The direction labels are among them since user testing (30 November): people trying to click
   one to retype it were carried off that way. To walk toward a side, point beside its words. */
const STEER_PAUSE = "#key, input, a, form, #detail, #summary, #trouble, .card.met, #homeKey, #shelf, .thing, .kept, #minimap, #guide, #guideKey" + (DIRECTION_LABELS_PAUSE ? ", .dir" : "");
const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End"]);

const closest = (t: EventTarget | null, sel: string) => (t instanceof Element ? t.closest(sel) : null);
const isUi = (t: EventTarget | null) => !!closest(t, "input, button, a, form, #summary, #detail, #shelf, .thing, .kept, #minimap, #guide");

export function attachInput(world: HTMLElement, signal: AbortSignal) {
  let wheelAt = 0, onPage = false;
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts: AddEventListenerOptions = {}) =>
    addEventListener(type, fn, { ...opts, signal });

  /* On someone else's page, keys are heard first and kept from the page while you are in the field,
     so the page underneath doesn't scroll or run its own shortcuts. */
  const ext = host.extension, keyOpts = { capture: ext };
  on("keydown", e => {
    if (ext && !S.mode) return;
    if (ext && (e.metaKey || e.ctrlKey)) return; // the browser's own shortcuts
    if (ext) e.stopImmediatePropagation();
    const t = targetOf(e);
    if (e.key === "Escape") {
      /* Esc while retyping a direction leaves it as it was. (Leaving the box any other way keeps what was typed.) */
      if (isTyping(t)) { (t as HTMLElement).dataset.esc = "1"; (t as HTMLElement).blur(); return; }
      if (ui.get().guide) { closeGuide(); return; }
      if (ui.get().detail) { closeDetail(); return; }
      /* From your home space, Esc leads back to the field first. */
      if (HS.on) { leaveHome(); return; }
      exit(); return;
    }
    if (isTyping(t)) return;
    if (ext && SCROLL_KEYS.has(e.key)) e.preventDefault();
    if (S.mode && e.key === "Enter" && S.met && !HS.on) { e.preventDefault(); openDetail(S.met); return; }
    const kk = e.key.toLowerCase();
    if (S.mode && KEYMAP[kk]) { e.preventDefault(); S.keys.add(kk); return; }
    if (S.mode && e.key === "?" && !HS.on) { e.preventDefault(); if (!e.repeat) toggleGuide(); return; }
    if (S.mode && kk === "h" && !e.altKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); if (!e.repeat) toggleHome(); return; }
    if (kk !== "e" || e.altKey || (e.ctrlKey && e.metaKey)) return;
    e.preventDefault(); if (e.repeat) return;
    if (!S.mode) { enter(); S.enteredByPress = !(e.metaKey || e.ctrlKey); S.pressAt = performance.now(); }
    else { exit(); S.enteredByPress = false; }
  }, keyOpts);
  on("keyup", e => {
    const kk = e.key.toLowerCase(); S.keys.delete(kk);
    if (ext) { if (S.mode) e.stopImmediatePropagation(); return; }
    if (kk !== "e") return;
    /* Holding E is a peek: it springs back on release. */
    if (S.enteredByPress && performance.now() - S.pressAt > PEEK_MS && !isTyping(activeEl())) exit();
    S.enteredByPress = false;
  }, keyOpts);
  if (ext) on("keypress", e => { if (S.mode) e.stopImmediatePropagation(); }, keyOpts);
  on("blur", () => { S.enteredByPress = false; S.keys.clear(); });

  on("pointermove", e => {
    if (S.hold && Math.hypot(e.clientX - S.ptr.x, e.clientY - S.ptr.y) > HOLD_CANCEL_PX) S.hold = null;
    S.ptr.x = e.clientX; S.ptr.y = e.clientY; S.ptrSeen = true; S.ptrFresh = true;
    S.overUi = !!closest(targetOf(e), STEER_PAUSE);
    if (S.mode && (S.touching || S.dragging)) {
      S.wheel.x += (S.touchX - e.clientX) * POINTER_GAIN * DRAG; S.wheel.y += (S.touchY - e.clientY) * POINTER_GAIN * DRAG;
      S.touchX = e.clientX; S.touchY = e.clientY;
    }
  }, { passive: true });
  on("pointerdown", e => { S.downX = e.clientX; S.downY = e.clientY; }, { capture: true });
  on("pointerdown", e => {
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    if (isUi(targetOf(e))) return;
    if (e.pointerType !== "mouse") { S.touching = true; S.touchX = e.clientX; S.touchY = e.clientY; }
    else if (S.mode && e.button === 0 && !STEER_BY_CURSOR) {
      S.dragging = true; S.touchX = e.clientX; S.touchY = e.clientY;
      const a = activeEl(); if (isTyping(a)) (a as HTMLElement).blur();
    }
  });
  on("pointerup", e => { if (e.pointerType !== "mouse") S.touching = false; else S.dragging = false; });
  on("pointercancel", () => { S.touching = false; S.dragging = false; });

  on("wheel", e => {
    if (closest(targetOf(e), "#summary, #detail, #shelf .row")) return;
    const unit = e.deltaMode === 1 ? WHEEL_LINE : 1;
    const dx = e.deltaX * unit, dy = e.deltaY * unit;
    if (S.mode) {
      e.preventDefault();
      /* Two fingers over the page you stepped off scroll that page. Anywhere else, they walk.
         Which one is settled when a stroke begins, so the page sliding under your fingers mid-walk doesn't take over. */
      const b = S.pageBox, t = performance.now();
      const zoom = () => { S.viewTo = clamp(S.viewTo * Math.exp(-dy * VIEW_WHEEL_RATE), VIEW_WIDEST, 1); S.hold = null; };
      /* A pinch zooms the view out and back in, wherever the cursor is. */
      if (e.ctrlKey && !layered()) { zoom(); return; }
      /* In layers, two fingers move you in depth, wherever the cursor is. */
      if (layered()) { if (dy) { S.depth += dy / DEPTH_SCROLL_PER_LAYER; S.depthDir = Math.sign(dy); S.depthAt = t; S.hold = null; } return; }
      if (t - wheelAt > STROKE_GAP_MS) onPage = !HS.on && !!host.live && S.ptrSeen && S.ptr.x > b.x && S.ptr.x < b.x + b.w && S.ptr.y > b.y && S.ptr.y < b.y + b.h;
      wheelAt = t;
      if (onPage && host.live) { host.live.scrollBy(dx / b.scale, dy / b.scale); S.hold = null; S.stroke.done = true; return; }
      if (STEER_BY_CURSOR) { zoom(); return; } // the cursor steers; two fingers off the page zoom the view out and back
      const now = performance.now(), mag = Math.hypot(dx, dy), st = S.stroke;
      if (!mag) { st.lifted = true; S.hold = null; return; }
      if (S.hold && mag < HOLD_IGNORE_MAG) return;
      S.hold = null;
      if (st.done || now - st.last > STROKE_GAP_MS) { st.n = 0; st.x = 0; st.y = 0; st.peak = 0; st.lifted = false; st.done = false; }
      st.n++; st.x += dx * DRAG; st.y += dy * DRAG; st.last = now; st.lastMag = mag;
      if (mag >= st.peak) { st.peak = mag; st.peakAt = now; }
      S.wheel.x += dx * DRAG; S.wheel.y += dy * DRAG; return;
    }
    /* On the page, a sideways two-finger swipe steps off it. (The extension is entered from its icon only.) */
    if (!ext && Math.abs(dx) > Math.abs(dy) * SWIPE_BIAS) {
      e.preventDefault(); S.lateral = clamp(S.lateral + dx, -SWIPE_MAX, SWIPE_MAX); S.lateralAt = performance.now();
      if (Math.abs(S.lateral) > SWIPE_ENTER) enter();
    }
  }, { passive: false });

  /* Clicking a thing in focus opens it. A drag that moves more than a few pixels is walking, not a click. */
  world.addEventListener("click", e => {
    if (!S.mode || HS.on || Math.hypot(e.clientX - S.downX, e.clientY - S.downY) > CLICK_SLOP) return;
    const el = closest(e.target, ".card") as HTMLElement | null;
    const c = el && byId[el.dataset.card ?? ""];
    if (!c || c.empty) return;
    if (c !== S.met && c.r < CLICK_FOCUS) return;
    if (layered() && Math.abs((c.step ?? 0) - S.depth) > 0.3) return; // only a page on the layer you are on
    if (c !== S.met) meet(c, 0, 0);
    openDetail(c);
  }, { signal });
}
