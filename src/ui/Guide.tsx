/* The guide: a card that says what the field is and what the four sides mean. Asked for after user testing (30 November),
   where people took the field for their browsing history and did not see that the sides stand for different views.
   It opens by itself the first time (GUIDE_OPENS in the config) and from the "?" button after that.
   The wording is a first draft, kept in this one file so it is easy to change. */
import { closeGuide, toggleGuide } from "../engine/actions";
import { useWalk } from "../directions/store";
import { DIRS, type Dir } from "../directions/types";
import { useUi } from "../engine/ui";
import { host } from "../host";
import { Arrow, colourOf } from "./Directions";

export function Guide() {
  const walk = useWalk(), { mode, atHome, guide } = useUi();
  if (!host.extension || !mode) return null;
  const { dirs, axes, subject } = walk;
  const side = (dir: Dir) => (
    <span className={"gdir " + dir} key={dir} style={{ ["--c" as string]: colourOf(dir) }}>
      <Arrow dir={dir} /><b>{dirs ? dirs[dir].label : "…"}</b>
    </span>
  );
  return (
    <>
      {!atHome && (
        <button id="guideKey" type="button" aria-expanded={guide} onClick={e => { toggleGuide(); e.currentTarget.blur(); }}>
          <kbd>?</kbd><span>how this works</span>
        </button>
      )}
      {guide && !atHome && (
        <div id="guide" role="dialog" aria-label="how Encounter works">
          <h3>how this works</h3>
          <p>
            These are <em>not</em> pages you have visited. They are other pages{subject ? <> about <b>{subject}</b></> : ""}, found on the web just now.
            Each one takes a side, and where it lies tells you which.
          </p>
          <div className="compass" aria-label="the four directions">
            {DIRS.map(side)}
            <span className="gpage">the page you started from</span>
          </div>
          <ul>
            <li>
              <b>Left and right are opposite views</b>{axes.leftRight ? <>: {axes.leftRight}</> : ""}.{" "}
              <b>Up and down are opposite</b> in another way{axes.upDown ? <>: {axes.upDown}</> : ""}. A corner holds both of its neighbours.
            </li>
            <li><b>To walk</b>, bring the cursor onto the page in the middle, then move it toward a side. Further from the middle is faster; back in the middle, you stand still.</li>
            <li><b>To change a side</b>, click its words at the edge and type your own. The pages that way are looked for again.</li>
            <li><b>To go to a page</b>, click it. The map in the corner shows the whole field. Esc brings you back to your page.</li>
          </ul>
          <button type="button" className="ok" onClick={closeGuide}>got it</button>
        </div>
      )}
    </>
  );
}
