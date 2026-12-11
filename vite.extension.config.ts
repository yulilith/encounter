/* Builds the Chrome extension into dist-extension/ in two passes:
   - the content script, with the whole interface in it, plus everything in extension/ copied as it is
     (manifest, settings page, fonts, icons);
   - with --mode background, the background worker, which holds the key and calls the LLM;
   - with --mode keep, the small script that runs on every page so that highlighted words can be kept;
   - with --mode near, the script that runs on every page and shows other people reading the same page;
   - with --mode garden, the garden itself (places.html), which is the extension's new tab page and what opens over a
     web page when you look in through someone's blob. */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const background = mode === "background", keep = mode === "keep", near = mode === "near";
  if (mode === "garden") return {
    base: "./", publicDir: false as const,
    define: { "process.env.NODE_ENV": '"production"' },
    build: { outDir: "dist-extension", emptyOutDir: false, rollupOptions: { input: "places.html" } },
  };
  return {
    publicDir: background || keep || near ? false : "extension",
    define: { "process.env.NODE_ENV": '"production"' },
    /* Other walkers are switched off in the field for now, so their library is left out of it. Only near.js carries it. */
    resolve: near ? {} : { alias: { playhtml: fileURLToPath(new URL("./src/extension/no-playhtml.ts", import.meta.url)) } },
    build: {
      outDir: "dist-extension",
      emptyOutDir: !background && !keep && !near,
      lib: near
        ? { entry: "src/extension/near.ts", formats: ["iife"], name: "EncounterNear", fileName: () => "near.js" }
        : keep
        ? { entry: "src/extension/keep.ts", formats: ["iife"], name: "EncounterKeep", fileName: () => "keep.js" }
        : background
        ? { entry: "src/extension/background.ts", formats: ["iife"], name: "EncounterBackground", fileName: () => "background.js" }
        : { entry: "src/extension/content.tsx", formats: ["iife"], name: "Encounter", fileName: () => "content.js" },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  };
});
