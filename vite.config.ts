/* The web build's main page is the garden (index.html, src/places/). The earlier field is kept as an archive page
   (field.html, src/main.tsx), and places.html only sends old addresses on to the main page. catalog.html is the visual
   catalog (src/catalog/), linked from the garden. The base is relative, so the built site works from any folder
   (GitHub Pages serves it from /encounter/). The extension has its own config (vite.extension.config.ts). */
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: { rollupOptions: { input: { main: "index.html", field: "field.html", places: "places.html", catalog: "catalog.html" } } },
});
