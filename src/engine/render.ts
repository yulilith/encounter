/* Draws one frame: the page dissolving, the colour field, the lines, the edge marks and the cursor.
   Ported from the reference. */
import {
  BLOOM_RADIUS, CROSSING_BLOB_RADIUS, FIELD_PARALLAX, GROUND, MARK_RANGE, OUTSKIRT_COLOURS, OUTSKIRT_RADIUS, OUTSKIRT_REACH,
  PAGE_RADIUS_OUT, PAGE_SCALE_OUT, SWIPE_ENTER, SWIPE_PUSH, TRACE_WARMTH_RADIUS, WAKE_LIFE, WAKE_RADIUS,
} from "../config";
import { shared } from "../shared/traces";
import { clamp, mix, smooth, wrapX, wrapY } from "./math";
import { CARDS, HUBS, S, type Card } from "./state";
import { tintAhead } from "./tint";
import { ui } from "./ui";

export type Els = {
  world: HTMLElement; page: HTMLElement; edges: HTMLElement; stick: HTMLElement;
  bg: HTMLCanvasElement; lines: HTMLCanvasElement;
  bctx: CanvasRenderingContext2D; lctx: CanvasRenderingContext2D;
  marks: { c: Card; el: HTMLElement }[];
  sBody: Element; sTail1: Element; sTail2: Element; sLobe: Element; sKnob: Element;
};

/* The colour field: one blob per crossing, and warm outskirts beyond each gap in the ring. */
let BLOBS: number[][] | null = null;
function blobs(): number[][] {
  return BLOBS ??= [
    ...HUBS.map(h => [h.x, h.y, ...h.colour, CROSSING_BLOB_RADIUS]),
    ...HUBS.map((h, i) => {
      const n = HUBS[(i + 1) % HUBS.length];
      return [(h.x + n.x) / 2 * OUTSKIRT_REACH, (h.y + n.y) / 2 * OUTSKIRT_REACH, ...OUTSKIRT_COLOURS[i % OUTSKIRT_COLOURS.length], OUTSKIRT_RADIUS];
    }),
  ];
}

/* Strands, other walkers' paths, and your own, drawn crisp over the colour field */
function drawLines(els: Els, z: number) {
  const { lctx } = els, { W, H, cam, k } = S;
  lctx.setTransform(S.DPR, 0, 0, S.DPR, 0, 0); lctx.clearRect(0, 0, W, H);
  if (k < 0.05) return;
  const X = (x: number) => W / 2 + wrapX(x - cam.x) * z, Y = (y: number) => H / 2 + wrapY(y - cam.y) * z;
  const a = smooth(0.3, 1, k);
  lctx.lineCap = lctx.lineJoin = "round";
  /* Other walkers' paths */
  lctx.strokeStyle = `rgba(122, 63, 110, ${0.07 * a})`; lctx.lineWidth = 9 * z * 2;
  for (const pts of shared.walks) {
    lctx.beginPath(); let px: number | null = null, py = 0;
    for (const [x, y] of pts) {
      const sx = X(x), sy = Y(y);
      if (px === null || Math.abs(sx - px) > W * 0.8 || Math.abs(sy - py) > H * 0.8) lctx.moveTo(sx, sy); else lctx.lineTo(sx, sy);
      px = sx; py = sy;
    }
    lctx.stroke();
  }
  /* Strands: from each crossing to the things that share it */
  lctx.setLineDash([2, 9]); lctx.lineWidth = 1.4; lctx.strokeStyle = `rgba(35, 53, 143, ${0.2 * a})`;
  for (const h of HUBS) {
    const hx = X(h.x), hy = Y(h.y);
    for (const m of h.members) {
      const mx = hx + wrapX(m.x - h.x) * z, my = hy + wrapY(m.y - h.y) * z;
      if (Math.max(hx, mx) < -50 || Math.min(hx, mx) > W + 50 || Math.max(hy, my) < -50 || Math.min(hy, my) > H + 50) continue;
      lctx.beginPath(); lctx.moveTo(hx, hy); lctx.lineTo(mx, my); lctx.stroke();
    }
  }
  lctx.setLineDash([]);
  /* Your own path this walk */
  if (S.mode && S.myWalk.length > 1) {
    lctx.strokeStyle = `rgba(35, 53, 143, ${0.16 * a})`; lctx.lineWidth = 3;
    lctx.beginPath();
    S.myWalk.forEach(([x, y], i) => { const sx = X(x), sy = Y(y); if (i) lctx.lineTo(sx, sy); else lctx.moveTo(sx, sy); });
    lctx.lineTo(W / 2, H / 2); lctx.stroke();
  }
}

