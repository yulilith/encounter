/* Draws one frame: the page dissolving, the colour field, the lines, the edge marks and the cursor.
   Ported from the reference. */
import {
  BLOOM_RADIUS, CURSOR_BODY_R, CURSOR_KNOB_R, CURSOR_LOBE_R, CURSOR_TAIL1_R, CURSOR_TAIL2_R, PAGE_BLUR_BASE, PAGE_BLUR_FAR, SHOW_TRAIL, CROSSING_BLOB_RADIUS, FIELD_PARALLAX, GROUND, MARK_RANGE, OUTSKIRT_COLOURS, OUTSKIRT_RADIUS, OUTSKIRT_REACH,
  SIDE_COLOUR_AWAY, SIDE_COLOUR_LEAN, SIDE_COLOUR_REST, LABEL_PATCH_LEAN, LABEL_PATCH_REST, PAGE_HALO, HOMESPACE_GLOWS, HOMESPACE_GLOW_RADIUS, HOMESPACE_MUTE, CURSOR_OPEN_HEAD, CURSOR_OPEN_KNOB, DIRECTION_REST_OPACITY, DIRECTION_LEAN_SCALE, FOOT_APART, FOOT_LENGTH, FOOT_OPACITY, FOOT_STRIDE, INK, SHOW_CONTOURS, SHOW_WAKE, SHOW_WEAR, PAGE_RADIUS_OUT, PAGE_SCALE_OUT, DEPTH_LEAVE_FADE, SWIPE_ENTER, SWIPE_PUSH, TRACE_WARMTH_RADIUS, WAKE_LIFE, WAKE_RADIUS,
} from "../config";
import { clamp, mix, smooth, wrapX, wrapY } from "./math";
import { CARDS, GLOWS, HUBS, depthScale, layered, S, type Card } from "./state";
import { drawLandmarks, drawOthers, drawPlants, drawTrail, drawWalker } from "../sketch";
import { drawWear } from "../sketch/wear";
import { drawContours } from "../sketch/contours";
import { tintAhead } from "./tint";
import { host } from "../host";
import { ui } from "./ui";
import { onMinimap } from "./minimap";
import { HS } from "../homespace/state";
import { drawHomeGround } from "../homespace/step";

/* A cut-out in a full-screen layer, so the real page underneath shows through where the start page is. */
function hole(el: HTMLElement, ox: number, oy: number, x: number, y: number, w: number, h: number, r: number) {
  const W = el.offsetWidth, H = el.offsetHeight, X = x + ox, Y = y + oy, R = Math.min(r, w / 2, h / 2);
  el.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z M${X + R} ${Y}H${X + w - R}A${R} ${R} 0 0 1 ${X + w} ${Y + R}V${Y + h - R}A${R} ${R} 0 0 1 ${X + w - R} ${Y + h}H${X + R}A${R} ${R} 0 0 1 ${X} ${Y + h - R}V${Y + R}A${R} ${R} 0 0 1 ${X + R} ${Y}Z")`;
}

export type Els = {
  world: HTMLElement; page: HTMLElement; edges: HTMLElement; stick: HTMLElement;
  bg: HTMLCanvasElement; lines: HTMLCanvasElement; grain: HTMLCanvasElement;
  bctx: CanvasRenderingContext2D; lctx: CanvasRenderingContext2D; tctx: CanvasRenderingContext2D;
  marks: { c: Card; el: HTMLElement }[];
  sBody: Element; sTail1: Element; sTail2: Element; sLobe: Element; sKnob: Element;
};

