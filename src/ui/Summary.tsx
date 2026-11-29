import { useEffect, useRef } from "react";
import { byId } from "../engine/state";
import { ui, useUi, type Summary as SummaryData } from "../engine/ui";

/* What came back with you: shown when you step back onto the page. Milestone 6 fills this out. */
export function Summary() {
  const { summary, summaryOn } = useUi();
  const map = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!summary || !summaryOn || !map.current) return;
    const cv = map.current, id = requestAnimationFrame(() => drawMap(cv, summary));
    return () => cancelAnimationFrame(id);
  }, [summary, summaryOn]);

  const things = summary ? summary.things.map(id => byId[id]) : [];
  return (
    <section id="summary" className={summaryOn ? "on" : ""} aria-label="What came back with you">
      <h3>what came back with you</h3>
      <p className="line">{summary?.line}</p>
      <canvas ref={map} aria-hidden="true" />
      <ul>
        {things.map(c => (
          <li key={c.id}>
            {c.link?.startsWith("https://") ? <a href={c.link} target="_blank" rel="noopener">{c.title}</a> : c.title}
            <span>{c.kind === "hub" ? "where strands cross" : c.src}</span>
          </li>
        ))}
        {!things.length && <li>nothing stopped you this time. slow down near something to meet it.</li>}
      </ul>
      <button type="button" onClick={() => ui.set({ summaryOn: false })}>close</button>
    </section>
  );
}

/* A small map of your walk, fitted to the card. */
function drawMap(cv: HTMLCanvasElement, { walk, met }: SummaryData) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
  const g = cv.getContext("2d")!; g.scale(d, d); g.clearRect(0, 0, r.width, r.height);
  const pts = [...walk, ...met];
  if (pts.length < 2) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const pad = 18, s = Math.min((r.width - pad * 2) / Math.max(400, x1 - x0), (r.height - pad * 2) / Math.max(400, y1 - y0));
  const ox = (r.width - (x1 - x0) * s) / 2 - x0 * s, oy = (r.height - (y1 - y0) * s) / 2 - y0 * s;
  g.lineWidth = 2; g.strokeStyle = "rgba(35,53,143,.55)"; g.lineJoin = g.lineCap = "round"; g.beginPath();
  walk.forEach(([x, y], i) => { const X = x * s + ox, Y = y * s + oy; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke();
  g.fillStyle = "#23358f"; g.beginPath(); g.arc(ox, oy, 4, 0, 7); g.fill();
  g.fillStyle = "rgba(250,150,220,.9)";
  for (const [x, y] of met) { g.beginPath(); g.arc(x * s + ox, y * s + oy, 6, 0, 7); g.fill(); }
  g.fillStyle = "#6f6c66"; g.font = "12px Hanken Grotesk, sans-serif"; g.fillText("the page", ox + 8, oy - 6);
}
