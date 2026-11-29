import { useEffect } from "react";
import { LINES_ON_CARD } from "../config";
import { measureCards, type Card } from "../engine/state";
import { ago, linesFor, useSharedVersion } from "../shared/store";

/* A thing or a crossing in the field. The engine sets its position, blur and "met" class. */
export function CardView({ card: c }: { card: Card }) {
  const hub = c.kind === "hub";
  return (
    <div className={"card " + c.kind} data-card={c.id} style={{ visibility: "hidden" }}>
      <span className="src">{hub ? "where strands cross" : c.src}</span>
      <h2>{c.title}</h2>
      <p>{c.body}</p>
      <span className="why">{c.why}</span>
      <CardLines card={c} />
      <span className="open">
        {hub ? "click to see what shares this strand" : c.link ? "click to open · read the original ↗" : "click to open"}
      </span>
    </div>
  );
}

/* The lines other walkers left here. The most recent few show on the card; all of them warm the ground. */
function CardLines({ card: c }: { card: Card }) {
  const version = useSharedVersion();
  const lines = linesFor(c.id);
  c.traced = lines.length;
  useEffect(() => { measureCards(); }, [version]);
  return (
    <div className="traces">
      {lines.slice(0, LINES_ON_CARD).map(l => (
        <div className="trace" key={l.id}><small>someone, {ago(l.at)}</small>{l.text}</div>
      ))}
    </div>
  );
}