export function render(els: Els) {
  const { W, H, cam, k, head, headK, lateral, ptr, Zm } = S;
  const z = mix(1, Zm, k);
  els.world.style.transform = `translate(${W / 2 - cam.x * z + lateral * SWIPE_PUSH}px, ${H / 2 - cam.y * z}px) scale(${z})`;

  /* The page shrinks, rounds its corners and blurs into the field */
  const d = Math.hypot(cam.x, cam.y), page = els.page.style;
  page.transform = `scale(${mix(1, PAGE_SCALE_OUT, k)})`;
  page.borderRadius = PAGE_RADIUS_OUT * k + "px";
  page.boxShadow = k > 0.01 || lateral ? `0 0 ${180 * Math.max(k, 0.3)}px ${70 * k}px rgba(255,255,255,${0.55 * k})` : "none";
  page.filter = k > 0.02 ? `blur(${(k * 3 + Math.min(d / 90, 26) * k).toFixed(1)}px)` : "none";
  page.opacity = String(mix(1, 0.86 - Math.min(d / 3000, 0.5), k));

  /* The colour field */
  const glow = Math.max(k, Math.min(Math.abs(lateral) / SWIPE_ENTER, 1) * 0.8);
  const { bctx } = els, bw = els.bg.width, bh = els.bg.height, q = bw / W;
  bctx.fillStyle = GROUND; bctx.fillRect(0, 0, bw, bh);
  if (glow > 0.01) {
    const soft = (sx: number, sy: number, sr: number, rgb: string, a: number) => {
      if (sx < -sr || sx > bw + sr || sy < -sr || sy > bh + sr) return;
      const gr = bctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      bctx.fillStyle = gr; bctx.fillRect(0, 0, bw, bh);
    };
    for (const [x, y, r, g, b, rad] of blobs()) {
      soft((W / 2 + wrapX(x - cam.x * FIELD_PARALLAX) * Zm) * q, (H / 2 + wrapY(y - cam.y * FIELD_PARALLAX) * Zm) * q, rad * Zm * q * 1.25, `${r},${g},${b}`, 0.92 * glow);
    }
    if (headK > 0.02) {
      const [r, g, b] = tintAhead(head.x, head.y), m = Math.min(W, H) * 0.5;
      soft((W / 2 + head.x * m) * q, (H / 2 + head.y * m) * q, m * q * 1.15, `${r | 0},${g | 0},${b | 0}`, 0.8 * headK * glow);
    }
    const clock = performance.now() / 1000;
    for (const p of S.wake) soft((W / 2 + (p.x - cam.x) * z) * q, (H / 2 + (p.y - cam.y) * z) * q, WAKE_RADIUS * z * q, p.c.map(v => v | 0).join(","), 0.3 * (1 - (clock - p.t) / WAKE_LIFE) * glow);
    for (const c of CARDS) {
      const cx = (W / 2 + wrapX(c.x - cam.x) * z) * q, cy = (H / 2 + wrapY(c.y - cam.y) * z) * q;
      if (c.bloom > 0.01) soft(cx, cy, BLOOM_RADIUS * z * q, "250,188,238", 0.72 * c.bloom * glow);
      /* Places other walkers stopped carry a faint warmth, never a number */
      if (c.traced) soft(cx, cy, TRACE_WARMTH_RADIUS * z * q, "236,170,120", Math.min(0.32, 0.12 + c.traced * 0.05) * glow);
    }
  }
  drawLines(els, z);

  els.edges.style.opacity = String(k);
  els.edges.style.setProperty("--ex", 50 + head.x * headK * 16 + "%");
  els.edges.style.setProperty("--ey", 50 + head.y * headK * 16 + "%");

  /* Landmarks you can steer by: when one is out of sight, it waits at the edge in its direction */
  for (const { c, el } of els.marks) {
    const dx = wrapX(c.x - cam.x) * z, dy = wrapY(c.y - cam.y) * z;
    const off = Math.abs(dx) > W / 2 - 40 || Math.abs(dy) > H / 2 - 40;
    const show = S.mode && k > 0.6 && off && Math.hypot(dx, dy) < MARK_RANGE * z && !S.met;
    if (show) {
      const t = Math.min((W / 2 - 70) / Math.abs(dx || 1e-6), (H / 2 - 50) / Math.abs(dy || 1e-6));
      const x = W / 2 + dx * t, y = H / 2 + dy * t, w = el.offsetWidth;
      el.style.transform = `translate(${clamp(x - w / 2, 14, W - w - 14)}px, ${clamp(y - 8, 56, H - 70)}px)`;
    }
    el.style.opacity = show ? "0.85" : "0";
  }

  /* The gooey cursor */
  const { drops, knob, stickK, stickT } = S;
  els.stick.style.opacity = String(ui.get().detail ? 0 : stickK);
  els.stick.style.transform = `translate(${ptr.x - 130}px, ${ptr.y - 130}px) scale(${mix(0.2, 1, stickK)})`;
  const at = (c: Element, x: number, y: number, r?: number) => {
    c.setAttribute("cx", x.toFixed(2)); c.setAttribute("cy", y.toFixed(2)); if (r) c.setAttribute("r", r.toFixed(2));
  };
  const rel = (n: { x: number; y: number }) => [130 + n.x - ptr.x, 130 + n.y - ptr.y];
  const [b0, b1] = rel(drops[0]), [t10, t11] = rel(drops[1]), [t20, t21] = rel(drops[2]);
  const kx = b0 + knob.x, ky = b1 + knob.y, breathe = Math.sin(performance.now() / 900) * 0.7;
  at(els.sBody, b0, b1, 33 + breathe * 1.6 - stickT * 3);
  at(els.sTail1, t10, t11); at(els.sTail2, t20, t21);
  at(els.sLobe, kx, ky, mix(20, 28, stickT));
  at(els.sKnob, kx, ky, mix(28 + breathe, 24, stickT));
}