/* The colour field: one blob per crossing, and warm outskirts beyond each gap in the ring. */
let BLOBS: number[][] | null = null;
function blobs(): number[][] {
  return BLOBS ??= [
    ...GLOWS.map(h => [h.x, h.y, ...h.colour, CROSSING_BLOB_RADIUS]),
    ...HUBS.map((h, i) => {
      const n = HUBS[(i + 1) % HUBS.length];
      return [(h.x + n.x) / 2 * OUTSKIRT_REACH, (h.y + n.y) / 2 * OUTSKIRT_REACH, ...OUTSKIRT_COLOURS[i % OUTSKIRT_COLOURS.length], OUTSKIRT_RADIUS];
    }),
  ];
}

/* The colours of your home space's ground, muted the way the directions' colours are. */
let HOME_GLOWS: number[][] | null = null;
const homeGlows = () => HOME_GLOWS ??= HOMESPACE_GLOWS.map(([x, y, r, g, b]) => {
  const grey = 0.299 * r + 0.587 * g + 0.114 * b;
  return [x, y, ...[r, g, b].map(v => Math.round(v + (grey - v) * HOMESPACE_MUTE))];
});

let dirEls: { d: "left" | "right" | "up" | "down"; el: HTMLElement }[] = [];
let sideEls: { d: "left" | "right" | "up" | "down"; el: HTMLElement }[] = [];
let startMark: HTMLElement | null = null;

/* Strands, other walkers' paths, and your own, drawn crisp over the colour field */
function drawLines(els: Els, z: number) {
  const { lctx } = els, { W, H, cam, k } = S;
  lctx.setTransform(S.DPR, 0, 0, S.DPR, 0, 0); lctx.clearRect(0, 0, W, H);
  if (k < 0.05) return;
  const X = (x: number) => W / 2 + wrapX(x - cam.x) * z, Y = (y: number) => H / 2 + wrapY(y - cam.y) * z;
  /* The field's lines give way to the ground of your home space while you are there. */
  const shown = smooth(0.3, 1, k), a = shown * (1 - HS.k);
  lctx.lineCap = lctx.lineJoin = "round";
  if (HS.k > 0.01) drawHomeGround(lctx, shown * HS.k);
  /* Where people have walked, as wear on the ground */
  /* Footsteps from each page you entered to the next one you entered. Drawn first, so nothing of them is left under a page. */
  if (S.trail.length > 1) {
    lctx.fillStyle = `rgba(${INK}, ${FOOT_OPACITY * a})`;
    let foot = 0;
    for (let n = 1; n < S.trail.length; n++) {
      const [ax, ay] = S.trail[n - 1], [bx, by] = S.trail[n], len = Math.hypot(bx - ax, by - ay);
      if (len < 1) continue;
      const ux = (bx - ax) / len, uy = (by - ay) / len, turn = Math.atan2(uy, ux);
      for (let d = FOOT_STRIDE / 2; d < len; d += FOOT_STRIDE, foot++) {
        const side = foot % 2 ? 1 : -1, wx = ax + ux * d - uy * FOOT_APART * side, wy = ay + uy * d + ux * FOOT_APART * side, sx = X(wx), sy = Y(wy);
        if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) continue;
        /* A sole and, behind it, a smaller heel. */
        lctx.beginPath();
        lctx.ellipse(sx + ux * FOOT_LENGTH * 0.16 * z, sy + uy * FOOT_LENGTH * 0.16 * z, FOOT_LENGTH * 0.34 * z, FOOT_LENGTH * 0.19 * z, turn, 0, Math.PI * 2);
        lctx.ellipse(sx - ux * FOOT_LENGTH * 0.36 * z, sy - uy * FOOT_LENGTH * 0.36 * z, FOOT_LENGTH * 0.15 * z, FOOT_LENGTH * 0.13 * z, turn, 0, Math.PI * 2);
        lctx.fill();
      }
    }
  }
  if (SHOW_CONTOURS && host.extension && a > 0.01) drawContours(lctx, z, a);
  if (SHOW_WEAR) drawWear(lctx, z, a);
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
  /* The sketch layer: a landmark at each crossing, and your own trail behind you */
  drawLandmarks(lctx, z, a);
  drawPlants(lctx, z, a);
  if (SHOW_TRAIL) drawTrail(lctx, z, a);
  drawOthers(lctx, z, a);
}

