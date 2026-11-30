/* Your home space, as far as React is concerned: the things standing in it, the pages you kept, the button that
   takes you there, and the shelf you furnish it from. The engine moves the things on the ground; this file builds
   them and handles picking up and putting down. A mock, to try the interaction. */
import { useEffect, type PointerEvent as ReactPointerEvent } from "react";
import { CLICK_SLOP, HOMESPACE_ON, KEPT_WIDTH, THING_SIZE } from "../config";
import { toggleHome } from "../engine/actions";
import { S } from "../engine/state";
import { useUi } from "../engine/ui";
import { KINDS, THINGS, paint, paintSmall, variantOf } from "../homespace/drawings";
import { SHELF_THUMB } from "../config";
import { HS, addThing, changed, find, keep, moved, onShelf, takeOut, useHomespace, type Kept, type Met, type Thing } from "../homespace/state";
import { overKept, toSpace } from "../homespace/step";
import { host } from "../host";

const day = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/* Picking something up off the ground. Where the cursor took hold is remembered, so the thing doesn't jump to it. */
function lift(e: ReactPointerEvent, what: "thing" | "kept", it: Thing | Kept) {
  if (!HS.on || e.button > 0) return;
  const [px, py] = toSpace(e.clientX, e.clientY);
  HS.drag = { from: "ground", what, id: it.id, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, ox: it.x - px, oy: it.y - py, moved: false, backX: it.x, backY: it.y };
}

function ThingView({ t }: { t: Thing }) {
  const def = THINGS[t.kind] ?? THINGS.tree, { box } = def, v = variantOf(t.id);
  return (
    <div className="thing" data-thing={t.id} style={{ visibility: "hidden" }} onPointerDown={e => lift(e, "thing", t)}>
      <canvas ref={cv => paint(cv, t.kind, v)} aria-label={def.name} role="img"
        style={{ left: -box.ox * THING_SIZE, top: -box.oy * THING_SIZE, width: box.w * THING_SIZE, height: box.h * THING_SIZE }} />
      {def.label && <span className="says" style={{ left: def.label[0] * THING_SIZE, top: def.label[1] * THING_SIZE }}>your corner</span>}
    </div>
  );
}

function KeptView({ k }: { k: Kept }) {
  return (
    <div className="kept" data-kept={k.id} style={{ visibility: "hidden" }}
      onPointerDown={e => lift(e, "kept", k)}
      onPointerEnter={() => { HS.hover = k.id; }} onPointerLeave={() => { if (HS.hover === k.id) HS.hover = null; }}>
      <div className="slip" style={{ width: KEPT_WIDTH, left: -KEPT_WIDTH / 2 }}>
        <span className="ksrc">{k.src}</span>
        <h2>{k.title}</h2>
        {k.why && <p>{k.why}</p>}
        <span className="kwhy">you kept this here on {day(k.keptAt)}</span>
        <span className="kopen">click to read it · drag to move it</span>
      </div>
    </div>
  );
}

/** The ground of your space and what stands on it. Sits beside the field's world; the engine moves it. */
export function HomeWorld() {
  useHomespace();
  if (!HOMESPACE_ON) return null;
  return (
    <div id="homeWorld">
      {HS.things.map(t => <ThingView key={t.id} t={t} />)}
      {HS.kept.map(k => <KeptView key={k.id} k={k} />)}
    </div>
  );
}

const overShelf = (x: number, y: number) => !!host.root.elementFromPoint(x, y)?.closest("#shelf");

/* Reading a page you kept. In the extension the tab goes there, as it does from the field; the web app opens it beside itself. */
function read(k: Kept) {
  if (host.extension) location.assign(k.url);
  else window.open(k.url, "_blank", "noopener");
}

