/* The kit for the places prototype: the colour sets, the window shapes, and the drawings of every thing that can stand in a place.
   The look is taken from Lilith's references (10 December 2026): garden windows in flat pop colours, a pink and green cabinet of
   curiosities, a pine in a gradient vase, a red line-drawn swing, round platforms holding playground things. Real things, unreal colours.

   Every drawing stands on its feet at (0, 0), grows upward (negative y) and is about 100 units wide and tall. */
import { useEffect, useState, type ReactNode } from "react";
import { BLOB_RADIUS, TYPE_MS_PER_CHAR, TYPE_START_MS } from "../config";
import { BLOB_CSS, BLOB_FILL, blobDefs, blobFilter, blobPath } from "./blob";
export { BLOBS, blobTint } from "./blob";

/* ---------- Colour sets ---------- */
export type Palette = {
  name: string;
  sky: [string, string]; // the background behind the place, top to bottom
  stops?: [number, string][]; // if the sky is more than a plain run from one colour to the other: each colour and how far down it sits (0 to 1)
  ground: string;        // the top of the platform
  rim: string;           // its side
  a: string; b: string; c: string; // the three colours things are drawn in
  ink: string; paper: string;
  print: string;         // the one ink a plant is printed in against this sky
};
export const PALETTES: Palette[] = [
  { name: "peony", sky: ["#ff8fd6", "#fff1fa"], ground: "#1fb357", rim: "#0c7a36", a: "#ff2f92", b: "#0b6b2e", c: "#ffe14a", ink: "#141414", paper: "#fff7fb", print: "#0b5a2a" },
  { name: "playground", sky: ["#cfd6da", "#ffe234"], ground: "#fff8e1", rim: "#f2311d", a: "#f2311d", b: "#2f6fed", c: "#ff9fc6", ink: "#1c1c1c", paper: "#ffffff", print: "#e02a18" },
  { name: "fan", sky: ["#ff66b3", "#ff7cc0"], ground: "#f3f3ef", rim: "#e2ff5c", a: "#e2ff5c", b: "#9a7fc4", c: "#a23a1c", ink: "#2a0a1c", paper: "#fff7ea", print: "#e2ff5c" },   // after a window in the wall reference Lilith picked on 11 December 2026 (reference/wall-reference): lime on flat pink
  { name: "dusk", sky: ["#ff8ab4", "#8aa4ff"], ground: "#2447d6", rim: "#0f2a94", a: "#ff4fa3", b: "#ffe14a", c: "#9be7c4", ink: "#1a1030", paper: "#fff7ea", print: "#fff04a" },   // after a window in the wall reference Lilith picked on 11 December 2026 (reference/wall-reference): bright yellow on pink falling into blue
  { name: "sky", sky: ["#4db5ff", "#d4f3ff"], ground: "#ff5a3c", rim: "#c53a22", a: "#1fb357", b: "#ffe14a", c: "#ffffff", ink: "#0a1c3a", paper: "#fff7ea", print: "#e8185a" },   // after a window in the wall reference Lilith picked on 11 December 2026 (reference/wall-reference): pink-red on blue fading pale
  { name: "night", sky: ["#201e23", "#2d2b31"], ground: "#ff4fd8", rim: "#b3209a", a: "#c6ff3d", b: "#22d3ee", c: "#ffb020", ink: "#0a0a0a", paper: "#f6f6f6", print: "#c9c7cf" },
  { name: "mint", sky: ["#8fecc8", "#f2fff9"], ground: "#ff8fc7", rim: "#e0509a", a: "#2447d6", b: "#ff5a3c", c: "#ffe14a", ink: "#12302a", paper: "#ffffff", print: "#2140c8" },
  { name: "lime", sky: ["#d6f08f", "#fbfde9"], ground: "#f3ead7", rim: "#8fb0ff", a: "#2447d6", b: "#1fb357", c: "#ff9fdc", ink: "#1d0c4a", paper: "#fbfde9", print: "#5a25c9" },
  { name: "olive", sky: ["#c9f02c", "#fff8ae"], ground: "#e6e1e8", rim: "#c4108a", a: "#c4108a", b: "#ff8fd6", c: "#e6e1e8", ink: "#1c2006", paper: "#fff7ea", print: "#c4108a" },   // after a window in the wall reference Lilith picked on 11 December 2026 (reference/wall-reference): magenta on bright chartreuse fading to pale yellow. This slot was incantation, which she found too much
];
/** The colour for words set straight on a colour set's sky: its ink on a light sky, its paper on a dark one. */
export const onSky = (p: Palette) => {
  const n = parseInt(p.sky[0].slice(1), 16), light = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return light > 110 ? p.ink : p.paper;
};
/** A second ink for a plant: whichever of the set's three colours stands furthest from the first ink and from the sky. */
export const secondInk = (p: Palette) => {
  const v = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), d = (a: string, b: string) => Math.hypot(...v(a).map((n, i) => n - v(b)[i]));
  return [p.a, p.b, p.c].map(c => [Math.min(d(c, p.print), d(c, p.sky[0]), d(c, p.sky[1])), c] as const).sort((a, b) => b[0] - a[0])[0][1];
};
export const paletteOf = (i: number) => PALETTES[((i % PALETTES.length) + PALETTES.length) % PALETTES.length];

