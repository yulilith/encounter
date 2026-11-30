import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { content } from "./content";
import { CARDS, initDirections, initWorld } from "./engine/state";
import { enter, saveMyWalk } from "./engine/actions";
import { host } from "./host";
import { startPresence } from "./shared/presence";
import { startShared } from "./shared/store";
import { App } from "./ui/App";
import "./styles.css";

const root = document.getElementById("root")!;

/* Development only: open /?layers to try the extension's field here, with blank stand-in pages and no searches.
   It is for checking how the layers move; the pages are not real and nothing is asked of the LLM. */
if (import.meta.env.DEV && new URLSearchParams(location.search).has("layers")) {
  host.extension = true;
  initDirections();
  for (const c of CARDS) { c.empty = false; c.title = c.id; c.why = `stand-in page · ${c.dir}, layer ${(c.step ?? 0) + 1}`; }
  createRoot(root).render(<App onReady={enter} />);
}
/* The world is loaded and placed before anything is drawn. */
else content.load().then(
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
