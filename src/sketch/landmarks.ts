/* One small drawing per crossing, so you can tell the strands apart from a distance.
   Each is drawn in a box 280 wide and 320 tall, standing on 0, 0, with up as negative y.
   To change a drawing, edit its function; to change which strand gets which, edit "sketch" in content/world.json. */
import type { Pen } from "./ink";

type P = [number, number];
const line = ({ rc, o }: Pen, a: P, b: P) => rc.line(a[0], a[1], b[0], b[1], o);
const path = ({ rc, o }: Pen, pts: P[]) => rc.linearPath(pts, o);
const curve = ({ rc, o }: Pen, pts: P[]) => rc.curve(pts, o);
/** A few short strokes of ground under a drawing. */
const ground = (p: Pen, half: number) => { line(p, [-half, 0], [half * 0.35, 0]); line(p, [half * 0.5, 2], [half, 1]); };

export const LANDMARKS: Record<string, (p: Pen) => void> = {
  tree(p) {
    curve(p, [[-9, 0], [-7, -60], [-10, -118]]);
    curve(p, [[10, 0], [8, -60], [12, -118]]);
    line(p, [0, -96], [34, -138]);
    curve(p, [[-10, -118], [-78, -122], [-92, -190], [-52, -246], [4, -268], [62, -246], [94, -188], [76, -124], [12, -118]]);
    curve(p, [[-44, -176], [-30, -196], [-10, -188]]);
    curve(p, [[22, -216], [42, -224], [54, -206]]);
    ground(p, 70);
  },
  well(p) {
    p.rc.ellipse(0, -74, 112, 26, p.o);
    line(p, [-56, -74], [-52, 0]); line(p, [56, -74], [52, 0]);
    curve(p, [[-52, 0], [0, 10], [52, 0]]);
    line(p, [-30, -44], [-6, -44]); line(p, [10, -26], [36, -26]); line(p, [-38, -18], [-18, -18]);
    line(p, [-46, -80], [-46, -176]); line(p, [46, -80], [46, -176]);
    path(p, [[-70, -170], [0, -222], [70, -170], [-70, -170]]);
    line(p, [-46, -150], [46, -150]);
    line(p, [0, -150], [0, -112]);
    path(p, [[-11, -112], [11, -112], [8, -92], [-8, -92], [-11, -112]]);
    ground(p, 90);
  },
  gate(p) {
    p.rc.rectangle(-84, -156, 16, 156, p.o); p.rc.rectangle(68, -156, 16, 156, p.o);
    p.rc.circle(-76, -168, 20, p.o); p.rc.circle(76, -168, 20, p.o);
    /* The gate itself, standing a little open */
    line(p, [-66, -124], [44, -136]); line(p, [-66, -34], [44, -46]);
    for (let i = 0; i < 6; i++) { const x = -60 + i * 20; line(p, [x, -142 - i * 2.2], [x, -22 - i * 2.2]); }
    line(p, [-66, -34], [44, -136]);
    ground(p, 110);
  },
  lamp(p) {
    p.rc.rectangle(-16, -16, 32, 16, p.o);
    line(p, [-4, -16], [-3, -214]); line(p, [4, -16], [3, -214]);
    line(p, [-30, -196], [30, -196]);
    path(p, [[-17, -214], [17, -214], [25, -264], [-25, -264], [-17, -214]]);
    path(p, [[-30, -264], [0, -292], [30, -264]]);
    p.rc.circle(0, -298, 8, p.o);
    curve(p, [[-6, -226], [0, -246], [6, -226]]);
    /* A little light */
    line(p, [-44, -240], [-58, -244]); line(p, [44, -240], [58, -244]); line(p, [-40, -268], [-52, -280]); line(p, [40, -268], [52, -280]);
    ground(p, 60);
  },
  bridge(p) {
    p.ctx.translate(0, -30); // lift it so the water clears the card below
    curve(p, [[-128, -6], [-70, -62], [0, -82], [70, -62], [128, -6]]);
    curve(p, [[-92, 0], [-48, -36], [0, -48], [48, -36], [92, 0]]);
    /* The rail and its posts */
    curve(p, [[-128, -44], [-70, -100], [0, -120], [70, -100], [128, -44]]);
    for (const [x, y] of [[-128, -6], [-70, -62], [0, -82], [70, -62], [128, -6]] as P[]) line(p, [x, y], [x, y - 38]);
    /* Water */
    curve(p, [[-60, 12], [-44, 6], [-28, 12], [-12, 6], [4, 12]]);
    curve(p, [[10, 26], [26, 20], [42, 26], [58, 20], [74, 26]]);
  },
  kite(p) {
    path(p, [[34, -306], [88, -244], [44, -160], [-12, -234], [34, -306]]);
    line(p, [34, -306], [44, -160]); line(p, [-12, -234], [88, -244]);
    /* The string, with two bows on it */
    curve(p, [[44, -160], [30, -112], [-4, -84], [-22, -42], [-46, 0]]);
    path(p, [[22, -122], [38, -112], [20, -104], [36, -96]]);
    path(p, [[-10, -72], [6, -62], [-12, -54], [4, -46]]);
    line(p, [-52, 0], [-40, -14]);
    ground(p, 70);
  },
  bell(p) {
    line(p, [-66, 0], [-62, -196]); line(p, [66, 0], [62, -196]);
    line(p, [-82, -196], [82, -196]);
    path(p, [[-82, -196], [0, -230], [82, -196]]);
    line(p, [0, -196], [0, -172]);
    curve(p, [[-40, -84], [-32, -112], [-24, -156], [0, -172], [24, -156], [32, -112], [40, -84]]);
    line(p, [-46, -84], [46, -84]);
    p.rc.circle(0, -72, 14, p.o);
    curve(p, [[0, -64], [5, -44], [-2, -22]]);
    ground(p, 96);
  },
};

/* A sprout: what a planted line looks like. Three slightly different ones, so a row doesn't look stamped. */
export const SPROUTS: ((p: Pen) => void)[] = [
  p => { curve(p, [[0, 0], [-2, -16], [1, -32]]); curve(p, [[1, -32], [-14, -44], [-20, -34], [1, -32]]); curve(p, [[1, -32], [14, -46], [22, -36], [1, -32]]); },
  p => { curve(p, [[0, 0], [3, -14], [-1, -28]]); curve(p, [[-1, -28], [-16, -36], [-18, -24], [-1, -28]]); curve(p, [[0, -18], [14, -30], [20, -20], [0, -18]]); },
  p => { curve(p, [[0, 0], [1, -18], [0, -36]]); curve(p, [[0, -36], [-10, -50], [-16, -40], [0, -36]]); curve(p, [[0, -36], [12, -48], [16, -38], [0, -36]]); line(p, [-6, 0], [6, 0]); },
];
export const SPROUT_BOX = { w: 60, h: 64, ox: 30, oy: 58 };

export const LANDMARK_BOX = { w: 280, h: 340, ox: 140, oy: 318 };
