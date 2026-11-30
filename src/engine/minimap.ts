/* The minimap (extension): a small picture of the whole field in a corner of the screen. It shows where the pages lie,
   where you started, your footsteps, how much of the field is on screen and where you are. Walk too far out and the
   field is blank; the map still shows the way back. Clicking or dragging on it walks you to that spot. */
import {
  INK, MINIMAP_CURSOR_RATE, MINIMAP_FIT_RATE, MINIMAP_ON, MINIMAP_OPACITY, MINIMAP_PAD, MINIMAP_SIZE, PAGE_SCALE_OUT,
} from "../config";
import { HS } from "../homespace/state";
import { host } from "../host";
import { clamp, mix, smooth } from "./math";
import { CARDS, S } from "./state";

let cv: HTMLCanvasElement | null = null, g: CanvasRenderingContext2D | null = null;
/* The part of the field the map shows: its middle, and how many map pixels one step of the field is.
   Eased, so the map doesn't jump when a page is found further out. */
const fit = { x: 0, y: 0, s: 0 };
/* Whether the pointer is on the map, and (eased) how far the big walking cursor has stepped aside for a plain pointer, so it doesn't cover the map. */
let over = false, overK = 0;
export const onMinimap = () => overK;

export function initMinimap(el: HTMLCanvasElement | null, signal: AbortSignal) {
  cv = el; g = el?.getContext("2d") ?? null; fit.s = 0;
  if (!el) return;
  const [w, h] = MINIMAP_SIZE, dpr = Math.min(2, devicePixelRatio || 1);
  el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
  el.style.width = w + "px"; el.style.height = h + "px";
  /* A spot on the map is a spot in the field: that is where you are carried. */
  const go = (e: PointerEvent) => {
    if (!fit.s) return;
    const r = el.getBoundingClientRect();
    S.goTo = { x: fit.x + (e.clientX - r.left - w / 2) / fit.s, y: fit.y + (e.clientY - r.top - h / 2) / fit.s };
    S.hold = null;
  };
  el.addEventListener("pointerdown", e => { if (!S.mode || e.button !== 0) return; e.preventDefault(); el.setPointerCapture(e.pointerId); go(e); }, { signal });
  el.addEventListener("pointermove", e => { if (el.hasPointerCapture(e.pointerId)) go(e); }, { signal });
  el.addEventListener("pointerenter", () => { over = true; }, { signal });
  el.addEventListener("pointerleave", () => { over = false; }, { signal });
}

/** Draws the map. Called every frame; it is small, so that costs nothing to speak of. */
export function drawMinimap(dt: number) {
  if (!cv || !g) return;
  /* It belongs to the field: it comes with the step off the page, and goes while you enter a page or are in your home space. */
  const show = MINIMAP_ON && host.extension && S.mode && !S.into ? smooth(0.5, 1, S.k) * (1 - HS.k) : 0;
  cv.style.opacity = (show * MINIMAP_OPACITY).toFixed(3);
  cv.style.pointerEvents = show > 0.5 ? "auto" : "none";
  if (show <= 0.5) over = false;
  overK += ((over ? 1 : 0) - overK) * (1 - Math.exp(-dt * MINIMAP_CURSOR_RATE));
  if (show < 0.01) return;

  /* Everything that lies in the field, the page you started on included, with some ground around it. */
  const [w, h] = MINIMAP_SIZE, pw = S.W * PAGE_SCALE_OUT, ph = S.H * PAGE_SCALE_OUT;
  let x0 = -pw / 2, x1 = pw / 2, y0 = -ph / 2, y1 = ph / 2;
  for (const c of CARDS) if (c.dir && (!c.empty || c.waiting)) {
    x0 = Math.min(x0, c.x - pw / 2); x1 = Math.max(x1, c.x + pw / 2); y0 = Math.min(y0, c.y - ph / 2); y1 = Math.max(y1, c.y + ph / 2);
  }
  const pad = pw * MINIMAP_PAD, tx = (x0 + x1) / 2, ty = (y0 + y1) / 2, ts = Math.min(w / (x1 - x0 + pad * 2), h / (y1 - y0 + pad * 2));
  if (!fit.s) { fit.x = tx; fit.y = ty; fit.s = ts; }
  else { const f = 1 - Math.exp(-dt * MINIMAP_FIT_RATE); fit.x += (tx - fit.x) * f; fit.y += (ty - fit.y) * f; fit.s += (ts - fit.s) * f; }

  const dpr = cv.width / w, s = fit.s, X = (x: number) => w / 2 + (x - fit.x) * s, Y = (y: number) => h / 2 + (y - fit.y) * s;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  g.lineJoin = "round"; g.lineCap = "round";
  const box = (x: number, y: number) => [X(x) - pw * s / 2, Y(y) - ph * s / 2, pw * s, ph * s] as const;

  /* Your footsteps from each page you entered to the next. */
  if (S.trail.length > 1) {
    g.strokeStyle = `rgba(${INK}, 0.28)`; g.lineWidth = 1; g.setLineDash([1.5, 3]);
    g.beginPath(); S.trail.forEach(([x, y], i) => (i ? g!.lineTo(X(x), Y(y)) : g!.moveTo(X(x), Y(y)))); g.stroke();
    g.setLineDash([]);
  }
  /* Places still being looked for are faint outlines; found pages are paper. */
  g.lineWidth = 1;
  for (const c of CARDS) if (c.dir && c.empty && c.waiting) { g.strokeStyle = `rgba(${INK}, 0.14)`; g.strokeRect(...box(c.x, c.y)); }
  for (const c of CARDS) if (c.dir && !c.empty) {
    g.fillStyle = "rgba(255, 255, 255, 0.95)"; g.fillRect(...box(c.x, c.y));
    g.strokeStyle = `rgba(${INK}, 0.3)`; g.strokeRect(...box(c.x, c.y));
  }
  /* The page you stepped off, darker than the rest: the one fixed point of the walk. */
  g.fillStyle = `rgba(${INK}, 0.5)`; g.fillRect(...box(0, 0));

  /* What is on screen now, and you in the middle of it. Out past the map's edge you are held at the edge, so you never leave the map. */
  const z = mix(1, S.Zm, S.k), vw = S.W / z * s, vh = S.H / z * s, cx = X(S.cam.x), cy = Y(S.cam.y);
  g.strokeStyle = `rgba(${INK}, 0.42)`; g.strokeRect(cx - vw / 2, cy - vh / 2, vw, vh);
  const mx = clamp(cx, 6, w - 6), my = clamp(cy, 6, h - 6);
  g.beginPath(); g.arc(mx, my, 4.6, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
  g.beginPath(); g.arc(mx, my, 2.8, 0, Math.PI * 2); g.fillStyle = `rgba(${INK}, 0.85)`; g.fill();
}
