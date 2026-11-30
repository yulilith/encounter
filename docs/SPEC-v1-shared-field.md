# Encounter: build spec

Lilith Yu · VIS 2489 · final build and demo

`reference/encounter-space.html` is the current prototype. Keep its feel (the pale colour field, the gooey cursor blob, the glass cards with a handwritten "why", the reading panel), its movement code (trackpad, drag, keys, touch, "hold to keep walking") and its meet logic. This spec replaces its content model and adds paths, landmarks, plants and burrows.

---

## 1. What this is

*Encounter* is a proposed new verb for meeting information online. Search hunts for what you already want. A feed delivers more of what you already liked. Both are trees, with one slot for everything. Encounter is a mode you can enter from a web page: the page dissolves into a field of the things it touches, and you wander it. What you meet depends on where you choose to walk and on what other people have left there. It never depends on a ranking.

The theory behind it, in one line each:
- **Alexander, "A City Is Not a Tree":** life happens where sets overlap, so a thing on two strands sits *between* them, and the overlap is a place.
- **Lynch, *The Image of the City*:** wandering needs landmarks and paths, or it becomes being lost.
- **Halprin, *The RSVP Cycles*:** an open score sets a few rules and leaves the rest to chance.
- **Flusser, "The Gesture of Searching":** searching should reach "out broadly for attractive possibilities."
- **Chayka, *Filterworld*:** the feed is "the culture of presets."

## 2. Rules the build must never break

1. **The system decides *where* things are. People decide *what* is there. The walker decides *which way* to go.**
2. **One world, the same for everyone.** No personalization of any kind. Two people at the same spot see the same things.
3. **No ranking by engagement.** No counts, likes, view numbers or "popular" sorting anywhere in the interface or the placement code.
4. **Every thing says why it is where it is,** in a short handwritten line ("where sugar crosses eating together", "linked from the page you were reading").
5. **The ground grows back.** Paths, plants and gathering spots fade without use, so nothing popular freezes into a new algorithm.
6. **Nothing to do with commerce.** No market, shop, trade, prices or business metaphors in the landscape.
7. **Abstract, not a map.** The world is invented. No real geography, no compass directions, no satellite or street-map look.
8. **No AI in the loop for the core experience.** Placement is deterministic and explainable from links, strands and people's traces.

## 3. Decisions already made

| Topic | Decision |
|---|---|
| Who shares the world | One public, shared world. Traces from every visitor are visible to everyone. No names on traces ("someone, 2 days ago"). |
| Geography | Invented and abstract. Keep the current pale field and soft colour blobs. |
| Directions | **No fixed meanings.** Structure comes from strands, landmarks and paths. The old "toward you / toward others" lanes and their labels are removed. |
| Carried question | **Removed.** No "what are you carrying?" input, no Claude threads, no tinting. |
| Gestures | **Wander** across the surface. **Dig** down into one thing. Also **open** (read a card) and **plant** (leave a note). |
| Look | Small line sketches (landmarks, paths, plants, the walker) over the existing abstract field. Slightly cuter and more tactile than now, never cartoonish or game-like. |
| Content | **Phase 1:** a curated world (the Cambridge food set). **Phase 2:** live from Wikipedia. Build the content layer behind one interface so both plug in. |

## 4. World model

```ts
type Thing = {
  id: string;
  title: string;
  src: string;            // small line above the title, e.g. "Somerville, around 1917"
  body: string;           // one or two sentences
  link?: string;          // https only; "read the original"
  strands: string[];      // strand ids this thing belongs to (1 to 3)
  links?: string[];       // ids of things this one links to, in the author's order (used by dig)
  why?: string;           // optional override; otherwise generated from strands
};

type Strand = { id: string; title: string; body: string };  // a crossing = one landmark

type Walk  = { id: string; pts: [number, number][]; at: number };            // a visitor's route
type Stop  = { id: string; thing: string; at: number };                       // a visitor met a thing
type Plant = { id: string; thing?: string; x: number; y: number; text: string; at: number; visits: number };
type Burrow = { id: string; thing: string; at: number; depth: number };       // someone dug here
```

