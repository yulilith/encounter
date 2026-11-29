import { checkWorld, placeWorld } from "./placement";
import type { PlacedWorld, StartPage, WorldContent } from "./types";

/* Set once, before anything is drawn. One world, the same for everyone. */
export let PAGE: StartPage;
export let WORLD: PlacedWorld;

export function setWorld(content: WorldContent) {
  PAGE = content.page;
  WORLD = placeWorld(content);
  if (import.meta.env.DEV) for (const p of checkWorld(WORLD)) console.warn("[world] " + p);
}
