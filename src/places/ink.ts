/* The print. A plant is first drawn roughly, as a "plate" (plant.ts): solid things in the red channel (trunk, twigs,
   grass, words), a soft cloud where the foliage is in the green channel, and solid things that should move with the
   wind (an orchid's leaves, spike and flowers) in the blue channel. This file turns that plate into ink, the way
   natochi.cv's tree is made, which Lilith asked for on 11 December 2026 (the method is theirs; this code is ours):
   - solid shapes get a hard, slightly bitten edge;
   - the foliage cloud is cut into leaves (one slim leaf to a cell, turned at random) and eaten into by holes, so a lump
     of foliage has a lacy edge and gaps you can see twigs through;
   - the ink itself is grainy, thinner in patches, with a little dust on the paper;
   - the foliage sways;
   - an orchid (the blue channel) is printed like the flower on a poster Lilith showed on 11 December 2026: a screen of
     small square dots, eaten away in blobs at its edges and here and there inside. Its thin stems stay solid.
   The result is one ink colour over nothing, so whatever is behind the canvas is the paper.

   It runs on the graphics card (WebGL). Where that isn't there, the plate is shown as plain silhouettes instead. */
import { PRINT_BITE, PRINT_LINE_FADE, PRINT_LINE_GRAIN, PRINT_LINE_HALO, PRINT_LINE_NOISE, PRINT_WARP_PX, PRINT_LINE_FULL, PRINT_LINE_PX, PRINT_ORCHID_LINES, PRINT_WAVE_LEN_PX, PRINT_WAVE_PX, PRINT_DOTS, PRINT_DOT_FILL, PRINT_DOT_PX, PRINT_DUST, PRINT_EAT, PRINT_EAT_SIZE, PRINT_EAT_SOFT, PRINT_FULL, PRINT_GAPS, PRINT_GRAIN, PRINT_GRAIN_PX } from "../config";