/* ---------- Window shapes: each fills a 100 × 100 box. Several pieces together make one opening. ---------- */
const around = (n: number, r: number, size: number, turn = -90) =>
  Array.from({ length: n }, (_, i) => { const t = (turn + (360 / n) * i) * Math.PI / 180; return <circle key={i} cx={50 + r * Math.cos(t)} cy={50 + r * Math.sin(t)} r={size} />; });
export const WINDOWS: { name: string; shape: ReactNode; w?: number }[] = [   // w: how wide the frame really is in its box of 100, plus 2 each side; the wall draws it that wide, so the gaps between neighbours come out even
  { name: "plum blossom", w: 98, shape: <>{around(5, 25, 24)}<circle cx={50} cy={50} r={26} /></> },
  { name: "tablet", w: 82, shape: <rect x={11} y={4} width={78} height={92} rx={24} /> },   // was a vase, which Lilith did not like (11 December 2026); kept in this place so that everyone else's window stays the one it was
  { name: "scallop", w: 92, shape: <path d="M22,6 H78 A16,16 0 0 0 94,22 V78 A16,16 0 0 0 78,94 H22 A16,16 0 0 0 6,78 V22 A16,16 0 0 0 22,6 Z" /> },
  { name: "four petals", w: 98, shape: <>{around(4, 24, 25)}<rect x={26} y={26} width={48} height={48} /></> },
  { name: "ogee", w: 92, shape: <path d="M50,3 C58,12 70,14 84,14 C92,14 94,22 94,30 V70 C94,78 92,86 84,86 C70,86 58,88 50,97 C42,88 30,86 16,86 C8,86 6,78 6,70 V30 C6,22 8,14 16,14 C30,14 42,12 50,3 Z" /> },
  { name: "fan", shape: <path d="M-0.7,64.3 A56,56 0 0 1 100.7,64.3 L69.9,78.7 A22,22 0 0 0 30.1,78.7 Z" transform="translate(0,-6)" /> },
  { name: "oval", w: 80, shape: <ellipse cx={50} cy={50} rx={38} ry={47} /> },
  { name: "octagon", w: 96, shape: <polygon points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30" /> },
  { name: "gourd", w: 66, shape: <><circle cx={50} cy={27} r={24} /><circle cx={50} cy={66} r={31} /></> },
  { name: "arch", w: 80, shape: <path d="M12,96 V44 A38,38 0 0 1 88,44 V96 Z" /> },
  { name: "cross", w: 94, shape: <path d="M30,5 H70 A25,25 0 0 0 95,30 V70 A25,25 0 0 0 70,95 H30 A25,25 0 0 0 5,70 V30 A25,25 0 0 0 30,5 Z" /> },
  { name: "hexagon", w: 88, shape: <polygon points="50,3 92,27 92,73 50,97 8,73 8,27" /> },
  { name: "moon", w: 96, shape: <circle cx={50} cy={50} r={46} /> },
  { name: "diamond", w: 98, shape: <polygon points="50,3 97,50 50,97 3,50" /> },
  /* Tall frames, after garden windows and screen panels (Lilith's reference sheet, 11 December 2026). New ones go at the end, so everyone's window stays the one it was. */
  { name: "bracket", w: 72, shape: <path d="M16,22 C16,13 24,12 30,12 C40,12 45,8 50,3 C55,8 60,12 70,12 C76,12 84,13 84,22 V78 C84,87 76,88 70,88 C60,88 55,92 50,97 C45,92 40,88 30,88 C24,88 16,87 16,78 Z" /> },
  { name: "screen", w: 72, shape: <path d="M30,3 H70 C70,10 76,15 84,15 V85 C76,85 70,90 70,97 H30 C30,90 24,85 16,85 V15 C24,15 30,10 30,3 Z" /> },
  { name: "lantern", w: 72, shape: <path d="M50,3 C54,9 60,13 68,13 C78,13 84,20 84,30 C84,36 81,40 81,50 C81,60 84,64 84,70 C84,80 78,87 68,87 C60,87 54,91 50,97 C46,91 40,87 32,87 C22,87 16,80 16,70 C16,64 19,60 19,50 C19,40 16,36 16,30 C16,20 22,13 32,13 C40,13 46,9 50,3 Z" /> },
  { name: "tall petals", w: 78, shape: <><circle cx={50} cy={25} r={22} /><circle cx={50} cy={75} r={22} /><circle cx={35} cy={50} r={22} /><circle cx={65} cy={50} r={22} /><rect x={30} y={22} width={40} height={56} /></> },
  { name: "stele", w: 70, shape: <path d="M17,30 A33,27 0 0 1 83,30 V84 C83,91 78,97 70,97 H30 C22,97 17,91 17,84 Z" /> },
  { name: "cloud panel", w: 74, shape: <path d="M35,3 H65 A9,9 0 0 0 74,12 A10,10 0 0 0 85,22 V78 A10,10 0 0 0 74,88 A9,9 0 0 0 65,97 H35 A9,9 0 0 0 26,88 A10,10 0 0 0 15,78 V22 A10,10 0 0 0 26,12 A9,9 0 0 0 35,3 Z" /> },
  { name: "tall oval", w: 72, shape: <ellipse cx={50} cy={50} rx={34} ry={47} /> },
];
export const windowOf = (i: number) => WINDOWS[((i % WINDOWS.length) + WINDOWS.length) % WINDOWS.length];

/* ---------- Things ---------- */
/** What a drawing is given: the colour set, a way to name one of the place's gradients, and the picture a scroll shows. */
export type Draw = { p: Palette; grad: (name: "ab" | "ac" | "ba" | "ca") => string; img?: string };
/** `h` is how tall the drawing stands, so a label or spark can sit just above it. */
export type Kind = { id: string; h: number; name: string; group: "playground" | "plants" | "furniture"; draw: (d: Draw) => ReactNode };

const line = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
/** A box seen from above and to one side, standing on (x, y), s wide on each side. */
const box = (x: number, y: number, s: number, top: string, left: string, right: string, key?: number) => (
  <g key={key}>
    <polygon points={`${x - s},${y - s / 2} ${x},${y} ${x},${y - s} ${x - s},${y - s * 1.5}`} fill={left} />
    <polygon points={`${x},${y} ${x + s},${y - s / 2} ${x + s},${y - s * 1.5} ${x},${y - s}`} fill={right} />
    <polygon points={`${x},${y - s} ${x + s},${y - s * 1.5} ${x},${y - s * 2} ${x - s},${y - s * 1.5}`} fill={top} />
  </g>
);
const books = (x: number, y: number, n: number, cols: string[]) =>
  Array.from({ length: n }, (_, i) => <rect key={i} x={x + i * 6} y={y + (i % 3) * 2} width={5} height={17 - (i % 3) * 2} fill={cols[i % cols.length]} />);

export const KINDS: Kind[] = [
  /* ----- playground ----- */
  { id: "swing", h: 92, name: "swing", group: "playground", draw: ({ p }) => (
    <g {...line} stroke={p.a} strokeWidth={4}>
      <path d="M-30,-92 L-18,-8 M30,-92 L18,-8" opacity={0.45} />
      <path d="M-44,0 L-30,-92 L30,-92 L44,0" />
      <path d="M-10,-92 V-30 M10,-92 V-30" strokeWidth={1.8} />
      <rect x={-13} y={-31} width={26} height={5} rx={2} fill={p.b} stroke="none" />
    </g>
  ) },
  { id: "slide", h: 76, name: "slide", group: "playground", draw: ({ p }) => (
    <g {...line}>
      <path d="M-36,0 V-70 M-20,0 V-70 M-36,-14 H-20 M-36,-30 H-20 M-36,-46 H-20" stroke={p.ink} strokeWidth={3} />
      <rect x={-40} y={-76} width={26} height={7} rx={2} fill={p.b} />
      <path d="M-14,-72 C12,-70 18,-12 46,-6" stroke={p.a} strokeWidth={10} />
      <path d="M-14,-72 C12,-70 18,-12 46,-6" stroke={p.c} strokeWidth={3} />
    </g>
  ) },
  { id: "seesaw", h: 40, name: "seesaw", group: "playground", draw: ({ p }) => (
    <g {...line}>
      <polygon points="-9,0 9,0 0,-18" fill={p.b} />
      <path d="M-44,-28 L44,-10" stroke={p.a} strokeWidth={6} />
      <path d="M-34,-27 v-11 h8 M34,-13 v-11 h-8" stroke={p.ink} strokeWidth={2.5} />
      <circle cx={-44} cy={-30} r={5} fill={p.c} /><circle cx={44} cy={-12} r={5} fill={p.c} />
    </g>
  ) },
  { id: "cubes", h: 56, name: "blocks", group: "playground", draw: ({ p }) => (
    <g>{box(-20, 0, 17, p.c, p.a, p.b)}{box(20, -2, 13, p.a, p.b, p.c)}{box(-20, -34, 10, p.b, p.c, p.a)}</g>
  ) },
  { id: "stairs", h: 64, name: "steps", group: "playground", draw: ({ p }) => (
    <g>
      <path d="M-40,0 H40 V-64 H20 V-48 H0 V-32 H-20 V-16 H-40 Z" fill={p.c} />
      <path d="M-40,-16 H-20 M-20,-32 H0 M0,-48 H20 M20,-64 H40" {...line} stroke={p.ink} strokeWidth={3} />
      <path d="M40,-64 V0" {...line} stroke={p.a} strokeWidth={4} />
    </g>
  ) },
  { id: "hammock", h: 60, name: "hammock", group: "playground", draw: ({ p }) => (
    <g {...line}>
      <path d="M-42,0 V-60 M42,0 V-60" stroke={p.ink} strokeWidth={4} />
      <path d="M-42,-54 Q0,-4 42,-54 Q0,-26 -42,-54 Z" fill={p.a} />
      <path d="M-42,-54 Q0,-4 42,-54 M-22,-41 Q-10,-24 0,-30 M22,-41 Q10,-24 0,-30" stroke={p.c} strokeWidth={1.6} />
    </g>
  ) },
  { id: "ladder", h: 96, name: "ladder", group: "playground", draw: ({ p }) => (
    <g {...line} stroke={p.ink} strokeWidth={3.5}>
      <path d="M-16,0 L0,-96 M10,0 L26,-96" />
      {[16, 34, 52, 70, 86].map(h => <path key={h} d={`M${-16 + h / 6},${-h} h26`} stroke={p.a} />)}
    </g>
  ) },
  { id: "pond", h: 32, name: "pond", group: "playground", draw: ({ p }) => (
    <g>
      <ellipse cx={0} cy={-12} rx={47} ry={19} fill={p.paper} />
      <ellipse cx={0} cy={-13} rx={41} ry={15} fill={p.b} />
      <ellipse cx={-14} cy={-13} rx={10} ry={4.5} fill={p.c} /><ellipse cx={16} cy={-9} rx={7} ry={3} fill={p.c} />
      <circle cx={-12} cy={-16} r={3.5} fill={p.a} />
      <path d="M22,-18 q6,-3 10,2" {...line} stroke={p.paper} strokeWidth={1.5} />
    </g>
  ) },
  /* ----- plants ----- */
  { id: "bonsai", h: 122, name: "pine in a vase", group: "plants", draw: ({ p, grad }) => (
    <g {...line}>
      <path d="M-17,-18 q-3,10 -9,18 M17,-18 q3,10 9,18 M-6,-18 V-4 M6,-18 V-4" stroke={p.a} strokeWidth={4} />
      <rect x={-22} y={-24} width={44} height={6} rx={2} fill={p.a} />
      <path d="M-12,-24 C-24,-32 -24,-46 -11,-50 L-8,-64 H8 L11,-50 C24,-46 24,-32 12,-24 Z" fill={grad("ba")} />
      <path d="M-22,-40 q-5,-2 -4,5 M22,-40 q5,-2 4,5" stroke={p.a} strokeWidth={2.5} />
      <path d="M0,-64 C-8,-78 10,-86 -2,-100" stroke={p.ink} strokeWidth={4.5} />
      <g fill={p.ink}>
        <ellipse cx={-18} cy={-100} rx={18} ry={6} /><ellipse cx={12} cy={-108} rx={20} ry={7} />
        <ellipse cx={26} cy={-92} rx={13} ry={5} /><ellipse cx={-4} cy={-117} rx={13} ry={5} />
      </g>
    </g>
  ) },
  { id: "willow", h: 104, name: "willow", group: "plants", draw: ({ p }) => (
    <g {...line}>
      <path d="M0,0 C-5,-30 7,-52 0,-80" stroke={p.ink} strokeWidth={3.5} />
      <path d="M0,-80 C-20,-104 -42,-74 -44,-40 M0,-80 C12,-112 42,-92 46,-50 M0,-70 C-10,-92 -26,-80 -28,-54 M0,-76 C16,-96 28,-78 30,-52" stroke={p.ink} strokeWidth={1.4} />
      {[[-40, -58, p.b], [-44, -44, p.a], [-30, -84, p.b], [-27, -62, p.c], [-16, -92, p.a], [14, -100, p.b], [30, -96, p.c], [42, -72, p.b], [45, -56, p.a], [29, -64, p.b], [22, -88, p.a], [-8, -86, p.b]]
        .map(([x, y, c], i) => <ellipse key={i} cx={x as number} cy={y as number} rx={5} ry={2.4} fill={c as string} transform={`rotate(${i * 47} ${x} ${y})`} />)}
    </g>
  ) },
  { id: "bamboo", h: 106, name: "bamboo", group: "plants", draw: ({ p }) => (
    <g {...line}>
      <path d="M-12,0 V-82 M2,0 V-104 M15,0 V-70" stroke={p.b} strokeWidth={5} strokeDasharray="17 2.5" strokeLinecap="butt" />
      {[[-12, -80, -1], [2, -100, 1], [15, -68, 1], [2, -74, -1], [-12, -56, 1]].map(([x, y, s], i) => (
        <g key={i} fill={i % 2 ? p.a : p.b} transform={`translate(${x},${y}) scale(${s},1)`}>
          <path d="M0,0 q12,-10 24,-4 q-12,6 -24,4 Z" /><path d="M0,0 q10,2 18,12 q-12,-2 -18,-12 Z" />
        </g>
      ))}
    </g>
  ) },
  { id: "lotus", h: 102, name: "lotus", group: "plants", draw: ({ p }) => (
    <g {...line}>
      <path d="M0,0 C-3,-30 5,-50 0,-72 M-6,0 C-10,-20 -22,-28 -22,-40" stroke={p.b} strokeWidth={3} />
      <ellipse cx={-22} cy={-42} rx={24} ry={9} fill={p.b} />
      <path d="M-44,-42 h44" stroke={p.c} strokeWidth={1.2} />
      {[-50, -25, 0, 25, 50].map(r => <ellipse key={r} cx={0} cy={-86} rx={6} ry={15} fill={Math.abs(r) === 25 ? p.paper : p.a} transform={`rotate(${r} 0 -72)`} />)}
      <circle cx={0} cy={-74} r={4} fill={p.c} />
    </g>
  ) },
  { id: "plum", h: 110, name: "plum branch", group: "plants", draw: ({ p }) => (
    <g {...line}>
      <path d="M-6,-54 V-42 C-21,-35 -23,-10 -14,0 H14 C23,-10 21,-35 6,-42 V-54 Z" fill={p.b} />
      <path d="M-9,-56 H9" stroke={p.b} strokeWidth={5} />
      <path d="M0,-56 C-5,-74 13,-84 7,-106 M3,-76 L22,-90 M2,-66 L-16,-82" stroke={p.ink} strokeWidth={2.6} />
      {[[7, -106], [22, -90], [-16, -82], [11, -94], [-7, -74], [14, -84], [-2, -92]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 3.6 : 4.6} fill={i % 2 ? p.a : p.c} />)}
    </g>
  ) },
  { id: "rock", h: 86, name: "garden rock", group: "plants", draw: ({ p }) => (
    <g>
      <path d="M-24,0 C-38,-20 -20,-30 -27,-52 C-30,-74 -6,-88 4,-72 C20,-84 36,-58 23,-41 C38,-24 29,-6 20,0 Z" fill={p.a} />
      <ellipse cx={-6} cy={-52} rx={8} ry={11} fill={p.ink} opacity={0.75} /><ellipse cx={10} cy={-24} rx={6} ry={8} fill={p.ink} opacity={0.75} />
      <path d="M-16,-20 q4,-8 12,-6" {...line} stroke={p.c} strokeWidth={2} />
    </g>
  ) },
  /* ----- furniture ----- */
  { id: "cabinet", h: 104, name: "cabinet", group: "furniture", draw: ({ p }) => (
    <g>
      <rect x={-31} y={-104} width={62} height={104} rx={2} fill={p.ink} />
      <rect x={-26} y={-99} width={52} height={24} fill="#3a3a3a" />{books(-24, -95, 8, [p.a, p.c, p.b, p.paper])}
      <rect x={-26} y={-72} width={52} height={24} fill="#3a3a3a" />{books(-24, -68, 5, [p.c, p.a, p.paper])}
      <circle cx={16} cy={-56} r={6} fill={p.a} /><rect x={13} y={-64} width={6} height={4} fill={p.c} />
      <rect x={-26} y={-44} width={25} height={40} fill={p.a} /><rect x={1} y={-44} width={25} height={40} fill={p.a} />
      <circle cx={-5} cy={-24} r={3.2} fill={p.c} /><circle cx={5} cy={-24} r={3.2} fill={p.c} />
      <path d="M-20,-36 q7,6 0,12 q-7,6 0,12 M20,-36 q-7,6 0,12 q7,6 0,12" {...line} stroke={p.c} strokeWidth={1.3} opacity={0.8} />
    </g>
  ) },
  { id: "cupboard", h: 72, name: "cupboard", group: "furniture", draw: ({ p }) => (
    <g>
      <rect x={-34} y={-48} width={68} height={48} rx={2} fill={p.ink} />
      <rect x={-30} y={-44} width={60} height={9} fill={p.b} />
      <rect x={-30} y={-32} width={29} height={28} fill={p.a} /><rect x={1} y={-32} width={29} height={28} fill={p.a} />
      <circle cx={0} cy={-18} r={8} fill={p.c} /><path d="M0,-26 V-10" stroke={p.ink} strokeWidth={1.5} />
      <path d="M-10,-48 C-16,-56 -12,-66 -6,-68 H6 C12,-66 16,-56 10,-48 Z" fill={p.c} /><rect x={-5} y={-72} width={10} height={4} fill={p.a} />
    </g>
  ) },
  { id: "jar", h: 70, name: "ginger jar", group: "furniture", draw: ({ p, grad }) => (
    <g>
      <path d="M-11,-54 C-32,-47 -32,-10 -15,0 H15 C32,-10 32,-47 11,-54 Z" fill={grad("ac")} />
      <circle cx={0} cy={-28} r={12} fill="none" stroke={p.paper} strokeWidth={2} /><circle cx={0} cy={-28} r={4.5} fill={p.b} />
      <rect x={-11} y={-61} width={22} height={7} rx={2} fill={p.ink} /><circle cx={0} cy={-65} r={4.5} fill={p.c} />
    </g>
  ) },
  { id: "lantern", h: 108, name: "lantern", group: "furniture", draw: ({ p }) => (
    <g {...line}>
      <path d="M-18,0 H18 M0,0 V-66" stroke={p.ink} strokeWidth={3.5} />
      <rect x={-15} y={-104} width={30} height={36} rx={12} fill={p.c} />
      <rect x={-10} y={-107} width={20} height={6} rx={2} fill={p.a} /><rect x={-10} y={-71} width={20} height={6} rx={2} fill={p.a} />
      <path d="M-6,-100 V-72 M6,-100 V-72 M0,-102 V-70" stroke={p.a} strokeWidth={1.2} opacity={0.7} />
    </g>
  ) },
  { id: "bench", h: 50, name: "bench", group: "furniture", draw: ({ p }) => (
    <g {...line}>
      <path d="M-30,-48 V0 M30,-48 V0" stroke={p.ink} strokeWidth={4} />
      <rect x={-38} y={-50} width={76} height={7} rx={2} fill={p.b} /><rect x={-38} y={-38} width={76} height={5} rx={2} fill={p.b} />
      <rect x={-40} y={-26} width={80} height={8} rx={2} fill={p.a} />
    </g>
  ) },
  { id: "table", h: 56, name: "table and chair", group: "furniture", draw: ({ p }) => (
    <g {...line}>
      <path d="M-34,-36 V0 M2,-36 V0" stroke={p.ink} strokeWidth={3} />
      <rect x={-40} y={-42} width={48} height={7} rx={2} fill={p.c} />
      <path d="M18,-22 V0 M38,-52 V0" stroke={p.a} strokeWidth={3.5} />
      <rect x={15} y={-26} width={26} height={6} rx={2} fill={p.a} />
      <circle cx={-16} cy={-49} r={6} fill={p.b} />
    </g>
  ) },
  { id: "gate", h: 95, name: "moon gate", group: "furniture", draw: ({ p }) => (
    <g>
      <path fillRule="evenodd" d="M-46,-86 H46 V0 H-46 Z M-30,-36 a30,30 0 1 0 60,0 a30,30 0 1 0 -60,0 Z" fill={p.c} />
      <circle cx={0} cy={-36} r={30} fill="none" stroke={p.b} strokeWidth={4} />
      <rect x={-50} y={-95} width={100} height={10} rx={3} fill={p.a} />
      {[-40, -24, -8, 8, 24, 40].map(x => <circle key={x} cx={x} cy={-85} r={4} fill={p.a} />)}
    </g>
  ) },
  { id: "birdhouse", h: 104, name: "birdhouse", group: "furniture", draw: ({ p }) => (
    <g {...line}>
      <path d="M0,0 V-60 M-10,0 H10" stroke={p.ink} strokeWidth={3.5} />
      <polygon points="-15,-60 15,-60 15,-86 0,-100 -15,-86" fill={p.c} />
      <path d="M-21,-84 L0,-104 L21,-84" stroke={p.a} strokeWidth={5.5} />
      <circle cx={0} cy={-77} r={5.5} fill={p.ink} /><path d="M-4,-66 h8" stroke={p.ink} strokeWidth={2} />
    </g>
  ) },
  { id: "scroll", h: 106, name: "picture", group: "furniture", draw: ({ p, img }) => (
    <g {...line}>
      <path d="M-22,-30 L-30,0 M22,-30 L30,0" stroke={p.ink} strokeWidth={3} />
      <rect x={-33} y={-106} width={66} height={80} rx={2} fill={p.a} />
      <rect x={-27} y={-100} width={54} height={68} fill={p.paper} />
      {img && <image href={img} x={-27} y={-100} width={54} height={68} preserveAspectRatio="xMidYMid slice" />}
      <path d="M-36,-106 H36" stroke={p.ink} strokeWidth={4} />
    </g>
  ) },
];
export const kindOf = (id: string) => KINDS.find(k => k.id === id) ?? KINDS[0];
/** What a kept passage is put in when nobody has chosen: these take turns. */
export const HOLDERS = ["jar", "cabinet", "plum", "lantern", "bonsai", "cupboard", "birdhouse", "cubes"];

