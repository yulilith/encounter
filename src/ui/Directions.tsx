import { useState } from "react";
import { DIRECTION_LABEL_MAX_CHARS } from "../config";
import { editDirection, openSettings, useWalk } from "../directions/store";
import { DIRS, type Dir } from "../directions/types";
import { useUi } from "../engine/ui";

/* The four directions made for the page you stepped off, one at each edge. Click one to put it in your own words. */
export function Directions() {
  const walk = useWalk(), { mode, atHome } = useUi();
  const [editing, setEditing] = useState<Dir | null>(null);
  /* The labels stay in place when you step back to the page, and fade, so they don't blink out. */
  /* They belong to the field, so they go while you are in your home space. */
  const gone = mode && !atHome ? "" : " gone";
  return (
    <>
      {walk.dirs && DIRS.map(dir => {
        const d = walk.dirs![dir], state = walk.state[dir];
        return (
          <div className={"dir " + dir + gone} key={dir}>
            {editing === dir ? (
              <form onSubmit={e => {
                e.preventDefault();
                editDirection(dir, new FormData(e.currentTarget).get("label") as string);
                setEditing(null);
              }}>
                <input name="label" defaultValue={d.label} maxLength={DIRECTION_LABEL_MAX_CHARS} autoFocus autoComplete="off"
                  aria-label={`what lies ${dir}`} onBlur={() => setEditing(null)} />
              </form>
            ) : (
              <button type="button" title="click to change this direction" onClick={() => setEditing(dir)}>{d.label}</button>
            )}
            <small className={state === "wait" ? "wait" : undefined}>{state === "wait" ? "looking…" : state === "none" ? `nothing found this way (${walk.note[dir]})` : state === "error" ? "couldn't look" : ""}</small>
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
