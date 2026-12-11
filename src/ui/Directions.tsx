import { useState } from "react";
import { DIRECTION_LABEL_MAX_CHARS, LABEL_BLUR } from "../config";
import { editDirection, openSettings, useWalk } from "../directions/store";
import { DIRS, type Dir } from "../directions/types";
import { directionColour } from "../engine/state";
import { useUi } from "../engine/ui";

const TURN: Record<Dir, number> = { right: 0, down: 90, left: 180, up: 270 };
/** A small arrow pointing the way a direction lies. Drawn, not typed, so it does not depend on a typeface having one. */
export function Arrow({ dir }: { dir: Dir }) {
  return <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true" style={{ rotate: TURN[dir] + "deg" }}><path d="M3.5 12h16M13 5.5l6.5 6.5-6.5 6.5" /></svg>;
}

/** A direction's colour, as the three numbers CSS wants inside rgb(). */
export const colourOf = (dir: Dir) => directionColour(dir).join(" ");

/* The four directions made for the page you stepped off, one at each edge. Click one to put it in your own words. */
export function Directions() {
  const walk = useWalk(), { mode, atHome } = useUi();
  const [editing, setEditing] = useState<Dir | null>(null);
  /* The labels stay in place when you step back to the page, and fade, so they don't blink out. */
  /* They belong to the field, so they go while you are in your home space. */
  const gone = mode && !atHome ? "" : " gone";
  /* What was typed is kept however the box is left (Enter, a click elsewhere, Tab). Only Esc leaves the direction as it was. */
  const done = (dir: Dir, box: HTMLInputElement) => {
    if (!box.dataset.esc) editDirection(dir, box.value);
    setEditing(null);
  };
  return (
    <>
      {walk.dirs && DIRS.map(dir => {
        const d = walk.dirs![dir], state = walk.state[dir], again = walk.again.has(dir);
        return (
          <div className={"dir " + dir + gone + (state === "wait" ? " looking" : "")} key={dir} style={{ ["--c" as string]: colourOf(dir), ["--blur" as string]: LABEL_BLUR + "px" }}>
            {/* A soft patch of this direction's colour, blurred, so the words can be read over whatever lies under them. */}
            <i className="patch" aria-hidden="true" />
            {editing === dir ? (
              <form onSubmit={e => { e.preventDefault(); done(dir, e.currentTarget.elements.namedItem("label") as HTMLInputElement); }}>
                <input name="label" defaultValue={d.label} maxLength={DIRECTION_LABEL_MAX_CHARS} autoFocus autoComplete="off"
                  aria-label={`what lies ${dir}`} onFocus={e => e.currentTarget.select()} onBlur={e => done(dir, e.currentTarget)} />
              </form>
            ) : (
              <button type="button" title="click to change this direction" onClick={() => setEditing(dir)}><Arrow dir={dir} /><span>{d.label}</span></button>
            )}
            {editing === dir ? <small>enter to look again · esc to leave it as it was</small>
              : state === "wait" ? <small className="wait">{again ? "looking again…" : "looking…"}</small>
              : state === "none" ? <small className="long">nothing found this way ({walk.note[dir]})</small>
              : state === "error" ? <small>couldn't look</small>
              : <small className="tip">click to put it in your own words</small>}
          </div>
        );
      })}
      {walk.trouble && mode && !atHome && (
        <div id="trouble" role="status">
          {walk.trouble === "nokey" ? (
            <>to find real articles, Encounter needs an API key. <button type="button" onClick={openSettings}>open settings</button></>
          ) : walk.trouble}
        </div>
      )}
    </>
  );
}
