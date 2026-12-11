import { memo, useEffect, useRef } from "react";
import { startEngine } from "../engine";
import { plantLine, toggle } from "../engine/actions";
import { CARDS, coarse, S } from "../engine/state";
import { DIRS } from "../directions/types";
import { useUi } from "../engine/ui";
import { useWalk } from "../directions/store";
import { host } from "../host";
import { DEPTH_LAYERS, SIDE_COLOUR_EDGE, SIDE_COLOUR_REACH, START_MARK_OPACITY, STEER_BY_CURSOR, TRACE_MAX_CHARS } from "../config";
import { CardView } from "./CardView";
import { Cursor } from "./Cursor";
import { Directions, colourOf } from "./Directions";
import { Guide } from "./Guide";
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

/* The page you started from is marked: a line around it, a tag that says so, and under it what each pair of opposite
   directions disagrees about. The engine keeps it on the page as the page moves. */
/* What the whisper says under "where would you like to go?". In the extension it also says, every time, what the pages
   around you are: testers took them for their own browsing history. */
function howToWalk(subject: string) {
  if (coarse) return "drag to move";
  if (!STEER_BY_CURSOR) return "move with two fingers, drag, or use the arrow keys";
  if (DEPTH_LAYERS && host.extension) return "move the cursor to lean any way. scroll with two fingers to go deeper, or back";
  if (host.extension) return `around you are other pages${subject ? " about " + subject : ""}, found just now. move the cursor toward a side to walk that way`;
  return "move the cursor any way you want to walk. scroll or pinch to see more of the field";
}

function StartMark() {
  const { leftRight, upDown } = useWalk().axes, { armed } = useUi();
  return (
    <div id="startMark" className={armed ? "" : "wait"} aria-hidden="true" style={{ ["--line" as string]: START_MARK_OPACITY }}>
      <i className="frame" />
      <span className="tag">{S.trail.length > 1 ? "you stepped off here" : "you started here"}</span>
      {(leftRight || upDown) && (
        <div className="axes">
          {leftRight && <span><b>←&#8239;→</b> {leftRight}</span>}
          {upDown && <span><b>↑&#8239;↓</b> {upDown}</span>}
        </div>
      )}
    </div>
  );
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
        <StartMark />
        <Cards />
      </div>
      <HomeWorld />
      <canvas id="sketchTop" aria-hidden="true" />
      <div id="edges" />
      {/* Each side of the screen carries its direction's colour. The engine brightens the side you are heading for. */}
      {host.extension && <div id="sides" aria-hidden="true" style={{ ["--edge" as string]: SIDE_COLOUR_EDGE, ["--reach" as string]: SIDE_COLOUR_REACH * 100 + "%" }}>{DIRS.map(d => <i className={"side " + d} key={d} style={{ ["--c" as string]: colourOf(d) }} />)}</div>}
      <div id="marks">
        {CARDS.filter(c => c.landmark).map(c => <div className="mark" data-mark={c.id} key={c.id}>{c.landmark}</div>)}
      </div>
      {/* The minimap: the whole field in a corner. The engine draws it and walks you to where you click. */}
      {host.extension && <canvas id="minimap" role="button" aria-label="map of the field. click a spot to walk there" title="click a spot to walk there" />}
    </>
  );
});

export function App({ onReady }: { onReady?: () => void }) {
  const { mode, atHome, armed, guide, whisper, traceOpen, toast, toastOn } = useUi(), { subject } = useWalk();
  const traceIn = useRef<HTMLInputElement>(null);
  useEffect(() => { const stop = startEngine(); onReady?.(); return stop; }, []);

  return (
    <main id="space" className={host.extension ? "ext" : undefined}>
      <World />
      {/* Until the cursor has come onto the page you started from, it does not steer, and the whisper says how to begin. */}
      <div id="whisper" className={!atHome && !armed ? "begin" : ""} style={{ opacity: (whisper || (mode && !armed)) && !guide ? 1 : 0 }}>
        {atHome ? "this is your corner" : !armed ? "start from the middle" : "where would you like to go?"}
        <small>{atHome ? "walk around it. what you kept comes up as you come near. drag things up from the shelf to keep them here" : !armed ? "bring the cursor onto the page you started from. from there, move it toward a side to walk that way" : howToWalk(subject)}</small>
      </div>
      <Directions />
      <HomeUi />
      <Guide />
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
      <div id="toast" className={toastOn ? "on" : ""} aria-live="polite"><span>{toast}</span></div>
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
