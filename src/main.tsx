import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { content } from "./content";
import { initWorld } from "./engine/state";
import { App } from "./ui/App";
import "./styles.css";

const root = document.getElementById("root")!;

/* The world is loaded and placed before anything is drawn. */
content.load().then(
  world => {
    initWorld(world);
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  },
  err => {
    console.error(err);
    root.textContent = "The world could not be loaded. " + (err instanceof Error ? err.message : "");
  },
);
