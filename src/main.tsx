import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { content } from "./content";
import { initWorld } from "./engine/state";
import { saveMyWalk } from "./engine/actions";
import { startPresence } from "./shared/presence";
import { startShared } from "./shared/store";
import { App } from "./ui/App";
import "./styles.css";

const root = document.getElementById("root")!;

/* The world is loaded and placed before anything is drawn. */
content.load().then(
  world => {
    initWorld(world);
    void startShared();
    void startPresence();
    /* People at an exhibition walk away without pressing anything: save the walk when the tab is hidden. */
    addEventListener("pagehide", saveMyWalk);
    document.addEventListener("visibilitychange", () => { if (document.hidden) saveMyWalk(); });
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
