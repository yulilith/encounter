import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { content } from "./content";
import { CARDS, initDirections, initWorld } from "./engine/state";
import { enter, saveMyWalk } from "./engine/actions";
import { host } from "./host";
import { startPresence } from "./shared/presence";
import { startShared } from "./shared/store";
import { App } from "./ui/App";
import { HOMESPACE_STAND_INS } from "./config";
import { loadHomespace, standIns } from "./homespace/state";
import "./styles.css";
import fonts from "./extension/fonts.json";

/* The typefaces that are kept as files (not on Google Fonts) are loaded here for the web app; the extension loads its own. */
const fontFiles = import.meta.glob("../extension/fonts/*.woff2", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
for (const f of fonts) {
  const url = fontFiles["../extension/fonts/" + f.file];
  if (!url || f.family === "Hanken Grotesk" || f.family === "Newsreader" || f.family === "Nanum Pen Script") continue;
  new FontFace(f.family, `url("${url}")`, { style: f.style, weight: f.weight }).load().then(face => document.fonts.add(face), err => console.warn("a font could not be loaded", f.file, err));
}

const root = document.getElementById("root")!;

/* Development only: open /?layers to try the extension's field here, with blank stand-in pages and no searches.
   It is for checking how the layers move; the pages are not real and nothing is asked of the LLM. */
if (import.meta.env.DEV && new URLSearchParams(location.search).has("layers")) {
  host.extension = true;
  initDirections();
  void loadHomespace();
  for (const c of CARDS) { c.empty = false; c.title = c.id; c.why = `stand-in page · ${c.dir}, layer ${(c.step ?? 0) + 1}`; }
  createRoot(root).render(<App onReady={enter} />);
}
/* The world is loaded and placed before anything is drawn. */
else content.load().then(
  world => {
    initWorld(world);
    /* Your home space is read back. The first time, a few of the curated things wait on its shelf as stand-ins for pages met earlier. */
    void loadHomespace().then(() => standIns(CARDS.filter(c => c.kind === "note" && c.link).slice(0, HOMESPACE_STAND_INS)));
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
