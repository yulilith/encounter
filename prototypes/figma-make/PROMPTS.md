# Figma Make prompts: Encounter, basic look

Three separate builds. For each one: start a new Figma Make file, paste the prompt, then paste the whole contents of the matching HTML file underneath it as the reference.

| Build | Prompt | Reference code |
|---|---|---|
| Drift | below | `drift.html` |
| Ring | below | `ring.html` |
| Stream | below | `stream.html` |

Each build opens straight into the encounter space, with no starting web page and no enter step. The articles and the four perspectives are placeholders.


---

## Drift

Reference code: `drift.html`

```text
Build a single-screen interaction prototype called "Encounter". I am pasting a working HTML/JS reference below this prompt. Port it faithfully to React: same behaviour, same numbers, same look. Do not redesign it and do not add features.

WHAT IT IS
A full-screen space filled with web pages, shown as small plain rectangles, that you move through. The build opens directly in this space. There is no starting web page, no enter button or key, and no exit: the space is the whole build.

THIS BUILD: "DRIFT" (a flat field with depth)
Layout
- A 2D field seen from straight on. The camera starts at the origin, which is left empty.
- Each perspective fans out from the origin in its own direction. A tile sits at angle = its direction ± up to 0.7 radians, and at distance = 340 + degree × 2000 px.
- Tiles live on depth layers. Article tiles use depth 0.8 or 1; background tiles use 0.42, 0.55 or 1.35. A tile's on-screen scale and its parallax speed both equal depth × zoom, so nearer layers slide faster than far ones.
- The four perspective names sit faintly at the four screen edges.
Movement and physics
- Drag to pan. On release the camera keeps the drag velocity and coasts, with friction 3.2 per second and a top speed of 2600 px/s.
- Two-finger scroll adds velocity (wheel delta × 9). Pinch (wheel with ctrlKey) zooms between 0.32 and 1.6.
- Arrow keys or WASD accelerate at 2600 px/s².
- Past the edge of the field (340 + 2000 px from the origin) the camera is eased back to the edge (rate 2.5 per second), so you cannot get lost in empty space.
- Every tile bobs slowly up and down (7px × depth, different phase each).
- The pointer leaves a wake: background tiles within 190px of it are pushed away by (190 − distance) × 0.42 px and spring back (rate 7 per second).
- Heading line: "you are drifting toward <perspective>", chosen by which direction the camera has moved from the origin.

TILES
- 40 article tiles plus 72 small background tiles with no interaction. Each tile is a plain rectangle that looks like a miniature web page: a thin nav row (a dot and three short lines), a picture block (soft radial-gradient placeholder), a small headline and a few grey text lines. Corner radius 2px, a very faint shadow. No card, frame or padding around it.
- No caption is visible by default. Only while the pointer is over an article tile, show beneath it: a small grey source line, the title, and a grey "why" line (for example "further toward people who live on the street"). The hovered tile gets a 1px black outline. If tiles overlap, the nearest (largest on screen) wins.
- Clicking a tile (a press that moves less than 6px) opens a reading panel on the right: picture, source, title, why line, one paragraph of placeholder text, and a greyed "read the original (not wired up)" chip. A close button or Esc closes it.

CONTENT (all placeholder)
- The subject is whether a city should close its main street to cars. It is never shown on screen; it only explains the article titles.
- Four perspectives, each owning one direction: "people who drive in" (left), "people who live on the street" (right), "what other cities found" (up / ahead), "what it costs, and who pays" (down / behind). Ten article titles each; use the titles in the reference. Each tile has a "degree" from 0 to 1: how far out along its perspective it sits.
- A line at the top centre reads "you are near / where you started" and changes to name the perspective you are currently heading toward.

LOOK
- Flat neutral ground #efefed. Text #111, secondary text #7a7a78. One sans typeface (Hanken Grotesk) for all interface text; a serif (Newsreader) only inside the miniature pages. No colour tint on the background, no gradients behind the tiles, no grain, no handwriting font, no glass cards.
- Depth is shown only by size and a slight blur on the farthest tiles (1.5px and 3px).

ON LOAD
- An "intro" value eases from 0 to 1 once, when the build loads (rate 2.6 per second, exponential). While it rises, every tile's position and scale is multiplied about the screen centre by a factor going from 1.9 down to 1, and opacity follows the intro value, so the space seems to pull back from close to the eye. After that it stays at 1.

IMPLEMENTATION NOTES
- Run one requestAnimationFrame loop. Keep camera and tile state in refs or plain objects, not React state, and write transforms straight to the DOM nodes each frame. React state is only for: which tile is open, and the heading text.
- Each tile is an absolutely positioned div placed with one transform: translate3d(x, y, 0) translate(-50%, -50%) scale(s) perspective(900px) rotateY(r). Hide tiles that are off screen or nearly transparent.
- All motion is frame-rate independent: velocities in px per second, friction as exp(-k * dt), dt capped at 0.05s.
- Keep every tuning number in one CONFIG object, with the values from the reference.
- Use a seeded random generator so the layout is the same on every load.
- No external libraries for the motion. Desktop only; no mobile layout needed.

REFERENCE CODE FOLLOWS
```


