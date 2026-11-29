import { CROSSING_AT, PAGE, STRANDS, THINGS } from "./content";
import { placeWorld } from "./placement";

export { PAGE };
export const WORLD = placeWorld(THINGS, STRANDS, CROSSING_AT);
