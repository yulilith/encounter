/* Keys, pointer, touch and trackpad. Ported from the reference. */
import {
  CLICK_FOCUS, CLICK_SLOP, DRAG, HOLD_CANCEL_PX, HOLD_IGNORE_MAG, PEEK_MS, POINTER_GAIN, STROKE_GAP_MS,
  SWIPE_BIAS, SWIPE_ENTER, SWIPE_MAX, WHEEL_LINE,
} from "../config";
import { closeDetail, enter, exit, isTyping, meet, openDetail } from "./actions";
import { clamp } from "./math";
import { byId, S } from "./state";
import { ui } from "./ui";

export const KEYMAP: Record<string, [number, number]> = {
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
};

const closest = (t: EventTarget | null, sel: string) => (t instanceof Element ? t.closest(sel) : null);
const isUi = (t: EventTarget | null) => !!closest(t, "input, button, a, form, #summary, #detail");

export function attachInput(world: HTMLElement, signal: AbortSignal) {
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts: AddEventListenerOptions = {}) =>
    addEventListener(type, fn, { ...opts, signal });

  on("keydown", e => {
    if (e.key === "Escape") {
      if (isTyping(e.target)) { (e.target as HTMLElement).blur(); return; }
      if (ui.get().detail) { closeDetail(); return; }
      exit(); return;
    }
    if (isTyping(e.target)) return;
    if (S.mode && e.key === "Enter" && S.met) { e.preventDefault(); openDetail(S.met); return; }
    const kk = e.key.toLowerCase();
    if (S.mode && KEYMAP[kk]) { e.preventDefault(); S.keys.add(kk); return; }
    if (kk !== "e" || e.altKey || (e.ctrlKey && e.metaKey)) return;
    e.preventDefault(); if (e.repeat) return;
    if (!S.mode) { enter(); S.enteredByPress = !(e.metaKey || e.ctrlKey); S.pressAt = performance.now(); }
    else { exit(); S.enteredByPress = false; }
  });
  on("keyup", e => {
    const kk = e.key.toLowerCase(); S.keys.delete(kk);
    if (kk !== "e") return;
    /* Holding E is a peek: it springs back on release. */
    if (S.enteredByPress && performance.now() - S.pressAt > PEEK_MS && !isTyping(document.activeElement)) exit();
    S.enteredByPress = false;
  });
  on("blur", () => { S.enteredByPress = false; S.keys.clear(); });

  on("pointermove", e => {
    if (S.hold && Math.hypot(e.clientX - S.ptr.x, e.clientY - S.ptr.y) > HOLD_CANCEL_PX) S.hold = null;
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    if (S.mode && (S.touching || S.dragging)) {
      S.wheel.x += (S.touchX - e.clientX) * POINTER_GAIN * DRAG; S.wheel.y += (S.touchY - e.clientY) * POINTER_GAIN * DRAG;
      S.touchX = e.clientX; S.touchY = e.clientY;
    }
  }, { passive: true });
  on("pointerdown", e => { S.downX = e.clientX; S.downY = e.clientY; }, { capture: true });
  on("pointerdown", e => {
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    if (isUi(e.target)) return;
    if (e.pointerType !== "mouse") { S.touching = true; S.touchX = e.clientX; S.touchY = e.clientY; }
    else if (S.mode && e.button === 0) {
      S.dragging = true; S.touchX = e.clientX; S.touchY = e.clientY;
      if (isTyping(document.activeElement)) (document.activeElement as HTMLElement).blur();
    }
  });
  on("pointerup", e => { if (e.pointerType !== "mouse") S.touching = false; else S.dragging = false; });
  on("pointercancel", () => { S.touching = false; S.dragging = false; });

  on("wheel", e => {
    if (closest(e.target, "#summary, #detail")) return;
    const unit = e.deltaMode === 1 ? WHEEL_LINE : 1;
    const dx = e.deltaX * unit, dy = e.deltaY * unit;
    if (S.mode) {
      e.preventDefault();
      const now = performance.now(), mag = Math.hypot(dx, dy), st = S.stroke;
      if (!mag) { st.lifted = true; S.hold = null; return; }
      if (S.hold && mag < HOLD_IGNORE_MAG) return;
      S.hold = null;
      if (st.done || now - st.last > STROKE_GAP_MS) { st.n = 0; st.x = 0; st.y = 0; st.peak = 0; st.lifted = false; st.done = false; }
      st.n++; st.x += dx * DRAG; st.y += dy * DRAG; st.last = now; st.lastMag = mag;
      if (mag >= st.peak) { st.peak = mag; st.peakAt = now; }
      S.wheel.x += dx * DRAG; S.wheel.y += dy * DRAG; return;
    }
    /* On the page, a sideways two-finger swipe steps off it. */
    if (Math.abs(dx) > Math.abs(dy) * SWIPE_BIAS) {
      e.preventDefault(); S.lateral = clamp(S.lateral + dx, -SWIPE_MAX, SWIPE_MAX); S.lateralAt = performance.now();
      if (Math.abs(S.lateral) > SWIPE_ENTER) enter();
    }
  }, { passive: false });

  /* Clicking a thing in focus opens it. A drag that moves more than a few pixels is walking, not a click. */
  world.addEventListener("click", e => {
    if (!S.mode || Math.hypot(e.clientX - S.downX, e.clientY - S.downY) > CLICK_SLOP) return;
    const el = closest(e.target, ".card") as HTMLElement | null;
    const c = el && byId[el.dataset.card ?? ""];
    if (!c) return;
    if (c !== S.met && c.r < CLICK_FOCUS) return;
    if (c !== S.met) meet(c, 0, 0);
    openDetail(c);
  }, { signal });
}
