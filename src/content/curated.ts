/* The curated world: content/world.json, written and fact-checked by hand. */
import { validate, type ContentAdapter } from "./adapter";

export const curated: ContentAdapter = {
  async load() {
    const file = await import("../../content/world.json");
    return validate(file.default);
  },
};
