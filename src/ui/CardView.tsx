import type { Place } from "../directions/types";
import { useEffect } from "react";
import { LINES_ON_CARD } from "../config";
import { nameOf, useWalk } from "../directions/store";
import { measureCards, type Card } from "../engine/state";
import { host } from "../host";
import { ago, linesFor, useSharedVersion } from "../shared/store";

/* A thing or a crossing in the field. The engine sets its position, blur and "met" class. */
export function CardView({ card: c }: { card: Card }) {
  const walk = useWalk();
  const hub = c.kind === "hub";
  /* A place along a direction where an article will be. Until one is found it only says what is being looked for. */
  if (c.dir && c.empty) {
    return (
      <div className="card pagecard looking" data-card={c.id} style={{ visibility: "hidden", width: innerWidth, height: innerHeight }}>
        <span key="look" className="look">{c.note || (walk.dirs ? `looking ${nameOf(c.dir as Place)}…` : "reading the page…")}</span>
      </div>
    );
  }
  /* A real page found along a direction: the page itself, as big as the one you stepped off. No card is written for it. */
  if (c.dir) {
    return (
      <div className="card pagecard" data-card={c.id} style={{ visibility: "hidden", width: innerWidth, height: innerHeight }}>
        <iframe key={c.link} data-src={c.link && host.frameUrl ? host.frameUrl(c.link) : undefined} title={c.title} tabIndex={-1} />
        {/* Until the page has loaded, the place still says what was looked for here. The engine marks the frame "shown" when it is ready. */}
        <span key="look" className="look">{c.dir !== "kept" && walk.dirs ? `looking ${nameOf(c.dir as Place)}…` : ""}</span>
        <span className="why">{c.why}</span>
      </div>
    );
  }
  return (
    <div className={"card " + c.kind} data-card={c.id} style={{ visibility: "hidden" }}>
      <span className="src">{hub ? "where strands cross" : c.src}</span>
      <h2>{c.title}</h2>
      <p>{c.body}</p>
      <span className="why">{c.why}</span>
      {!c.dir && <CardLines card={c} />}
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