/* Other people. Nobody is drawn as a person and nobody has a name here: someone else in the same place is a small soft
   blob of ink specks drifting over the ground, in an ink picked afresh on every visit. It says "someone is here" and nothing about who.
   The shapes and colours are in blob.ts, which the extension draws from too. */
/** The prints and the slow breathing of the blobs. Put once on the page; every blob refers to them by name. */
export function BlobDefs() {
  return (
    <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden="true">
      <style>{BLOB_CSS}</style>
      <defs dangerouslySetInnerHTML={{ __html: blobDefs() }} />
    </svg>
  );
}
/** Someone else: one soft blob floating a little over the ground. The ground is at (0, 0). `small` is for one drawn
    much smaller than usual, so that its specks still show. */
export function Blob({ i, small }: { i: number; small?: boolean }) {
  return (
    <g className="blob" transform={`translate(0 ${-BLOB_RADIUS * 0.9})`}>
      <path className="body" d={blobPath(i)} fill={BLOB_FILL} filter={blobFilter(i, small)} />
    </g>
  );
}

/** Text that spells itself out, letter by letter, once. The whole text holds its place from the start (the letters still
    to come are there but unseen), so nothing moves as it types. */
export function Typed({ text, wait = 0 }: { text: string; wait?: number }) {
  const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [n, setN] = useState(still ? text.length : 0);
  useEffect(() => {
    if (still) { setN(text.length); return; }
    let raf = 0; const from = performance.now() + TYPE_START_MS + wait;
    const step = (now: number) => { const k = Math.max(0, Math.floor((now - from) / TYPE_MS_PER_CHAR)); setN(Math.min(text.length, k)); if (k < text.length) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text]);   // eslint-disable-line react-hooks/exhaustive-deps
  return n >= text.length ? <>{text}</> : <><span aria-hidden="true">{text.slice(0, n)}<span style={{ visibility: "hidden" }}>{text.slice(n)}</span></span><span className="sr-only">{text}</span></>;
}