/* Putting down what you were carrying. */
function drop(x: number, y: number) {
  const d = HS.drag; if (!d) return;
  HS.drag = null;
  const shelf = overShelf(x, y), [wx, wy] = toSpace(x, y);
  if (d.from === "shelf") {
    /* Let go back over the shelf: it stays there. A plain click sets it down in front of you. */
    if (d.moved && shelf) { changed(); return; }
    const n = HS.things.length + HS.kept.length, [fx, fy] = d.moved ? [wx, wy] : [HS.cam.x + ((n % 5) - 2) * 150, HS.cam.y + 60 + (n % 3) * 70];
    /* The drawing was carried by its middle; it is set down on its feet. */
    if (d.what === "thing") { const b = (THINGS[d.kind] ?? THINGS.tree).box; addThing(d.kind, fx + (b.ox - b.w / 2) * THING_SIZE, fy + (b.oy - b.h / 2) * THING_SIZE); }
    else keep(d.met, fx, fy + 110);
    return;
  }
  const it = find(d.what, d.id);
  if (!it) { changed(); return; }
  if (!d.moved) { if (d.what === "kept" && overKept()) read(it as Kept); changed(); return; }
  /* Carried back to the shelf: a kept page waits there again, and a drawing is put away. */
  if (shelf) takeOut(d.what, d.id);
  else moved();
}

export function HomeUi() {
  const { mode, atHome } = useUi();
  useHomespace();

  useEffect(() => {
    const ac = new AbortController(), opts = { signal: ac.signal };
    const carry = () => host.root.getElementById("carry");
    addEventListener("pointermove", e => {
      const d = HS.drag; if (!d) return;
      d.px = e.clientX; d.py = e.clientY;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > CLICK_SLOP) { d.moved = true; changed(); }
      const el = carry(); if (el) el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    }, opts);
    addEventListener("pointerup", e => drop(e.clientX, e.clientY), opts);
    addEventListener("pointercancel", () => {
      const d = HS.drag; if (!d) return;
      if (d.from === "ground") { const it = find(d.what, d.id); if (it) { it.x = d.backX; it.y = d.backY; } }
      HS.drag = null; changed();
    }, opts);
    return () => ac.abort();
  }, []);

  if (!HOMESPACE_ON) return null;
  const d = HS.drag, waiting = onShelf();
  const take = (e: ReactPointerEvent, what: { what: "thing"; kind: string } | { what: "kept"; met: Met }) => {
    if (e.button > 0) return;
    S.ptr.x = e.clientX; S.ptr.y = e.clientY;
    HS.drag = { from: "shelf", ...what, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, moved: false };
    changed();
  };
  return (
    <>
      {mode && (
        <button id="homeKey" type="button" onClick={e => { toggleHome(); e.currentTarget.blur(); }}>
          <kbd>H</kbd><span>{atHome ? "back to the field" : "home"}</span>
        </button>
      )}
      <div id="shelf" className={atHome ? "on" : ""} aria-hidden={!atHome}>
        <div className="group">
          <span className="label">for the garden</span>
          <div className="row">
            {KINDS.map(kind => (
              <button className="pick" type="button" key={kind} title={THINGS[kind].name} aria-label={"add " + THINGS[kind].name} tabIndex={atHome ? 0 : -1}
                onPointerDown={e => take(e, { what: "thing", kind })}>
                <canvas ref={cv => paintSmall(cv, kind, SHELF_THUMB)} />
              </button>
            ))}
          </div>
        </div>
        <div className="group met">
          <span className="label">met along the way</span>
          <div className="row">
            {waiting.map(m => (
              <button className="waits" type="button" key={m.url} title={`${m.title}. Met on ${day(m.at)}. Drag it onto the ground to keep it.`} tabIndex={atHome ? 0 : -1}
                onPointerDown={e => take(e, { what: "kept", met: m })}>
                <small>{m.src}</small><b>{m.title}</b>
              </button>
            ))}
            {!waiting.length && <span className="none">{HS.kept.length ? "everything you met is in your space" : "pages you meet in the field will wait here"}</span>}
          </div>
        </div>
      </div>
      {/* What you are carrying from the shelf, under the cursor. */}
      {d?.from === "shelf" && d.moved && (
        <div id="carry" style={{ transform: `translate(${d.px}px, ${d.py}px)` }}>
          {d.what === "thing"
            ? <canvas className="cthing" ref={cv => paint(cv, d.kind, 0)} style={{ width: THINGS[d.kind].box.w * THING_SIZE * HS.z, height: THINGS[d.kind].box.h * THING_SIZE * HS.z }} />
            : <div className="waits"><small>{d.met.src}</small><b>{d.met.title}</b></div>}
        </div>
      )}
    </>
  );
}
