/* The grain on highlighted words. A page's own highlight can only be given a flat colour, so the grain is a layer of
   specks laid over the highlighted lines and mixed into whatever is under it ("overlay"): the ink comes out mottled,
   lighter and darker, as a print's ink does, while words that are nearly black or nearly white stay as they are.
   The layer is fixed to the document, not the screen, so it scrolls with the page without being moved. */
import { KEEP_GRAIN, KEEP_GRAIN_RECTS_MAX, KEEP_GRAIN_TILE_PX } from "../config";

let tile: HTMLCanvasElement | null = null;
/** One square of specks, the same every time. It is drawn here and never loaded, so no page's rules about pictures stop it. */
function specks() {
  if (tile) return tile;
  const n = KEEP_GRAIN_TILE_PX, cv = Object.assign(document.createElement("canvas"), { width: n, height: n }), ctx = cv.getContext("2d");
  if (!ctx) return null;
  const px = ctx.createImageData(n, n);
  let seed = 20261211;
  const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < n * n; i++) {
    /* Mostly mid grey, which changes nothing; some specks pushed to white (ink missing) or black (ink pooled). */
    const r = rand(), v = r < 0.2 ? 255 : r > 0.84 ? 0 : 96 + Math.round(rand() * 64);
    px.data[i * 4] = px.data[i * 4 + 1] = px.data[i * 4 + 2] = v; px.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(px, 0, 0);
  return (tile = cv);
}

/** The lines of words a range covers, on screen. Only the words: a whole paragraph inside the range is not one big box. */
export function linesOf(range: Range): DOMRect[] {
  const out: DOMRect[] = [], top = range.commonAncestorContainer;
  const take = (n: Text) => {
    const r = document.createRange(); r.selectNodeContents(n);
    if (n === range.startContainer) r.setStart(n, range.startOffset);
    if (n === range.endContainer) r.setEnd(n, range.endOffset);
    for (const b of r.getClientRects()) if (b.width > 0.5 && b.height > 0.5 && out.length < KEEP_GRAIN_RECTS_MAX) out.push(b);
  };
  if (top.nodeType === Node.TEXT_NODE) { take(top as Text); return out; }
  const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n && out.length < KEEP_GRAIN_RECTS_MAX; n = walk.nextNode() as Text | null) {
    if (!range.intersectsNode(n) || !n.data.trim()) continue;
    take(n);
  }
  return out;
}

/** A layer of grain. Give it the boxes to grain (as they are on screen now) whenever they change. */
export function grainLayer(name: string) {
  const host = document.createElement(name);
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `all: initial; position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 2147483644; pointer-events: none; mix-blend-mode: overlay; opacity: ${KEEP_GRAIN};`;
  let sig = "";
  return {
    set(rects: DOMRect[]) {
      if (!rects.length) { if (host.isConnected) { host.remove(); sig = ""; } return; }
      if (!host.isConnected) document.documentElement.append(host);
      const at = host.getBoundingClientRect(), img = specks(); if (!img) return;
      const boxes = rects.map(r => [Math.round(r.left - at.left), Math.round(r.top - at.top), Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height))]);
      const next = boxes.join("|"); if (next === sig) return; sig = next;
      while (host.childElementCount > boxes.length) host.lastElementChild!.remove();
      boxes.forEach(([x, y, w, h], i) => {
        const el = (host.children[i] as HTMLCanvasElement | undefined) ?? host.appendChild(document.createElement("canvas"));
        const box = `${x},${y},${w},${h}`; if (el.dataset.box === box) return; el.dataset.box = box;
        el.width = w; el.height = h;
        el.style.cssText = `all: initial; position: absolute; left: ${x}px; top: ${y}px; width: ${w}px; height: ${h}px; image-rendering: pixelated;`;
        const ctx = el.getContext("2d"), fill = ctx?.createPattern(img, "repeat"); if (!ctx || !fill) return;
        /* The specks are placed by where the box is in the document, so they stay put as a highlight grows. */
        ctx.translate(-x, -y); ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
      });
    },
  };
}
