/* The real page as the start page. Instead of a picture, the page itself is shrunk and moved, and the
   field is drawn around it with a hole where the page shows through. The page is scrolled from here;
   it never receives clicks, so no link can be followed while you are off it. */
import type { LivePage } from "../host";

const KEEP = ["transform", "transform-origin", "transition", "will-change"] as const;

/** Starts moving the real page. Returns null where that can't work, and the picture is used instead. */
export function startLivePage(): LivePage | null {
  const body = document.body, html = document.documentElement;
  if (!body || body.tagName !== "BODY") return null;
  /* Dialogs and popovers sit in the browser's top layer, above everything, and can't be moved. */
  if (document.fullscreenElement || document.querySelector(":modal, :popover-open")) return null;

  const before = KEEP.map(p => [p, body.style.getPropertyValue(p), body.style.getPropertyPriority(p)] as const);
  const htmlBefore = (["overflow", "scrollbar-gutter", "min-height"] as const).map(p => [p, html.style.getPropertyValue(p), html.style.getPropertyPriority(p)] as const);

  /* Where the body's own corner sits in the document, measured before anything moves. */
  const r = body.getBoundingClientRect(), bx = r.left + scrollX, by = r.top + scrollY;

  /* The shrunk page must not change how far the document scrolls, or show a second scrollbar. */
  html.style.setProperty("min-height", html.scrollHeight + "px", "important");
  html.style.setProperty("scrollbar-gutter", innerWidth > html.clientWidth ? "stable" : "auto", "important");
  html.style.setProperty("overflow", "hidden", "important");
  body.style.setProperty("transition", "none", "important");
  body.style.setProperty("will-change", "transform", "important");

  return {
    frame(tx, ty, scale) {
      /* Scale about the middle of what is on screen, wherever the page is scrolled to. */
      body.style.setProperty("transform-origin", `${scrollX + innerWidth / 2 - bx}px ${scrollY + innerHeight / 2 - by}px`, "important");
      body.style.setProperty("transform", `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${scale.toFixed(4)})`, "important");
    },
    scrollBy(dx, dy) { scrollBy({ left: dx, top: dy, behavior: "instant" }); },
    stop() {
      for (const [p, v, pr] of before) v ? body.style.setProperty(p, v, pr) : body.style.removeProperty(p);
      for (const [p, v, pr] of htmlBefore) v ? html.style.setProperty(p, v, pr) : html.style.removeProperty(p);
    },
  };
}
