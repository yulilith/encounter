/* Builds the Chrome extension into dist-extension/ in two passes:
   - the content script, with the whole interface in it, plus everything in extension/ copied as it is
     (manifest, settings page, fonts, icons);
   - with --mode background, the background worker, which holds the key and calls the LLM. */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const background = mode === "background";
  return {
    publicDir: background ? false : "extension",
    define: { "process.env.NODE_ENV": '"production"' },
    /* Other walkers are switched off in the extension for now, so their library is left out of it. */
    resolve: { alias: { playhtml: fileURLToPath(new URL("./src/extension/no-playhtml.ts", import.meta.url)) } },
    build: {
      outDir: "dist-extension",
      emptyOutDir: !background,
      lib: background
        ? { entry: "src/extension/background.ts", formats: ["iife"], name: "EncounterBackground", fileName: () => "background.js" }
        : { entry: "src/extension/content.tsx", formats: ["iife"], name: "Encounter", fileName: () => "content.js" },
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  };
});
