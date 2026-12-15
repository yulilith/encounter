/* A picture printed the way a risograph prints: two inks and nothing else. The picture's tones become a dot screen in
   the plant's ink, over a flat, slightly out-of-register layer of the page's second colour, with the speckle of real ink.
   The paper is whatever is behind it. */
import { useEffect, useRef } from "react";
import { PLANT_SHOT_ASPECT, PLANT_SHOT_PX, PRINT_SHOT_CONTRAST, PRINT_SHOT_GRAIN, PRINT_SHOT_SCREEN_PX, PRINT_SHOT_SHIFT_PX, PRINT_SHOT_TINT, PRINT_SHOT_WHITE_PAGE } from "../config";

let probe: CanvasRenderingContext2D | null = null;
/** Any CSS colour as red, green and blue. */
function rgb(colour: string): [number, number, number] {
  probe ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!probe) return [0, 0, 0];
  probe.clearRect(0, 0, 1, 1); probe.fillStyle = "#000"; probe.fillStyle = colour; probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}
const lum = (c: [number, number, number]) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
/** A speck of noise for a pixel: the same every time, so the print doesn't shimmer when it is drawn again. */
const speck = (x: number, y: number) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

/** `aspect` is the picture's height for a width of 1. Left out, it is the top of a page (PLANT_SHOT_ASPECT). */
export function Riso({ src, ink, second, paper, alt, screen = PRINT_SHOT_SCREEN_PX, aspect = PLANT_SHOT_ASPECT }: { src: string; ink: string; second: string; paper: string; alt: string; screen?: number; aspect?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    let gone = false; const img = new Image();
    img.onload = () => {
      if (gone) return;
      const dpr = Math.min(2, devicePixelRatio || 1), W = Math.min(PLANT_SHOT_PX, Math.round(cv.clientWidth * dpr) || PLANT_SHOT_PX), H = Math.round(W * aspect);
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d", { willReadFrequently: true }); if (!ctx) return;
      /* The top of the page, as wide as the picture. */
      const sh = Math.min(img.naturalHeight, img.naturalWidth * aspect);
      ctx.drawImage(img, 0, 0, img.naturalWidth, sh, 0, 0, W, H);
      const px = ctx.getImageData(0, 0, W, H), d = px.data;
      const a = rgb(ink), b = rgb(second);
      const light = new Float32Array(W * H); let mean = 0;
      for (let i = 0; i < W * H; i++) { light[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255; mean += light[i] / (W * H); }
      /* Ink darker than the paper prints the picture's darks. Ink lighter than the paper would print its lights, but a
         page that is mostly white would then be one slab of ink, so there the ink prints the darks too: the words. */
      const dark = lum(a) < lum(rgb(paper)) || mean > PRINT_SHOT_WHITE_PAGE;
      const tone = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) {
        const l = light[i], c = dark ? 1 - l : l;
        tone[i] = Math.min(1, Math.max(0, (c - 0.5) * PRINT_SHOT_CONTRAST + 0.5));
      }
      const cell = screen * dpr, f = (Math.PI * 2) / cell, s = Math.SQRT1_2, shift = Math.round(PRINT_SHOT_SHIFT_PX * dpr);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, n = speck(x, y);
        /* The dot screen, turned 45 degrees. */
        const u = (x + y) * s, v = (x - y) * s, screen = 0.5 + 0.25 * (Math.cos(u * f) + Math.cos(v * f));
        const dots = Math.min(1, Math.max(0, (tone[i] + (n - 0.5) * PRINT_SHOT_GRAIN - screen) * 3.2 + 0.5)) * (0.84 + 0.16 * speck(x >> 2, y >> 2));
        /* The second colour: flat wherever there is any tone at all, and a little out of register. */
        const j = Math.min(H - 1, y + shift) * W + Math.max(0, x - shift);
        const flat = tone[j] > 0.22 ? PRINT_SHOT_TINT * (0.8 + 0.2 * n) : 0;
        const al = dots + flat * (1 - dots);
        d[i * 4] = al ? (a[0] * dots + b[0] * flat * (1 - dots)) / al : 0;
        d[i * 4 + 1] = al ? (a[1] * dots + b[1] * flat * (1 - dots)) / al : 0;
        d[i * 4 + 2] = al ? (a[2] * dots + b[2] * flat * (1 - dots)) / al : 0;
        d[i * 4 + 3] = al * 255;
      }
      ctx.putImageData(px, 0, 0);
    };
    img.src = src;
    return () => { gone = true; };
  }, [src, ink, second, paper, screen, aspect]);
  return <canvas ref={ref} className="riso" role="img" aria-label={alt} style={{ aspectRatio: `1 / ${aspect}` }} />;
}