export type Print = {
  ink: string;      // the ink's colour, as #rrggbb
  ink2?: string;    // a second ink for a photographed plant's lit parts, so it is printed in two colours
  leaf: number;     // the size of a leaf, in pixels of the canvas
  wind: number;     // how far the foliage sways, in pixels of the canvas
  ground: number;   // where the ground is, in pixels from the top (nothing sways there)
  time: number;     // seconds
  seed: number;     // so that two plants don't share one pattern of leaves
  dpr: number;      // canvas pixels to a screen pixel
  texture?: number; // how a photographed plant is screened (PRINT_TEXTURES in config.ts); 0, the wavy lines, when left out
};

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `precision highp float;
uniform sampler2D uPlate;
uniform vec2 uRes;
uniform vec3 uInk, uInk2;
uniform float uTwo;
uniform float uLeaf, uWind, uGround, uTime, uSeed, uGrainPx, uGrain, uBite, uGaps, uFull, uDust, uDot, uDotFill, uEat, uSoft, uEatSize, uLines, uLinePx, uWave, uWaveLen, uLineFull, uWarp, uLineNoise, uHalo, uLineGrain, uTex;

float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float h21b(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.07 + 13.7; a *= .5; } return s; }

/* One leaf to a cell: a slim ellipse, nudged and turned at random. 1 at its middle, 0 at its edge, less outside. */
float leaves(vec2 p, float size) {
  vec2 g = p / size, c = floor(g), f = fract(g);
  float best = -2.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), id = c + o;
    vec2 d = o + vec2(h21(id + 1.7), h21(id + 8.3)) - f;
    float a = h21(id + 4.1) * 6.2832, ca = cos(a), sa = sin(a);
    vec2 r = vec2(ca * d.x + sa * d.y, ca * d.y - sa * d.x) / vec2(.74, .36);
    best = max(best, 1. - length(r));
  }
  return best;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  /* Wind: a slow lean and a quicker shiver, nothing at the ground and most at the top. */
  float up = clamp((uGround - px.y) / max(uGround, 1.), 0., 1.);
  vec2 push = vec2(sin(uTime * .7 + px.y * .004 + uSeed) + .45 * sin(uTime * 1.9 + px.x * .011 + px.y * .017),
                   .3 * sin(uTime * 1.3 + px.x * .009 + uSeed)) * uWind * up * up;
  vec4 still = texture2D(uPlate, px / uRes), moved = texture2D(uPlate, (px - push) / uRes);
  float cloud = moved.g;

  /* Solid things: a hard edge, a little bitten. */
  float bite = (vn(px * .42 + uSeed * 3.) - .5) * uBite + (vn(px * 1.6 + 5.) - .5) * uBite * .55;
  float cov = smoothstep(.47, .53, still.r + bite);
  /* Solid things that sway: the same edge, carried along with them. */
  vec2 mp = px - push;
  /* The screen of dots, a little turned. Every plant's masses are printed through it, so they are of one family. */
  vec2 q = abs(fract(mat2(.966, .259, -.259, .966) * mp / uDot) - .5);
  float dots = step(max(q.x, q.y), uDotFill);
  /* Printed in lines, the orchid's shapes are first pushed about, so that no edge is the clean curve it was drawn as. */
  vec2 sp = mp;
  if (uLines > .5) sp += (vec2(fbm(mp / (uWaveLen * 3.2) + uSeed), fbm(mp / (uWaveLen * 3.2) + 40. + uSeed)) - .47) * uWarp * 2.
                       + (vec2(vn(mp / (uWaveLen * .7) + 3.), vn(mp / (uWaveLen * .7) + 17.)) - .5) * uWarp * .5;
  float here = texture2D(uPlate, sp / uRes).b, soft = here * 2., wide = 0., rough = 0., light = 0.;
  for (int i = 0; i < 8; i++) {
    float an = float(i) * .7854 + .3, rr = mod(float(i), 2.) < .5 ? uSoft : uSoft * .5;
    vec2 dir = vec2(cos(an), sin(an));
    soft += texture2D(uPlate, (sp + dir * rr) / uRes).b;
    if (uLines > .5) wide += texture2D(uPlate, (sp + dir * uSoft * 3.2) / uRes).b;
  }
  soft /= 10.; wide /= 8.;
  if (soft > .03 || wide > .03) {
    float bite2 = (vn(mp * .42 + uSeed * 3.) - .5) * uBite * (1. + 2. * uLines) + (vn(mp * 1.6 + 5.) - .5) * uBite * .55;
    float hard = smoothstep(.47, .53, here + bite2);
    /* Eaten in blobs: big ones and small ones. */
    float v = soft + (fbm(mp / uEatSize + uSeed * 5.) - .47) * uEat + (vn(mp / (uEatSize * .2) + 9.) - .5) * .34;
    float eaten = smoothstep(.47, .53, v);
    /* A thin thing (a stem) has too little in it to be eaten: it stays as it is. */
    float stem = hard * (1. - smoothstep(.28, .42, soft));
    /* Only ever eaten away, never added to: the gaps between petals stay open. */
    if (uLines > .5) {
      /* A screen of wavy lines, as on the second poster: each line as thick as the flower is light there. */
      float wx = mp.x + uWave * (sin(mp.y / uWaveLen + uSeed) + .5 * sin(mp.y / (uWaveLen * 2.7) + mp.x / (uWaveLen * 9.) + 1.7))
                 + (vn(mp / (uWaveLen * 1.3) + 61.) - .5) * uWave * 1.6;
      float li = floor(wx / uLinePx), d = abs(fract(wx / uLinePx) - .5) * 2.;
      /* How light it is here: the shape, soft at its edges, in uneven light, each line a little different from the next. */
      float tone = mix(here, soft, .2);
      light = smoothstep(.56, .7, tone);                    // where a second ink, if there is one, takes over: the plant's lit parts
      tone *= 1. + uLineNoise * ((fbm(sp / (uWaveLen * 4.5) + 3. + uSeed) - .47) * 1.7 + (vn(sp / (uLinePx * 2.2) + 7.) - .5) * .5);
      tone *= .82 + .36 * h21(vec2(li, 3.));
      tone += wide * uHalo * (.4 + 1.2 * vn(mp / (uWaveLen * 2.) + 90.));
      float lines;
      if (uTex < .5) {
        /* 0, waves: the wavy screen. A line breaks off here and there. */
        tone *= smoothstep(.06, .2, vn(vec2(li * 7.3, mp.y / (uLinePx * 7.))));
        lines = smoothstep(.1, -.1, d - tone * uLineFull) * step(.04, tone);
      } else if (uTex < 1.5) {
        /* 1, grain: no screen at all. Each speck of ink is there or not by chance, more often where it is light, in clumps. */
        float g1 = h21b(floor(mp / uGrainPx) + uSeed * 3.), g2 = vn(mp / (uGrainPx * 2.6) + 19.), g3 = h21b(floor(mp / (uGrainPx * .5)) + 5.);
        float n = g1 * .5 + g2 * .32 + g3 * .18;
        lines = smoothstep(-.05, .05, .3 + tone * .92 - n) * step(.04, tone);
      } else if (uTex < 2.5) {
        /* 2, photocopy: only ink or paper. Light parts fill, dark parts drop out, and the edge between them is rough and speckled. */
        float t = .36 + tone * .8 + (fbm(mp / (uWaveLen * 1.1) + uSeed) - .47) * .5 + (h21b(floor(mp / uGrainPx) + 9.) - .5) * .4;
        lines = smoothstep(.46, .52, t) * step(.04, tone);
        lines = max(lines, step(.9, h21b(floor(mp / uGrainPx) + 41.)));                              // stray specks in the dark parts
      } else if (uTex < 3.5) {
        /* 3, dots: a newspaper screen of round dots, bigger where it is light, none of them quite round. */
        vec2 cell = mat2(.891, .454, -.454, .891) * mp / (uLinePx * 1.35), id = floor(cell);
        vec2 off = fract(cell) - .5 + (vec2(h21(id), h21(id + 7.)) - .5) * .18;
        float rad = sqrt(clamp(tone, 0., 1.)) * .78 * (.88 + .24 * h21(id + 3.));
        lines = smoothstep(.07, -.07, length(off) - rad + (vn(mp / (uLinePx * .35) + 13.) - .5) * .16) * step(.04, tone);
      } else {
        /* 4, mix: all three at once. The lightest parts fill like a photocopy, the middle is a screen of dots, and grain eats into both. */
        float t = .12 + tone * .8 + (fbm(mp / (uWaveLen * 1.1) + uSeed) - .47) * .5;
        float fill = smoothstep(.46, .52, t);
        vec2 cell = mat2(.891, .454, -.454, .891) * mp / (uLinePx * 1.35), id = floor(cell);
        vec2 off = fract(cell) - .5 + (vec2(h21(id), h21(id + 7.)) - .5) * .18;
        float rad = sqrt(clamp(tone, 0., 1.)) * .74 * (.88 + .24 * h21(id + 3.));
        float dot = smoothstep(.07, -.07, length(off) - rad + (vn(mp / (uLinePx * .35) + 13.) - .5) * .16);
        float n = h21b(floor(mp / uGrainPx) + uSeed * 3.) * .6 + vn(mp / (uGrainPx * 2.6) + 19.) * .4;
        lines = max(fill, dot) * smoothstep(-.05, .05, .62 + tone * .5 - n) * step(.04, tone);
      }
      /* A thin thing keeps its shape only in the screens that could lose it. */
      if (uTex > .5 && uTex < 2.5) stem = 0.;
      cov = max(cov, max(lines, stem));
      rough = max(lines, stem);
    } else cov = max(cov, max(eaten * dots * hard, stem));
  }

  /* Foliage: the cloud, cut into leaves and eaten into by holes. */
  if (cloud > .012) {
    vec2 lp = px - push + uSeed * 31.;
    float lf = leaves(lp, uLeaf);
    float gaps = fbm(lp / (uLeaf * 8.5) + 23.);
    float v = cloud * uFull + (clamp(lf, -.7, 1.) - .4) * .78 - (gaps - .5) * uGaps;
    cov = max(cov, smoothstep(.46, .54, v) * dots);
  }

  /* The ink: grainy, and thinner in patches. Then dust on the paper. */
  float thin = vn(px * .045 + 71.);
  float grain = h21b(floor(px / uGrainPx) + uSeed * 7.);
  float a = cov * (1. - .8 * step(1. - uGrain * (.4 + 1.3 * thin * thin) * (1. + (uLineGrain - 1.) * rough), grain));
  /* The orchid's ink also takes unevenly, in soft patches. */
  a *= 1. - .3 * rough * smoothstep(.52, .72, fbm(px * .02 + 11.));
  float dust = step(1. - uDust, h21b(floor(px / (uGrainPx * 1.5)) + 311.));
  a = max(a, dust * .85);
  gl_FragColor = vec4(mix(uInk, uInk2, uTwo * light) * a, a);
}`;

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

