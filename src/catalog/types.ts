/* The catalog's content, one tab a section. The words are Lilith's, read out of the catalog in Figma by
   scripts/catalog-data.mjs into data.json. */
export type Fig = { src: string; caption?: string; wide?: boolean };
export type Item = {
  label?: string; text?: string; tag?: string; meta?: string; parts?: { label: string; text: string }[]; notes?: string[];
  cells?: Record<string, string>; sky?: string[]; ink?: string; columns?: string[][];
};
export type Slide = {
  kind: "slide"; type: string; title?: string; lead?: string; leadLabel?: string; body?: string[]; labels?: string[];
  items?: Item[]; figs: Fig[]; links?: { text: string; url: string }[]; notes?: string[]; sketch?: string[];
};
export type Block = Slide | { kind: "shelf" } | { kind: "screens" };
export type Tab = { id: string; label: string; number?: string; heading: string; intro?: string; cover?: string; blocks: Block[] };
export type Book = {
  title: string; author: string; year?: string; publisher?: string; place?: string; container?: string; cite: string;
  kind: "book" | "essay"; noteLabel?: string; note: string[]; quotes: string[]; figs: Fig[];
};
