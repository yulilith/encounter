/* One interface for where the world's content comes from. Phase 1 is the curated set;
   the Wikipedia adapter (phase 2) plugs in here without the rest of the app changing. */
import type { WorldContent } from "../world/types";

export type ContentAdapter = { load(): Promise<WorldContent> };

const MAX_STRANDS_PER_THING = 3;

/** Checks content before it is placed, and says plainly what is wrong with it. */
export function validate(raw: unknown): WorldContent {
  const w = raw as WorldContent;
  const problems: string[] = [];
  if (!w?.page || !Array.isArray(w.strands) || !Array.isArray(w.things)) throw new Error("world content needs a page, strands and things");

  const strandIds = new Set<string>(), thingIds = new Set<string>();
  for (const s of w.strands) {
    if (!s.id || !s.title) problems.push(`a strand is missing its id or title`);
    if (strandIds.has(s.id)) problems.push(`strand id "${s.id}" is used twice`);
    strandIds.add(s.id);
  }
  for (const t of w.things) {
    if (!t.id || !t.title) problems.push(`a thing is missing its id or title`);
    if (thingIds.has(t.id)) problems.push(`thing id "${t.id}" is used twice`);
    thingIds.add(t.id);
  }
  for (const t of w.things) {
    const n = t.strands?.length ?? 0;
    if (n < 1 || n > MAX_STRANDS_PER_THING) problems.push(`"${t.id}" sits on ${n} strands; it needs 1 to ${MAX_STRANDS_PER_THING}`);
    for (const s of t.strands ?? []) if (!strandIds.has(s)) problems.push(`"${t.id}" names a strand that doesn't exist: "${s}"`);
    if (t.link && !t.link.startsWith("https://")) problems.push(`"${t.id}" has a link that isn't https`);
    for (const l of t.links ?? []) if (!thingIds.has(l)) problems.push(`"${t.id}" links to a thing that doesn't exist: "${l}"`);
  }
  if (!Array.isArray(w.page.body) || !w.page.title) problems.push("the start page needs a title and body");
  if (!Array.isArray(w.page.mentions)) problems.push("the start page needs a mentions list (it can be empty)");
  else for (const m of w.page.mentions) if (!thingIds.has(m)) problems.push(`the start page mentions a thing that doesn't exist: "${m}"`);

  if (problems.length) throw new Error("world content has problems:\n- " + problems.join("\n- "));
  return w;
}
