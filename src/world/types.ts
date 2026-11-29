/* The world model from SPEC.md section 4. */

export type Thing = {
  id: string;
  title: string;
  src: string;
  body: string;
  link?: string;
  strands: string[];
  links?: string[];
  why?: string;
  /** Reference-only: a short name shown at the screen edge so you can steer by it. */
  landmark?: string;
};

export type Strand = { id: string; title: string; body: string };

export type StartPage = { title: string; by: string; body: string[] };

export type PlacedThing = Thing & { x: number; y: number; why: string };
export type PlacedCrossing = Strand & { x: number; y: number };
export type PlacedWorld = { things: PlacedThing[]; crossings: PlacedCrossing[] };
