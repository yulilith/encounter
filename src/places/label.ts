/* The words at the end of a branch are set in a short column of a few lines, so that a passage can say enough to be
   recognised without the plant giving up its room. */
import { PLANT_LABEL_LINES, PLANT_LABEL_WRAP_PX } from "../config";

/** How wide the column of words may be, given how far it is from where the words start to the edge of the page. */
export const columnOf = (room: number) => Math.max(40, Math.min(room, PLANT_LABEL_WRAP_PX));

/** Breaks a label into lines no wider than `wide`. What doesn't fit in the lines allowed is cut, and the cut is marked. */
export function wrapLabel(text: string, wide: number, widthOf: (s: string) => number): string[] {
  const lines: string[] = [], said = text.split(/\s+/).filter(Boolean);
  let line = "", i = 0;
  for (; i < said.length; i++) {
    const next = line ? line + " " + said[i] : said[i];
    if (line && widthOf(next) > wide) {
      if (lines.length === PLANT_LABEL_LINES - 1) break;
      lines.push(line); line = said[i];
    } else line = next;
  }
  /* A label in quotation marks keeps its closing mark when it is cut. */
  const close = text.endsWith("”") ? "”" : "", end = new RegExp(`…?${close}$`);
  if (i < said.length) line = line.replace(/[.,;:!?…]+$/, "") + "…" + close;
  /* A single word too long for the column is cut by the letter. */
  while (line.length > 4 && widthOf(line) > wide) line = line.replace(end, "").slice(0, -1).trimEnd() + "…" + close;
  if (line) lines.push(line);
  return lines;
}