---

## Ring

Reference code: `ring.html`

```text
Build a single-screen interaction prototype called "Encounter". I am pasting a working HTML/JS reference below this prompt. Port it faithfully to React: same behaviour, same numbers, same look. Do not redesign it and do not add features.

WHAT IT IS
A full-screen space filled with web pages, shown as small plain rectangles, that you move through. The build opens directly in this space. There is no starting web page, no enter button or key, and no exit: the space is the whole build.

THIS BUILD: "RING" (standing inside curved walls)
Layout
- First-person view. You stand at the centre of three concentric curved walls of tiles at radii 760, 1420 and 2080. A tile's degree picks its wall: further out means more of that perspective.
- Each perspective owns a quarter of the circle: "what other cities found" straight ahead (0°), "people who live on the street" at 90°, "what it costs" at 180°, "people who drive in" at −90°. Tiles spread ±40° within their quarter, in three rows 270px apart.
- Background tiles float far away at radius 2500 to 3600, all around.
- Projection: for each tile take its position relative to the camera, rotate by the camera yaw, then scale = 720 / depth. Tiles turn to face the centre: rotateY by minus (tile angle − yaw), clamped to ±72°, so the wall visibly curves around you. Tiles closer than 140 are hidden. Tiles fade with distance (full opacity up to 900, down to 0.12 at 3200) and blur slightly on the far walls.
Movement and physics
- Drag left or right to turn (0.0042 radians per pixel). Turning has inertia: on release it keeps spinning, friction 4 per second, capped at 2.4 rad/s. Dragging up or down tilts the view by up to 260px.
- Scroll walks you in the direction you are facing (wheel delta × 2.4 added to walk speed, friction 3 per second). Scrolling back walks backward. You pass through the gaps in one wall to reach the next. You cannot walk further than 2300 from the centre.
- Arrow keys: left and right turn, up and down walk.
- Heading line: "you are facing <perspective>".

TILES
- 40 article tiles plus 72 small background tiles with no interaction. Each tile is a plain rectangle that looks like a miniature web page: a thin nav row (a dot and three short lines), a picture block (soft radial-gradient placeholder), a small headline and a few grey text lines. Corner radius 2px, a very faint shadow. No card, frame or padding around it.
- No caption is visible by default. Only while the pointer is over an article tile, show beneath it: a small grey source line, the title, and a grey "why" line (for example "further toward people who live on the street"). The hovered tile gets a 1px black outline. If tiles overlap, the nearest (largest on screen) wins.
- Clicking a tile (a press that moves less than 6px) opens a reading panel on the right: picture, source, title, why line, one paragraph of placeholder text, and a greyed "read the original (not wired up)" chip. A close button or Esc closes it.

CONTENT (all placeholder)
- The subject is whether a city should close its main street to cars. It is never shown on screen; it only explains the article titles.
- Four perspectives, each owning one direction: "people who drive in" (left), "people who live on the street" (right), "what other cities found" (up / ahead), "what it costs, and who pays" (down / behind). Ten article titles each; use the titles in the reference. Each tile has a "degree" from 0 to 1: how far out along its perspective it sits.
- A line at the top centre reads "you are near / where you started" and changes to name the perspective you are currently heading toward.

LOOK
- Flat neutral ground #efefed. Text #111, secondary text #7a7a78. One sans typeface (Hanken Grotesk) for all interface text; a serif (Newsreader) only inside the miniature pages. No colour tint on the background, no gradients behind the tiles, no grain, no handwriting font, no glass cards.
- Depth is shown only by size and a slight blur on the farthest tiles (1.5px and 3px).

ON LOAD
- An "intro" value eases from 0 to 1 once, when the build loads (rate 2.6 per second, exponential). While it rises, every tile's position and scale is multiplied about the screen centre by a factor going from 1.9 down to 1, and opacity follows the intro value, so the space seems to pull back from close to the eye. After that it stays at 1.

IMPLEMENTATION NOTES
- Run one requestAnimationFrame loop. Keep camera and tile state in refs or plain objects, not React state, and write transforms straight to the DOM nodes each frame. React state is only for: which tile is open, and the heading text.
- Each tile is an absolutely positioned div placed with one transform: translate3d(x, y, 0) translate(-50%, -50%) scale(s) perspective(900px) rotateY(r). Hide tiles that are off screen or nearly transparent.
- All motion is frame-rate independent: velocities in px per second, friction as exp(-k * dt), dt capped at 0.05s.
- Keep every tuning number in one CONFIG object, with the values from the reference.
- Use a seeded random generator so the layout is the same on every load.
- No external libraries for the motion. Desktop only; no mobile layout needed.

REFERENCE CODE FOLLOWS
```


