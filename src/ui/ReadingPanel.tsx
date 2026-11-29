import { LINES_IN_PANEL, WALK_ON_MAX } from "../config";
import { closeDetail, walkOnTo } from "../engine/actions";
import { byId, hubOf, type Card } from "../engine/state";
import { useUi } from "../engine/ui";
import { ago, linesFor, useSharedVersion } from "../shared/store";

/* Opening what you met: the thing itself, its strands, where you can walk on to, and what others left. */
export function ReadingPanel() {
  const { detail } = useUi();
  useSharedVersion();
  const c = detail ? byId[detail] : null;
  if (!c) return null;

  const hub = c.kind === "hub";
  /* Walk on: the crossings this thing sits on, then its neighbours on those strands. */
  const near: Card[] = [];
  if (!hub) for (const s of c.strands) near.push(hubOf[s]);
  for (const s of c.strands) for (const m of hubOf[s].members) if (m !== c && !near.includes(m)) near.push(m);
  const lines = linesFor(c.id).slice(0, LINES_IN_PANEL);

  return (
    <aside id="detail" key={c.id} aria-label="About this thing">
      <button type="button" id="dClose" onClick={closeDetail}>close</button>
      <p className="dsrc">{hub ? "where strands cross" : c.src}</p>
      <h2>{c.title}</h2>
      <p className="dbody">{c.body}</p>
      <p className="dwhy">{c.why}</p>
      {c.link?.startsWith("https://") && (
        <a id="dLink" href={c.link} target="_blank" rel="noopener">read the original <span aria-hidden="true">&#8599;</span></a>
      )}
      {c.strands.length > 0 && (
        <div>
          <h4>on these strands</h4>
          <div id="dStrands">{c.strands.map(s => <span key={s}>{hubOf[s].title.toLowerCase()}</span>)}</div>
        </div>
      )}
      {near.length > 0 && (
        <div>
          <h4>walk on to</h4>
          <ul id="dNear">
            {near.slice(0, WALK_ON_MAX).map(n => (
              <li key={n.id}>
                <button type="button" onClick={() => walkOnTo(n)}>
                  {n.title}<small>{n.kind === "hub" ? "where strands cross" : n.src}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {lines.length > 0 && (
        <div>
          <h4>lines other walkers left here</h4>
          <div id="dTraces">{lines.map(l => <div key={l.id}><small>someone, {ago(l.at)}</small>{l.text}</div>)}</div>
        </div>
      )}
    </aside>
  );
}
