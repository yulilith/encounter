/* Where the interface is running. As a web app it owns the whole document. As a Chrome extension it
   sits inside a shadow root on top of someone else's page, so every lookup goes through here. */

export type PageInfo = {
  title: string;
  site: string;
  url: string;
  /** The page's main text, for the perspective search that comes next. */
  text: string;
  words: number;
};

/** Extension only: the real page, moved and scrolled in place of a picture of it. */
export type LivePage = {
  /** Called every frame: where the page's middle has moved to (in screen pixels from the screen's middle) and how small it is. */
  frame(tx: number, ty: number, scale: number): void;
  scrollBy(dx: number, dy: number): void;
  stop(): void;
};

export const host = {
  /** The tree the interface lives in. */
  root: document as Document | ShadowRoot,
  extension: false,
  /** Extension only: a picture of the page as it looked when you stepped off it. */
  shot: "",
  /** Extension only: what was read from the page you were on. */
  page: null as PageInfo | null,
  /** Extension only: set while the real page itself is the start page. Null when the picture is used. */
  live: null as LivePage | null,
  /** Extension only: the address of the extension's own frame that shows a given web page. */
  frameUrl: null as ((url: string) => string) | null,
  /** Extension only: asks the background worker something (directions, articles, open settings). */
  ask: null as ((msg: unknown) => Promise<unknown>) | null,
  /** Extension only: keeps the world for the rest of the session, just before you leave for a page in it. */
  keep: null as ((world: unknown) => Promise<unknown>) | null,
  /** Extension only: true while you are back on the page and the interface is put away. */
  resting: false,
  /** Called when the walk back to the page has finished. */
  onRest: null as (() => void) | null,
};

export const $ = <T extends Element = HTMLElement>(id: string) => host.root.getElementById(id) as unknown as T;

/** The element an event really started on, even from inside a shadow root. */
export const targetOf = (e: Event): EventTarget | null => e.composedPath()[0] ?? e.target;

export const activeEl = (): Element | null => host.root.activeElement;
