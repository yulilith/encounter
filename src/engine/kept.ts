/* The world you come back to. When you click into a page, the pages found so far and where they sit are kept for the
   rest of the tab's session. Stepping off the page you entered (or any page of that world) puts you back in the same
   world, at that page's spot: the earlier pages are where they were, the ground has the same lines, and only the
   directions are made afresh. Nothing here is saved beyond the session or sent anywhere. */
import { CONTOUR_HOME_HEIGHT, CONTOUR_PAGE_HEIGHT, CONTOUR_STEP_RISE, PAGE_GAP, PAGE_SCALE_OUT, ARTICLE_SPACING } from "../config";
import { host } from "../host";
import { CARDS, S, type Card } from "./state";

export type KeptPage = { url: string; title: string; src: string; why: string; x: number; y: number; hill: number };
export type KeptWorld = {
  /** Every page lying in the world, the one you were standing on included. */
  pages: KeptPage[];
  /** The page you clicked into. */
  entered: string;
  /** Where the pages you actually entered lie, in the order you entered them. */
  trail: [number, number][];
  /** How far the world has been carried since the very first page, so the ground's shape stays the same. */
  ground: [number, number];
};

/** How high a page's hill stands in the topography lines. */
export const hillOf = (c: Card) => c.hill ?? CONTOUR_PAGE_HEIGHT + (c.step ?? 0) * CONTOUR_STEP_RISE;

const norm = (u: string) => { try { const p = new URL(u); return p.hostname.replace(/^www\./, "") + p.pathname.replace(/\/+$/, ""); } catch { return u; } };
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** The world as it is at the moment you click into a page. */
export function snapshot(into: Card): KeptWorld | null {
  if (!host.page || !into.link) return null;
  const pages: KeptPage[] = [{ url: host.page.url, title: host.page.title, src: host.page.site, why: S.homeWhy, x: 0, y: 0, hill: S.homeHill ?? CONTOUR_HOME_HEIGHT }];
  for (const c of CARDS) if (c.dir && !c.empty && c.link) pages.push({ url: c.link, title: c.title, src: c.src ?? "", why: c.why, x: c.x, y: c.y, hill: hillOf(c) });
  return { pages, entered: into.link, trail: [...S.trail, [into.x, into.y]], ground: [S.ground.x, S.ground.y] };
}

/** Which page of a kept world this is, if any: the same address, or failing that the page you clicked into on the same site
    (sites often send you on to a slightly different address). */
export function findIn(world: KeptWorld, urls: string[]): KeptPage | null {
  const here = urls.map(norm);
  const exact = world.pages.find(p => here.includes(norm(p.url)));
  if (exact) return exact;
  const entered = world.pages.find(p => p.url === world.entered);
  return entered && urls.some(u => hostOf(u) === hostOf(entered.url)) ? entered : null;
}

/** The pages that were already lying in the world, to be set down again around the page you are stepping off. */
export let KEPT: KeptPage[] = [];

/** Puts you back into a kept world at one of its pages. Call before the places for new pages are laid out. */
export function restore(world: KeptWorld, at: KeptPage) {
  KEPT = world.pages.filter(p => p !== at).map(p => ({ ...p, x: p.x - at.x, y: p.y - at.y }));
  S.ground = { x: world.ground[0] + at.x, y: world.ground[1] + at.y };
  S.homeHill = at.hill; S.homeWhy = at.why;
  const trail = world.trail.map(([x, y]) => [x - at.x, y - at.y] as [number, number]), last = trail[trail.length - 1];
  /* Coming back to an earlier page by the browser's own back button is entering it too. */
  if (!last || Math.hypot(last[0], last[1]) > 1) trail.push([0, 0]);
  S.trail = trail;
}

/** A place for a new page is moved further out along its own way until it is clear of the pages already lying there. */
export function clearOfKept(x: number, y: number): [number, number] {
  if (!KEPT.length) return [x, y];
  const w = innerWidth * PAGE_SCALE_OUT, h = innerHeight * PAGE_SCALE_OUT, gap = PAGE_GAP * ARTICLE_SPACING;
  const far = Math.hypot(x, y) || 1, ux = x / far, uy = y / far, stride = Math.min(w, h) * 0.3;
  for (let n = 0; n < 40 && KEPT.some(p => Math.abs(p.x - x) < w * (1 + gap) && Math.abs(p.y - y) < h * (1 + gap)); n++) { x += ux * stride; y += uy * stride; }
  return [x, y];
}
