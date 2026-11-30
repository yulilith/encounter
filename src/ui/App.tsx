import { memo, useEffect, useRef } from "react";
import { startEngine } from "../engine";
import { plantLine, toggle } from "../engine/actions";
import { CARDS, coarse } from "../engine/state";
import { useUi } from "../engine/ui";
import { useWalk } from "../directions/store";
import { host } from "../host";
import { DEPTH_LAYERS, STEER_BY_CURSOR, TRACE_MAX_CHARS } from "../config";
import { CardView } from "./CardView";
import { Cursor } from "./Cursor";
import { Directions } from "./Directions";
import { HomeUi, HomeWorld } from "./Homespace";
import { ReadingPanel } from "./ReadingPanel";
import { StartPage } from "./StartPage";
import { Summary } from "./Summary";

/* The things in the field. In the extension a path grows as you walk it, so this list is drawn again when places are added;
   the places already there keep their elements, which the engine goes on moving. */
function Cards() {
  useWalk();
  return <>{CARDS.map(c => <CardView key={c.id} card={c} />)}</>;
}

/* Built once. After this the engine moves these elements directly, so they must never re-render. */
const World = memo(function World() {
  return (
    <>
      <canvas id="bg" aria-hidden="true" />
      <canvas id="grain" aria-hidden="true" />
      <canvas id="lines" aria-hidden="true" />
      <div id="world">
        <StartPage />
        <Cards />
      </div>
      <HomeWorld />
      <canvas id="sketchTop" aria-hidden="true" />
      <div id="edges" />
      <div id="marks">
        {CARDS.filter(c => c.landmark).map(c => <div className="mark" data-mark={c.id} key={c.id}>{c.landmark}</div>)}
      </div>
      {/* The minimap: the whole field in a corner. The engine draws it and walks you to where you click. */}
      {host.extension && <canvas id="minimap" role="button" aria-label="map of the field. click a spot to walk there" title="click a spot to walk there" />}
    </>
  );
});

export function App({ onReady }: { onReady?: () => void }) {
  const { mode, atHome, whisper, traceOpen, toast, toastOn } = useUi();
  const traceIn = useRef<HTMLInputElement>(null);
  useEffect(() => { const stop = startEngine(); onReady?.(); return stop; }, []);

  return (
    <main id="space">
      <World />
      <div id="whisper" style={{ opacity: whisper ? 1 : 0 }}>
        {atHome ? "this is your corner" : "where would you like to go?"}
        <small>{atHome ? "walk around it. what you kept comes up as you come near. drag things up from the shelf to keep them here" : coarse ? "drag to move" : STEER_BY_CURSOR ? (DEPTH_LAYERS && host.extension ? "move the cursor to lean any way. scroll with two fingers to go deeper, or back" : "move the cursor any way you want to walk. scroll or pinch to see more of the field") : "move with two fingers, drag, or use the arrow keys"}</small>
      </div>
      <Directions />
      <HomeUi />
      <form
        id="trace"
        className={traceOpen ? "on" : ""}
        autoComplete="off"
        onSubmit={e => {
          e.preventDefault();
          const el = traceIn.current!;
          const text = el.value;
          if (!text.trim()) return;
          el.value = ""; el.blur();
          plantLine(text);
        }}
      >
        <label htmlFor="traceIn">leave a line here for whoever comes next</label>
        <input id="traceIn" ref={traceIn} maxLength={TRACE_MAX_CHARS} placeholder="press enter to leave it" />
      </form>
      <div id="toast" className={toastOn ? "on" : ""} aria-live="polite">{toast}</div>
      <Summary />
      <ReadingPanel />
      {/* The extension is entered from its toolbar icon, so its button only ever leads back. */}
      {(mode || !host.extension) && (
        <button id="key" type="button" onClick={e => { toggle(); e.currentTarget.blur(); }}>
          <kbd>{host.extension ? "esc" : "E"}</kbd><span id="keyText">{mode ? "back to page" : "encounter"}</span>
        </button>
      )}
      <Cursor />
    </main>
  );
}
