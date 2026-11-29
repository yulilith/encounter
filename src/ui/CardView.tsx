import type { Card } from "../engine/state";
import { ago, tracesFor } from "../shared/traces";

/* A thing or a crossing in the field. The engine sets its position, blur and "met" class. */
export function CardView({ card: c }: { card: Card }) {
  const hub = c.kind === "hub";
  return (
    <div className={"card " + c.kind} data-card={c.id} style={{ visibility: "hidden" }}>
      <span className="src">{hub ? "where strands cross" : c.src}</span>
      <h2>{c.title}</h2>
      <p>{c.body}</p>
      <span className="why">{c.why}</span>
      <div className="traces">
        {tracesFor(c.id).slice(0, 2).map((t, i) => (
          <div className="trace" key={i}><small>someone, {ago(t.at)}</small>{t.text}</div>
        ))}
      </div>
      <span className="open">
        {hub ? "click to see what shares this strand" : c.link ? "click to open · read the original ↗" : "click to open"}
      </span>
    </div>
  );
}