### Placement (deterministic, explainable)

This is already implemented in the reference file (`ITEMS` and `HUBS`, the centroid placement and `relax()`). Keep it, minus the left/right clamp:

1. **Crossings.** Each strand has one crossing, placed on a loose ring or Poisson-disc layout around the start page, using a seeded random so every visitor gets the same world.
2. **Things.** Each thing goes at the average position of its strands' crossings, plus a small seeded jitter. A thing on two strands lands between them.
3. **Spacing.** Relax overlaps by pushing card rectangles apart. Crossings stay fixed.
4. **The start page sits at the centre.** Things it links to directly get a small pull toward the centre.
5. **The why line.** One strand: "on the strand of *x*". Two or more: "where *x* crosses *y*". Things the start page mentions: "the page you were reading mentions this".

The world wraps around the way the reference file's does (`PX`, `PY`), or has soft edges with landmarks near them. Either is fine; make it a setting.

## 5. Interactions

**Enter and leave**
- Press `E`, swipe sideways with two fingers, or click the button to enter. Hold `E` to peek (it springs back on release). Press `Esc` or `E` again to leave.
- Keep the reference transition: the page shrinks, rounds its corners and blurs into the field.

**Wander**
- Two-finger trackpad, mouse drag, touch drag, arrow keys or WASD.
- Keep "hold to keep walking" from the reference file.
- Only things ahead of you or near you come into focus; everything else stays blurred.
- Your own trail draws faintly behind you as you walk.

**Meet**
- You meet a thing when you come within the meet radius while moving, then slow down. The camera settles on it and the why line appears.
- Turning away, pushing on, or a timeout releases it.

**Open**
- Click the met card, or press `Enter`. The reading panel from the reference file opens with:
  - title, source line, body and why line;
  - a "read the original ↗" button;
  - the strands it sits on;
  - "walk on to": its crossings and its neighbours on those strands. Clicking one walks you there.
  - the lines other walkers left here.

