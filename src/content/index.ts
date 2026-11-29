import type { ContentAdapter } from "./adapter";
import { curated } from "./curated";

/** The adapter the app loads its world from. */
export const content: ContentAdapter = curated;