export function render(els: Els) {
  const { W, H, cam, k, head, headK, lateral, ptr, Zm } = S;
  const z = mix(1, Zm, k);
  els.world.style.transform = `translate(${W / 2 - cam.x * z + lateral * SWIPE_PUSH}px, ${H / 2 - cam.y * z}px) scale(${z})`;

  /* The page shrinks, rounds its corners and blurs into the field */
  const d = Math.hypot(cam.x, cam.y), page = els.page.style;
  const ps = mix(1, PAGE_SCALE_OUT, k), blur = k > 0.02 ? `blur(${(k * PAGE_BLUR_BASE + Math.min(d / 90, PAGE_BLUR_FAR) * k).toFixed(1)}px)` : "none";
  /* In layers the page is on the first one: it grows toward you and fades as you go deeper, like any page on a layer you leave. */
  /* The page you stepped off goes with the field when you go to your home space. */
  const fieldK = 1 - HS.k;
  const lens = layered() ? depthScale(-S.depth) : 1, stays = (layered() ? clamp(1 - S.depth / DEPTH_LEAVE_FADE, 0, 1) : 1) * fieldK;
  const fade = mix(1, 0.86 - Math.min(d / 3000, 0.5), k) * stays;
  page.transform = `translate(${cam.x * (1 - lens)}px, ${cam.y * (1 - lens)}px) scale(${ps * lens})`;
  page.borderRadius = PAGE_RADIUS_OUT * k + "px";
  page.boxShadow = k > 0.01 || lateral ? `0 0 ${180 * Math.max(k, 0.3)}px ${70 * k}px rgba(255,255,255,${0.55 * k * stays * PAGE_HALO})` : "none";
  const box = S.pageBox, cx = W / 2 - cam.x * z * lens + lateral * SWIPE_PUSH, cy = H / 2 - cam.y * z * lens;
  box.scale = z * ps * lens; box.w = W * box.scale; box.h = H * box.scale; box.x = cx - box.w / 2; box.y = cy - box.h / 2;
  if (host.live) {
    /* The real page is underneath. It is moved to match, the field is cut open over it, and this element
       becomes a veil that blurs and pales it. */
    const seen = stays > 0.02 && box.x < W && box.x + box.w > 0 && box.y < H && box.y + box.h > 0;
    if (seen) host.live.frame(cx - W / 2, cy - H / 2, box.scale);
    const r = PAGE_RADIUS_OUT * k * box.scale;
    if (seen) { hole(els.bg, els.bg.offsetWidth * 3 / 56, els.bg.offsetHeight * 3 / 56, box.x, box.y, box.w, box.h, r); hole(els.lines, 0, 0, box.x, box.y, box.w, box.h, r); hole(els.grain, 0, 0, box.x, box.y, box.w, box.h, r); }
    else els.bg.style.clipPath = els.lines.style.clipPath = els.grain.style.clipPath = "none";
    page.backdropFilter = blur; page.background = `rgba(238, 236, 232, ${(1 - fade).toFixed(3)})`;
    page.filter = "none"; page.opacity = seen || stays > 0.02 ? "1" : "0";
  } else {
    page.backdropFilter = "none"; page.background = "";
    els.bg.style.clipPath = els.lines.style.clipPath = els.grain.style.clipPath = "none";
    page.filter = blur;
    page.opacity = String(fade);
  }

  /* The mark on the page you started from goes wherever the page goes. */
  if (!startMark?.isConnected) startMark = host.root.getElementById("startMark");
  if (startMark) {
    const m = startMark.style;
    m.width = W + "px"; m.height = H + "px"; m.left = -W / 2 + "px"; m.top = -H / 2 + "px";
    m.transform = page.transform;
    m.opacity = (smooth(0.5, 1, k) * stays).toFixed(3);
  }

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
      soft((W / 2 + wrapX(x - cam.x * FIELD_PARALLAX) * Zm) * q, (H / 2 + wrapY(y - cam.y * FIELD_PARALLAX) * Zm) * q, rad * Zm * q * 1.25, `${r},${g},${b}`, 0.92 * glow * fieldK);
    }
    /* Your home space has its own ground colours. */
    if (HS.k > 0.01) for (const [x, y, r, g, b] of homeGlows()) {
      soft((W / 2 + (x - HS.cam.x * FIELD_PARALLAX) * Zm) * q, (H / 2 + (y - HS.cam.y * FIELD_PARALLAX) * Zm) * q, HOMESPACE_GLOW_RADIUS * Zm * q * 1.25, `${r},${g},${b}`, 0.92 * glow * HS.k);
    }
    if (headK > 0.02) {
      const [r, g, b] = tintAhead(head.x, head.y), m = Math.min(W, H) * 0.5;
      soft((W / 2 + head.x * m) * q, (H / 2 + head.y * m) * q, m * q * 1.15, `${r | 0},${g | 0},${b | 0}`, 0.8 * headK * glow * fieldK);
    }
    const clock = performance.now() / 1000;
    if (SHOW_WAKE) for (const p of S.wake) soft((W / 2 + (p.x - cam.x) * z) * q, (H / 2 + (p.y - cam.y) * z) * q, WAKE_RADIUS * z * q, p.c.map(v => v | 0).join(","), 0.3 * (1 - (clock - p.t) / WAKE_LIFE) * glow);
    for (const c of CARDS) {
      const cx = (W / 2 + wrapX(c.x - cam.x) * z) * q, cy = (H / 2 + wrapY(c.y - cam.y) * z) * q;
      if (c.bloom > 0.01) soft(cx, cy, BLOOM_RADIUS * z * q, "250,188,238", 0.72 * c.bloom * glow * fieldK);
      /* Places other walkers stopped carry a faint warmth, never a number */
      if (c.traced) soft(cx, cy, TRACE_WARMTH_RADIUS * z * q, "236,170,120", Math.min(0.32, 0.12 + c.traced * 0.05) * glow * fieldK);
    }
  }
  drawLines(els, z);
  drawWalker(els.tctx, z);

  els.edges.style.opacity = String(k);
  els.edges.style.setProperty("--ex", 50 + head.x * headK * 16 + "%");
  els.edges.style.setProperty("--ey", 50 + head.y * headK * 16 + "%");

  /* Landmarks you can steer by: when one is out of sight, it waits at the edge in its direction */
  for (const { c, el } of els.marks) {
    const dx = wrapX(c.x - cam.x) * z, dy = wrapY(c.y - cam.y) * z;
    const off = Math.abs(dx) > W / 2 - 40 || Math.abs(dy) > H / 2 - 40;
    const show = S.mode && !HS.on && k > 0.6 && off && Math.hypot(dx, dy) < MARK_RANGE * z && !S.met;
    if (show) {
      const t = Math.min((W / 2 - 70) / Math.abs(dx || 1e-6), (H / 2 - 50) / Math.abs(dy || 1e-6));
      const x = W / 2 + dx * t, y = H / 2 + dy * t, w = el.offsetWidth;
      el.style.transform = `translate(${clamp(x - w / 2, 14, W - w - 14)}px, ${clamp(y - 8, 56, H - 70)}px)`;
    }
    el.style.opacity = show ? "0.85" : "0";
  }

  /* The direction you are heading toward comes forward; the others sit back. */
  if (host.extension) {
    /* They come and go with the step off the page and back, and let go when you enter a page.
       They belong to the field, so they also go while you are in your home space. */
    const shown = smooth(0.3, 0.9, k) * (1 - HS.k);
    if (!dirEls.length || !dirEls[0].el.isConnected) dirEls = (["left", "right", "up", "down"] as const).map(d => ({ d, el: host.root.querySelector<HTMLElement>(".dir." + d)! })).filter(e => e.el);
    for (const { d, el } of dirEls) {
      const [ux, uy] = d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1];
      const lean = Math.max(0, head.x * ux + head.y * uy) * headK, editing = !!el.querySelector("input");
      /* Set as numbers the stylesheet uses, not as the label's own opacity: a see-through label could not blur what lies under it. */
      el.style.setProperty("--show", ((editing ? 1 : mix(DIRECTION_REST_OPACITY, 1, lean)) * shown).toFixed(3));
      el.style.setProperty("--glow", (mix(LABEL_PATCH_REST, LABEL_PATCH_LEAN, editing ? 1 : lean) * shown).toFixed(3));
      el.style.scale = String(mix(1, DIRECTION_LEAN_SCALE, lean).toFixed(3));
    }
    /* Each side of the screen in its direction's colour: brighter the way you are heading, fainter the way you are leaving. */
    if (!sideEls.length || !sideEls[0].el.isConnected) sideEls = (["left", "right", "up", "down"] as const).map(d => ({ d, el: host.root.querySelector<HTMLElement>("#sides .side." + d)! })).filter(e => e.el);
    for (const { d, el } of sideEls) {
      const [ux, uy] = d === "left" ? [-1, 0] : d === "right" ? [1, 0] : d === "up" ? [0, -1] : [0, 1];
      const toward = (head.x * ux + head.y * uy) * headK;
      el.style.opacity = ((toward >= 0 ? mix(SIDE_COLOUR_REST, SIDE_COLOUR_LEAN, toward) : mix(SIDE_COLOUR_REST, SIDE_COLOUR_AWAY, -toward)) * shown * (S.into ? 0 : 1)).toFixed(3);
    }
  }

  /* The gooey cursor */
  const { drops, knob, stickK, stickT } = S;
  els.stick.style.opacity = String(ui.get().detail ? 0 : stickK * (1 - onMinimap()));
  els.stick.style.transform = `translate(${ptr.x - 130}px, ${ptr.y - 130}px) scale(${mix(0.2, 1, stickK)})`;
  const at = (c: Element, x: number, y: number, r?: number) => {
    c.setAttribute("cx", x.toFixed(2)); c.setAttribute("cy", y.toFixed(2)); if (r) c.setAttribute("r", r.toFixed(2));
  };
  const rel = (n: { x: number; y: number }) => [130 + n.x - ptr.x, 130 + n.y - ptr.y];
  const [b0, b1] = rel(drops[0]), [t10, t11] = rel(drops[1]), [t20, t21] = rel(drops[2]);
  const kx = b0 + knob.x, ky = b1 + knob.y, breathe = Math.sin(performance.now() / 900) * 0.7;
  const headR = mix(CURSOR_LOBE_R[0], CURSOR_LOBE_R[1], stickT) + breathe * 1.6 * (1 - stickT);
  at(els.sBody, b0, b1, mix(CURSOR_BODY_R[0], CURSOR_BODY_R[1], stickT));
  at(els.sTail1, t10, t11, mix(CURSOR_TAIL1_R[0], CURSOR_TAIL1_R[1], stickT));
  at(els.sTail2, t20, t21, mix(CURSOR_TAIL2_R[0], CURSOR_TAIL2_R[1], stickT));
  /* Over a page you can enter, the head opens into a ring: wider, with a smaller middle. */
  const open = S.overK, headOpen = headR * mix(1, CURSOR_OPEN_HEAD, open);
  at(els.sLobe, kx, ky, headOpen);
  at(els.sKnob, kx, ky, mix(CURSOR_KNOB_R[0] + breathe, CURSOR_KNOB_R[1], stickT) * mix(1, CURSOR_OPEN_KNOB, open));
}
