/* Starts the walk loop against the DOM that React has already built. Returns a stop function. */
import { BG_DOWNSCALE, NARROW_WIDTH, ZOOM_OUT, ZOOM_OUT_NARROW } from "../config";
import { attachInput } from "./input";
import { render, type Els } from "./render";
import { CARDS, S } from "./state";
import { step } from "./step";

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;

export function startEngine(): () => void {
  const bg = $<HTMLCanvasElement>("bg"), lines = $<HTMLCanvasElement>("lines"), top = $<HTMLCanvasElement>("sketchTop");
  const els: Els = {
    world: $("world"), page: $("page"), edges: $("edges"), stick: $("stick"), bg, lines,
    bctx: bg.getContext("2d")!, lctx: lines.getContext("2d")!, tctx: top.getContext("2d")!,
    marks: [],
    sBody: $("sBody"), sTail1: $("sTail1"), sTail2: $("sTail2"), sLobe: $("sLobe"), sKnob: $("sKnob"),
  };
  for (const c of CARDS) {
    c.el = els.world.querySelector<HTMLElement>(`[data-card="${c.id}"]`)!;
    c.vis = false; c.sx = c.sy = 1e9; c.lastR = -1;
    const mark = document.querySelector<HTMLElement>(`[data-mark="${c.id}"]`);
    if (mark) els.marks.push({ c, el: mark });
  }

  /* Card sizes, so drawings can stand at a card's edge. Text reflows when the fonts arrive. */
  const measure = () => { for (const c of CARDS) { c.w = c.el.offsetWidth || c.w; c.h = c.el.offsetHeight || c.h; } };
  document.fonts?.ready.then(measure);

  function resize() {
    S.W = innerWidth; S.H = innerHeight; S.Zm = S.W < NARROW_WIDTH ? ZOOM_OUT_NARROW : ZOOM_OUT; S.DPR = Math.min(2, devicePixelRatio || 1);
    bg.width = Math.max(40, Math.round(S.W / BG_DOWNSCALE)); bg.height = Math.max(30, Math.round(S.H / BG_DOWNSCALE));
    lines.width = top.width = Math.round(S.W * S.DPR); lines.height = top.height = Math.round(S.H * S.DPR);
    measure();
    const p = els.page.style;
    p.width = S.W + "px"; p.height = S.H + "px"; p.left = -S.W / 2 + "px"; p.top = -S.H / 2 + "px";
  }
  resize();
  if (!S.ptr.x && !S.ptr.y) { S.ptr.x = S.W / 2; S.ptr.y = S.H / 2; for (const n of S.drops) { n.x = S.ptr.x; n.y = S.ptr.y; } }

  const ac = new AbortController();
  addEventListener("resize", resize, { signal: ac.signal });
  attachInput(els.world, ac.signal);

  let prev = performance.now(), raf = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    step(dt); render(els);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return () => { ac.abort(); cancelAnimationFrame(raf); };
}