---

## Stream

Reference code: `stream.html`

```text
Build a single-screen interaction prototype called "Encounter". I am pasting a working HTML/JS reference below this prompt. Port it faithfully to React: same behaviour, same numbers, same look. Do not redesign it and do not add features.

WHAT IT IS
A full-screen space filled with web pages, shown as small plain rectangles, that you move through. The build opens directly in this space. There is no starting web page, no enter button or key, and no exit: the space is the whole build.

THIS BUILD: "STREAM" (carried forward through tiles)
Layout
- You fly forward through a deep volume of tiles. Each tile has a sideways position (x, y) and a depth z between 0 and 4400. Depth wraps around, so the stream never ends.
- Sideways position encodes perspective: a tile sits 260 + degree × 1800 px from the centre line in its perspective's direction (left, right, up or down), spread ±820 px across. Steering left takes you in among the "people who drive in" tiles, and so on.
- Projection: scale = 900 / distance ahead. Tiles tilt with their horizontal screen position (rotateY up to about ±46°), so they angle away at the sides like a tunnel. Tiles fade in from far away and fade out in the last 260 before they pass you.
Movement and physics
- A current always carries you forward at 150 px/s. Scrolling adds speed (wheel delta × 3.2, up to ±2600, so you can also back up); the speed always eases back to 150 (rate 1.6 per second).
- The pointer steers. Its offset from the screen centre (with a 10% dead zone) sets a sideways velocity of up to 620 px/s, eased in at rate 3 per second. Holding the pointer to one side keeps taking you further that way, up to 1900 px from the centre line. Arrow keys steer too.
- Tiles part to let you through: a tile within 330 px of your path sideways, and within 1600 ahead, is pushed outward by up to 280 px, more strongly the closer it is.
- While the pointer is over an article tile, or the reading panel is open, the current and the steering both drop to 12% so the tile can be read and clicked.
- Heading line: "the current is taking you toward <perspective>".

TILES
- 40 article tiles plus 72 small background tiles with no interaction. Each tile is a plain rectangle that looks like a miniature web page: a thin nav row (a dot and three short lines), a picture block (soft radial-gradient placeholder), a small headline and a few grey text lines. Corner radius 2px, a very faint shadow. No card, frame or padding around it.
- No caption is visible by default. Only while the pointer is over an article tile, show beneath it: a small grey source line, the title, and a grey "why" line (for example "further toward people who live on the street"). The hovered tile gets a 1px black outline. If tiles overlap, the nearest (largest on screen) wins.
- Clicking a tile (a press that moves less than 6px) opens a reading panel on the right: picture, source, title, why line, one paragraph of placeholder text, and a greyed "read the original (not wired up)" chip. A close button or Esc closes it.

CONTENT (all placeholder)
- The subject is whether a city should close its main street to cars. It is never shown on screen; it only explains the article titles.
- Four perspectives, each owning one direction: "people who drive in" (left), "people who live on the street" (right), "what other cities found" (up / ahead), "what it costs, and who pays" (down / behind). Ten article titles each; use the titles in the reference. Each tile has a "degree" from 0 to 1: how far out along its perspective it sits.
- A line at the top centre reads "you are near / where you started" and changes to name the perspective you are currently heading toward.

LOOK
- Flat neutral ground #efefed. Text #111, secondary text #7a7a78. One sans typeface (Hanken Grotesk) for all interface text; a serif (Newsreader) only inside the miniature pages. No colour tint on the background, no gradients behind the tiles, no grain, no handwriting font, no glass cards.
- Depth is shown only by size and a slight blur on the farthest tiles (1.5px and 3px).

ON LOAD
- An "intro" value eases from 0 to 1 once, when the build loads (rate 2.6 per second, exponential). While it rises, every tile's position and scale is multiplied about the screen centre by a factor going from 1.9 down to 1, and opacity follows the intro value, so the space seems to pull back from close to the eye. After that it stays at 1.

IMPLEMENTATION NOTES
- Run one requestAnimationFrame loop. Keep camera and tile state in refs or plain objects, not React state, and write transforms straight to the DOM nodes each frame. React state is only for: which tile is open, and the heading text.
- Each tile is an absolutely positioned div placed with one transform: translate3d(x, y, 0) translate(-50%, -50%) scale(s) perspective(900px) rotateY(r). Hide tiles that are off screen or nearly transparent.
- All motion is frame-rate independent: velocities in px per second, friction as exp(-k * dt), dt capped at 0.05s.
- Keep every tuning number in one CONFIG object, with the values from the reference.
- Use a seeded random generator so the layout is the same on every load.
- No external libraries for the motion. Desktop only; no mobile layout needed.

REFERENCE CODE FOLLOWS
```
