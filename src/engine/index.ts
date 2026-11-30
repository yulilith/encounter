/* Starts the walk loop against the DOM that React has already built. Returns a stop function. */
import { BG_DOWNSCALE, GRAIN_CONTRAST, GRAIN_OPACITY, GRAIN_TILE, NARROW_WIDTH, REST_AT, ZOOM_OUT, ZOOM_OUT_NARROW } from "../config";
import { seeded } from "../world/random";
import { $, host } from "../host";
import { attachInput } from "./input";
import { render, type Els } from "./render";
import { CARDS, measureCards as measure, S } from "./state";
import { step } from "./step";
import { drawMinimap, initMinimap } from "./minimap";

/** Starts the frames again after the interface was put away. */
export let wakeEngine: () => void = () => {};

/* Grain over the colour field: one small tile of random light and dark specks, repeated. Drawn once per size.
   It is drawn on a canvas, not loaded as a picture, so a site's rules about pictures can't block it. */
function drawGrain(cv: HTMLCanvasElement) {
  /* One speck per pixel of the screen itself, however dense the screen is, so the grain is as fine as it can be. */
  const dpr = devicePixelRatio || 1;
  cv.width = Math.round(S.W * dpr); cv.height = Math.round(S.H * dpr);
  cv.style.opacity = String(GRAIN_OPACITY);
  const g = cv.getContext("2d")!;
  if (!GRAIN_OPACITY) return;
  const tile = document.createElement("canvas"); tile.width = tile.height = GRAIN_TILE;
  const t = tile.getContext("2d")!, img = t.createImageData(GRAIN_TILE, GRAIN_TILE), rnd = seeded("grain");
  for (let i = 0; i < img.data.length; i += 4) { const v = 127.5 + (rnd() + rnd() - 1) * 127.5 * GRAIN_CONTRAST * 2; img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v)); img.data[i + 3] = 255; }
  t.putImageData(img, 0, 0);
  g.fillStyle = g.createPattern(tile, "repeat")!; g.fillRect(0, 0, cv.width, cv.height);
}

export function startEngine(): () => void {
  const bg = $<HTMLCanvasElement>("bg"), lines = $<HTMLCanvasElement>("lines"), top = $<HTMLCanvasElement>("sketchTop");
  const els: Els = {
    world: $("world"), page: $("page"), edges: $("edges"), stick: $("stick"), bg, lines, grain: $<HTMLCanvasElement>("grain"),
    bctx: bg.getContext("2d")!, lctx: lines.getContext("2d")!, tctx: top.getContext("2d")!,
    marks: [],
    sBody: $("sBody"), sTail1: $("sTail1"), sTail2: $("sTail2"), sLobe: $("sLobe"), sKnob: $("sKnob"),
  };
  for (const c of CARDS) {
    c.el = els.world.querySelector<HTMLElement>(`[data-card="${c.id}"]`)!;
    c.vis = false; c.sx = c.sy = 1e9; c.lastR = -1;
    const mark = host.root.querySelector<HTMLElement>(`[data-mark="${c.id}"]`);
    if (mark) els.marks.push({ c, el: mark });
  }

  /* Card sizes, so drawings can stand at a card's edge. Text reflows when the fonts arrive. */
  document.fonts?.ready.then(measure);

  function resize() {
    S.W = innerWidth; S.H = innerHeight; S.ZmBase = S.W < NARROW_WIDTH ? ZOOM_OUT_NARROW : ZOOM_OUT; S.Zm = S.ZmBase * S.view; S.DPR = Math.min(2, devicePixelRatio || 1);
    bg.width = Math.max(40, Math.round(S.W / BG_DOWNSCALE)); bg.height = Math.max(30, Math.round(S.H / BG_DOWNSCALE));
    lines.width = top.width = Math.round(S.W * S.DPR); lines.height = top.height = Math.round(S.H * S.DPR);
    drawGrain(els.grain);
    measure();
    const p = els.page.style;
    p.width = S.W + "px"; p.height = S.H + "px"; p.left = -S.W / 2 + "px"; p.top = -S.H / 2 + "px";
  }
  resize();
  if (!S.ptr.x && !S.ptr.y) { S.ptr.x = S.W / 2; S.ptr.y = S.H / 2; for (const n of S.drops) { n.x = S.ptr.x; n.y = S.ptr.y; } }

  const ac = new AbortController();
  addEventListener("resize", resize, { signal: ac.signal });
  attachInput(els.world, ac.signal);
  initMinimap(host.root.getElementById("minimap") as HTMLCanvasElement | null, ac.signal);

  let prev = performance.now(), raf = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    step(dt); render(els); drawMinimap(dt);
    /* Back on someone else's page: put the interface away and stop drawing until the next visit. */
    if (host.extension && !S.mode && S.k < REST_AT && Math.hypot(S.cam.x, S.cam.y) < 1) { host.resting = true; raf = 0; host.onRest?.(); return; }
    raf = requestAnimationFrame(loop);
  };
  wakeEngine = () => { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  if (!host.resting) raf = requestAnimationFrame(loop);

  return () => { ac.abort(); cancelAnimationFrame(raf); raf = 0; wakeEngine = () => {}; };
}
