/* The web build's main page is the garden (index.html, src/places/). The earlier field is kept as an archive page
   (field.html, src/main.tsx), and places.html only sends old addresses on to the main page.
   The extension has its own config (vite.extension.config.ts). */
import { defineConfig } from "vite";

export default defineConfig({
  build: { rollupOptions: { input: { main: "index.html", field: "field.html", places: "places.html" } } },
});