**Dig** (the rabbit hole)
- With a thing met, press `Space`, or click "dig here" on the card or in the panel.
- The view sinks under the surface into a burrow: a narrow vertical tunnel. Things appear in a column, in the order that thing links to them (`links`, the author's order, never ranked).
- You can scroll or walk down the tunnel and meet things the same way. At any tunnel item you can dig again, which goes deeper (show depth as rings or soil layers), or climb out (`Esc` or "back up").
- Leaving a burrow leaves a hole sketch on the surface at that thing. Burrows other people dug show as holes too, and their depth shows in the drawing.

**Plant**
- With a thing met, a small input reads "leave a line here for whoever comes next". `Enter` plants it.
- The plant is a small sketch next to the thing. It grows a stage when other people stop at it, and wilts after a long time with no visits. The text shows on the card and in the panel. Maximum 140 characters.

**Leave**
- On exit, show "what came back with you": a small map of your walk, the things you met (linked), the strands you crossed, and any lines or burrows you left.
- Keep the visited things in a small **pocket** (a corner tray in the interface) during the session, not on a side of the map.

## 6. Emergence: how the shared world changes

Make every number below a named constant.

**Paths (desire lines)**
- Rasterize every saved walk onto a coarse grid, for example 80-unit cells.
- Each cell has a wear value that decays with a half-life (start with 7 days for the exhibition, 30 minutes for testing).
- Draw wear as texture, never as a number:
  - low wear: faint flattened grass strokes;
  - medium: a dotted path;
  - high: a solid pale path with a little gravel.
- Use `perfect-freehand` strokes along the main walk lines for the path shapes.

**Gathering spots**
- Where at least N stops (start with 8) cluster within a radius over a window of time, a small sketched landmark appears: a bench, then a few stones, then a little shelter as it grows.
- It fades if the area goes quiet.

**Plants**
- Stages are seed, sprout, small plant, flowering. Growth comes from distinct visits; long neglect makes it wilt.
- Never show the visit count.

**Burrow holes**
- Their size reflects how deep people have dug at that thing, again without a number.

## 7. Visual direction

- Keep the reference palette tokens, the fonts (Hanken Grotesk, Newsreader, Nanum Pen Script), the glass cards, the paper-and-blue-ink handwriting and the gooey cursor.
- Add a **sketch layer** drawn in thin ink lines, using `roughjs` for hand-drawn shapes:
  - crossings as landmarks: one small drawing per strand, such as a tree, a well, a gate, a lamp post, a bridge or a kite; pick for the strand, not literally;
  - paths and grass tufts;
  - plants, holes and benches;
  - the walker as a small sketched figure that bobs while moving.

  Lines are dark ink at low opacity, with a slight wobble.
- Cute means small and tactile: a little bounce when a plant grows, a puff of soil when you dig. Keep motion subtle and respect `prefers-reduced-motion`.
- Cards stay blurred until you're near, so the field reads as landscape first and text second.

## 8. Tech

- **App:** Vite, React and TypeScript. React handles panels and overlays. The world renders on Canvas 2D: the colour field, the sketch layer and paths. Cards can stay as positioned DOM elements, as in the reference file, for crisp text and blur.
- **Libraries:** `roughjs` (sketches), `perfect-freehand` (paths and trails) and `simplex-noise` (wobble and grass), or similar.
- **Shared data:** Supabase, using Postgres plus Realtime and anonymous sign-in.
  - Tables: `walks`, `stops`, `plants`, `burrows`, all mirroring the types above.
  - Row-level security: anyone can insert, everyone can read, and only the owner (Lilith) can delete.
  - Limit text to 140 characters and rate-limit inserts per session. Store no names or emails.
- **Content adapters:**
  - `curated`: loads `content/world.json` (things and strands).
  - `wikipedia` (Phase 2): from an article title, fetch its links with `prop=links`, its categories with `prop=categories` (hiding hidden and maintenance categories) and short extracts. Categories become strands. Use the MediaWiki API with `origin=*`.
- **Hosting:** Vercel or Netlify, on a public URL.
- **Must run on** a laptop with a trackpad (the main demo), a mouse, and a phone (touch, simplified).

## 9. Content, Phase 1

Use the 17 fact-checked Cambridge and Boston food things and 7 strands from the reference file (`ITEMS`, `HUBS`), and the start essay "What Cambridgeport Used to Make" (`PAGE`). Remove any commerce framing from the strand names. "Made for other people" should be reworded, for example to "Kitchens that fed many." Add `links` to each thing so dig has something to tunnel through: for each thing, 4 to 8 related things or new short entries, in a sensible reading order.

## 10. Milestones (MoSCoW)

**Must, for the final critique**
1. A Vite project that ports the reference movement, enter/exit transition, meet logic and reading panel.
2. The curated content adapter and deterministic placement, without lanes.
3. The sketch layer: crossing landmarks, your own trail and the walker figure.
4. Shared walks and plants on Supabase, with the path wear texture.
5. Dig into one level of burrow, in the author's order.
6. The exit summary.

**Should, for the exhibition**
- Burrows deeper than one level, and burrow holes on the surface.
- Gathering-spot landmarks.
- Plant growth stages.
- A moderation view for the owner.

**Could**
- The Wikipedia adapter, so a visitor can start from any article.
- Presence: other walkers visible as faint figures in real time.

**Won't**
- Personalization, a carried question, AI selection of content, real maps, commerce, counts or likes.

## 11. Open questions to settle while building

- Whether the world wraps around or has soft edges with landmarks near them.
- Exact decay rates and thresholds. Tune them by watching real people in the crit.
- What a burrow looks like on a phone.
