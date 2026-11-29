/* The world model from SPEC.md section 4. */

export type Thing = {
  id: string;
  title: string;
  src: string;
  body: string;
  link?: string;
  strands: string[];
  /** Ids of things this one links to, in the author's order. Used by dig (milestone 5). */
  links?: string[];
  /** Optional override; otherwise the why line is generated from the strands. */
  why?: string;
  /** A short name shown at the screen edge so you can steer by it. */
  landmark?: string;
};

/** `sketch` names the small drawing that marks this strand's crossing (see src/sketch/landmarks.ts). */
export type Strand = { id: string; title: string; body: string; sketch?: string };

/** The page you start on. `mentions` lists the things it touches directly. */
export type StartPage = { title: string; by: string; body: string[]; mentions: string[] };

/** What a content adapter hands over: what is there. Where it goes is decided by placement. */
export type WorldContent = { page: StartPage; strands: Strand[]; things: Thing[] };

export type PlacedThing = Thing & { x: number; y: number; why: string };
export type PlacedCrossing = Strand & { x: number; y: number };
export type PlacedWorld = { things: PlacedThing[]; crossings: PlacedCrossing[] };
