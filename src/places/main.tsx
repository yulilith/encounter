/* The places prototype's own page (index.html, the main page since 11 December 2026). It is separate from the field in src/ui and shares only the config file,
   the typefaces and the playhtml library with it. */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { askExtension, startShared } from "./store";
import "./places.css";

/* Lilith's typefaces for the build: Krikikrak for names and titles, Aujournuit for reading. */
const files = import.meta.glob("../../extension/fonts/{KrikikrakTape-Light,Aujournuit-Regular}.woff2", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
for (const [path, url] of Object.entries(files)) {
  const family = path.includes("Krikikrak") ? "Krikikrak Tape" : "Aujournuit";
  new FontFace(family, `url("${url}")`).load().then(face => document.fonts.add(face), err => console.warn("a font could not be loaded", path, err));
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
void startShared();
askExtension();