export class Ink {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private flat: CanvasRenderingContext2D | null = null;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private plate: HTMLCanvasElement | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    let gl: WebGLRenderingContext | null = null;
    try { gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); } catch { /* none */ }
    if (gl && this.setUp(gl)) this.gl = gl; else this.flat = canvas.getContext("2d");
  }
  private setUp(gl: WebGLRenderingContext) {
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("[print]", gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const v = make(gl.VERTEX_SHADER, VERT), f = make(gl.FRAGMENT_SHADER, FRAG); if (!v || !f) return false;
    const prog = gl.createProgram()!; gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("[print]", gl.getProgramInfoLog(prog)); return false; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    for (const u of ["uPlate", "uRes", "uInk", "uInk2", "uTwo", "uLeaf", "uWind", "uGround", "uTime", "uSeed", "uGrainPx", "uGrain", "uBite", "uGaps", "uFull", "uDust", "uDot", "uDotFill", "uEat", "uSoft", "uEatSize", "uLines", "uLinePx", "uWave", "uWaveLen", "uLineFull", "uWarp", "uLineNoise", "uHalo", "uLineGrain", "uTex"]) this.at[u] = gl.getUniformLocation(prog, u);
    gl.uniform1i(this.at.uPlate, 0);
    return true;
  }
  /** False once the graphics card has taken the canvas back (it does that when too many are in use). */
  get alive() { return this.gl ? !this.gl.isContextLost() : !!this.flat; }

  /** Takes a freshly drawn plate. The canvas should be the same size as the plate. */
  load(plate: HTMLCanvasElement) {
    this.plate = plate;
    const gl = this.gl; if (!gl) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate);
  }
  /** Prints the plate last loaded. */
  print(o: Print) {
    const { canvas, gl } = this, [r, g, b] = rgb(o.ink);
    if (!gl) { this.printFlat(r, g, b); return; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const u = this.at;
    gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform3f(u.uInk, r, g, b); { const [r2, g2, b2] = rgb(o.ink2 ?? o.ink); gl.uniform3f(u.uInk2, r2, g2, b2); gl.uniform1f(u.uTwo, o.ink2 ? 1 : 0); }
    gl.uniform1f(u.uLeaf, o.leaf); gl.uniform1f(u.uWind, o.wind); gl.uniform1f(u.uGround, o.ground);
    gl.uniform1f(u.uTime, o.time % 4000); gl.uniform1f(u.uSeed, (o.seed % 977) / 97);
    gl.uniform1f(u.uGrainPx, PRINT_GRAIN_PX * o.dpr); gl.uniform1f(u.uGrain, PRINT_GRAIN); gl.uniform1f(u.uBite, PRINT_BITE);
    gl.uniform1f(u.uGaps, PRINT_GAPS); gl.uniform1f(u.uFull, PRINT_FULL); gl.uniform1f(u.uDust, PRINT_DUST);
    gl.uniform1f(u.uDot, Math.max(2, PRINT_DOT_PX * o.dpr)); gl.uniform1f(u.uDotFill, PRINT_DOTS ? PRINT_DOT_FILL : 0.6); gl.uniform1f(u.uEat, PRINT_EAT);
    gl.uniform1f(u.uLines, PRINT_ORCHID_LINES ? 1 : 0); gl.uniform1f(u.uLineFull, PRINT_LINE_FULL); gl.uniform1f(u.uLinePx, Math.max(3, PRINT_LINE_PX * o.dpr)); gl.uniform1f(u.uWave, PRINT_WAVE_PX * o.dpr); gl.uniform1f(u.uWaveLen, PRINT_WAVE_LEN_PX * o.dpr);
    gl.uniform1f(u.uWarp, PRINT_ORCHID_LINES ? PRINT_WARP_PX * o.dpr : 0); gl.uniform1f(u.uLineNoise, PRINT_LINE_NOISE); gl.uniform1f(u.uHalo, PRINT_LINE_HALO); gl.uniform1f(u.uLineGrain, PRINT_LINE_GRAIN); gl.uniform1f(u.uTex, o.texture ?? 0);
    gl.uniform1f(u.uSoft, o.leaf * (PRINT_ORCHID_LINES ? PRINT_LINE_FADE : PRINT_EAT_SOFT)); gl.uniform1f(u.uEatSize, o.leaf * PRINT_EAT_SIZE);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** Without a graphics card: the plate's shapes as they are, in the ink's colour. */
  private printFlat(r: number, g: number, b: number) {
    const { flat, plate, canvas } = this; if (!flat || !plate) return;
    const src = plate.getContext("2d")!.getImageData(0, 0, plate.width, plate.height), d = src.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i] > 127 || d[i + 1] > 96 || d[i + 2] > 127 ? 255 : 0;
      d[i] = r * 255; d[i + 1] = g * 255; d[i + 2] = b * 255; d[i + 3] = a;
    }
    flat.clearRect(0, 0, canvas.width, canvas.height); flat.putImageData(src, 0, 0);
  }
  /** Hands the canvas back to the graphics card. */
  end() { try { this.gl?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* gone already */ } }
}
