/* The walker: a small figure, drawn facing right. Standing on 0, 0, about 36 units tall. */
import type { Pen } from "./ink";

type P = [number, number];
const line = ({ rc, o }: Pen, a: P, b: P) => rc.line(a[0], a[1], b[0], b[1], o);

function figure(p: Pen, legs: [P, P], arms: [P, P], lift = 0) {
  const hip: P = [0, -13 - lift], neck: P = [0.5, -24 - lift];
  p.rc.circle(1, -30.5 - lift, 12, p.o);
  line(p, [5, -34 - lift], [10.5, -33 - lift]); // the brim of a cap, so you can see which way it faces
  line(p, neck, hip);
  line(p, hip, legs[0]); line(p, hip, legs[1]);
  const shoulder: P = [0.4, -22 - lift];
  line(p, shoulder, arms[0]); line(p, shoulder, arms[1]);
}

export const WALKER_POSES: Record<"idle" | "stride" | "pass", (p: Pen) => void> = {
  idle: p => figure(p, [[-3, 0], [3.2, 0]], [[-4, -13], [4.4, -13.5]]),
  stride: p => figure(p, [[-6.5, 0], [7, -0.6]], [[6, -15], [-5.5, -15.5]]),
  pass: p => figure(p, [[-1, 0], [3, -3.5]], [[1.5, -13.5], [-1.5, -13.5]], 1.2),
};

export const WALKER_BOX = { w: 36, h: 48, ox: 16, oy: 44 };
