/* The web build has two pages: the field (index.html) and the places prototype (places.html).
   The extension has its own config (vite.extension.config.ts). */
import { defineConfig } from "vite";

export default defineConfig({
  build: { rollupOptions: { input: { main: "index.html", places: "places.html" } } },
});
