/* Shared by the interface (which shows directions and articles) and the extension's background worker (which asks the LLM for them). */

export const DIRS = ["left", "right", "up", "down"] as const;
export type Dir = (typeof DIRS)[number];
export const OPPOSITE: Record<Dir, Dir> = { left: "right", right: "left", up: "down", down: "up" };

/* Between two neighbouring directions lies a corner: pages there hold both perspectives at once. */
export const CORNERS = { "up-left": ["up", "left"], "up-right": ["up", "right"], "down-left": ["down", "left"], "down-right": ["down", "right"] } as const;
export type Corner = keyof typeof CORNERS;
/** Anywhere pages can lie: along one of the four directions, or in a corner between two. */
export type Place = Dir | Corner;
export const PLACES: Place[] = [...DIRS, ...(Object.keys(CORNERS) as Corner[])];
export const isCorner = (p: Place): p is Corner => p in CORNERS;
/** The one or two directions a place belongs to. */
export const dirsOf = (p: Place): readonly Dir[] => (isCorner(p) ? CORNERS[p] : [p]);

/** One direction you can walk in: a short label, and a sentence on what writing from there tends to argue. */
export type Direction = { label: string; lean: string };

/** subject is what the four perspectives are perspectives on, and what the searches are made under: the page's own subject, or the
    wider question it is one case of when the page is about one small thing. leftRight and upDown say what each axis disagrees about. */
export type Directions = { subject: string; leftRight?: string; upDown?: string } & Record<Dir, Direction>;

/** A real page found on the web. why is one sentence on what the piece argues or shows that puts it where it is. */
export type Article = { url: string; title: string; source: string; summary: string; why?: string };

/** What a search along one direction came back with, and enough about how it went to explain an empty result. */
export type Found = { articles: Article[]; searches: number; seen: number; offered: number; stop: string; tokens?: { in: number; out: number }; dropped?: { url: string; why: string }[] };

/** A page already lying on a path, told to the search that continues the path so it goes on from there. */
export type Passed = { url: string; title: string };

export type PageBrief = { title: string; site: string; url: string; text: string };

/* Messages from the interface to the background worker, and what comes back. */
export type Ask =
  | { type: "directions"; page: PageBrief }
  | { type: "articles"; page: PageBrief; place: Place; subject: string; direction: Direction; opposite: Direction; also?: Direction; alsoOpposite?: Direction; count: number; already?: Passed[] }
  | { type: "settings" };

export type Answer<T> = { ok: true; value: T } | { ok: false; reason: "nokey" | "error"; message: string };
