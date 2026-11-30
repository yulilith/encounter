/* Every tuning number lives here. Values are the ones in reference/encounter-space.html
   unless a comment says otherwise. Distances are world units, rates are per second. */

/* ---------- World ---------- */
export const WORLD_W = 9400;
export const WORLD_H = 7600;
/** SPEC section 11, still open: wrap around (true, as in the reference) or soft edges (false). */
export const WORLD_WRAPS = true;

/* ---------- Placement (SPEC section 4). The page sits at 0, 0. ---------- */
/** Changing the seed moves everything, for everyone. */
export const WORLD_SEED = "encounter";
/* Crossings sit on a loose ring around the page, in the order the strands are written. */
export const RING_RADIUS_X = 2700;
export const RING_RADIUS_Y = 2200;
export const RING_START = -Math.PI / 2; // where the first strand sits (straight up)
export const RING_ANGLE_JITTER = 0.12; // radians either way
export const RING_RADIUS_JITTER = 0.08; // fraction either way
export const JITTER_BETWEEN = 120; // a thing on two or more strands
export const JITTER_ALONE = 620; // a thing on one strand
export const CENTRE_PULL = 0.18; // how far things the page mentions are drawn toward it (0 to 1)
/** Card centres stay at least this far from the page's centre, so nothing lands on the page. */
export const PAGE_CLEAR_X = 1150;
export const PAGE_CLEAR_Y = 800;
export const RELAX_PASSES = 400;
export const RELAX_STEP = 0.6; // how much of an overlap is cleared per pass (0 to 1); lower is gentler
export const RELAX_W = 760;
export const RELAX_H = 560;

/* ---------- Enter and leave ---------- */
export const ZOOM_OUT = 0.5;
export const ZOOM_OUT_NARROW = 0.42;
export const NARROW_WIDTH = 720;
export const PAGE_SCALE_OUT = 0.72;
export const PAGE_RADIUS_OUT = 0; // pages keep square corners (was 46)
export const PAGE_HALO = 0; // strength of the white glow around the page you stepped off; 0 is none (was 1)
export const ENTER_RATE = 3.2;
export const ENTER_RATE_REDUCED = 30;
export const HOME_RATE = 4.6; // how fast the camera returns to the page on leaving
export const CURSOR_RATE = 10;
export const LIVE_AT = 0.7; // how far into the transition before you can walk
export const REST_AT = 0.004; // extension: how far back onto the page before the interface is put away
export const EXTENSION_CHECK_MS = 1500; // extension: how often a copy on a page checks that the extension is still there (it is gone after the extension is reloaded), to pack itself up
/* ---------- Directions and articles (extension) ---------- */
export const LLM_MODEL = "claude-opus-5-5";
/* How hard the model thinks: low | medium | high | xhigh | max. Lower is faster and cheaper. */
export const DIRECTIONS_EFFORT = "medium" as const; // naming the four directions: one short call per page, and everything else hangs on it
export const SEARCH_EFFORT = "medium" as const; // searching one place and judging what it finds against the label
export const LLM_MAX_TOKENS = 16000; // ceiling on one answer
export const SEARCH_MAX_USES = 5; // web searches the model may run for one direction
export const SEARCH_MAX_CONTINUES = 3; // times a paused search is carried on before giving up
export const SEARCH_SPARES = 2; // extra pages a search may offer, used when one is ruled out (publication already in the field, address not from the search)
export const SEARCH_PAGE_EXCERPT_CHARS = 1500; // how much of the starting page's text a search is shown
export const PUBLICATION_MEMORY_PAGES = 30; // starting pages whose used publications the worker remembers, so places of one field don't repeat them
export const SUMMARY_MAX_WORDS = 22; // length of the one sentence under a page saying what it is about
export const WHY_MAX_WORDS = 30; // length of the sentence saying why a page belongs to its direction
export const ARTICLE_STEPS = 3; // pages along each of the four directions, each on wider ground than the one before
export const CORNER_STEPS = 2; // pages along each diagonal, which hold both neighbouring perspectives
export const PATH_EXTEND_STEPS = 2; // pages added to a path each time you near its end
export const PATH_EXTEND_WITHIN = 2; // flat field only: how close to the last page of a path you come before more is looked for, in steps along it
export const PAGES_LOAD_AHEAD = true; // found pages load before you reach them, nearest first; false waits until a page is near (DEPTH_LOAD_AHEAD) and in view
export const PAGES_LOADING_AT_ONCE = 3; // how many pages load at the same time. Real pages are heavy: started all at once they freeze the walk for a moment
export const PAGE_REVEAL_MAX_MS = 4000; // a page is shown once it has finished loading, or after this long at the latest, so it is not seen being drawn piece by piece
export const ARTICLE_SPACING = 1.42; // how far apart pages sit along a direction, in page widths (or heights)
/* Pages are scattered, not laid on a grid. Distances are in steps (one step is ARTICLE_SPACING pages). */
export const PAGE_REACH: [number, number] = [0.84, 1.3]; // how far out a page sits along left, right, up or down
export const PAGE_REACH_CORNER: [number, number] = [0.78, 1.08]; // the same for a corner, whose direction is already longer
export const PAGE_SWING_DEG = 17; // how far a page may swing around the middle, away from its direction
export const PAGE_GAP = 0.05; // the least space left between two pages
export const PAGE_REACH_MAX = 1.55; // no page sits further out than this, sideways or up and down
export const DIRECTION_GLOW_REACH = 0.9; // where each direction's colour sits, as a share of its furthest step
export const DIRECTION_LABEL_MAX_CHARS = 40;
export const PAGE_MEET_RADIUS = 520; // how close to a page's middle you come before you meet it (pages are bigger than the old cards)
export const PAGE_FAR_SCALE = 0.94; // how much smaller a far-off page is drawn
export const PAGE_LIVE = true; // extension: move the real page itself (true) or a picture of it (false)
export const PAGE_TEXT_MAX_CHARS = 20000; // extension: how much of the page's text is kept
export const PAGE_PARA_MIN_CHARS = 40; // extension: shorter blocks are taken for menus and captions, not the article
/* ---------- Layers in depth (extension). Each step along a path is a layer behind the one before, and two fingers move between them.
   What a layer means beyond "the next pages found this way" is still open (SPEC section 4). ---------- */
export const DEPTH_LAYERS = false; // switched off for now, to try the field without it (30 November). true: two fingers move you in depth, layer by layer; // false brings back the flat field, where each step along a path lies further out sideways
export const DEPTH_SCROLL_PER_LAYER = 620; // two-finger travel, in pixels, that carries you one layer
export const DEPTH_IDLE_MS = 140; // with no scrolling for this long, you settle on a layer
export const DEPTH_COMMIT = 0.15; // share of the way to the next layer you must go before you settle there and not back
export const DEPTH_SNAP = 7; // how fast you settle
export const DEPTH_SETTLED = 0.006; // within this much of a layer, you have arrived
export const DEPTH_OVER = 0.12; // how far past the first or last layer a scroll can pull before it springs back
export const DEPTH_SPREAD = 0.6; // each layer further away is drawn at 1 / (1 + layers away × this)
export const DEPTH_NEAREST = 0.3; // the least that divisor may be, for a layer coming toward you
export const DEPTH_SHOW_IN = 5; // how fast the other layers appear once you start moving between layers
export const DEPTH_SHOW_OUT = 3.5; // and how fast they go once you have settled
export const DEPTH_HERE = 0.45; // at rest, a layer this far from yours (in layers) is not drawn at all
export const DEPTH_DIM = 0.42; // between layers, each layer further away is this much fainter
export const DEPTH_LEAVE_FADE = 0.4; // the layer you leave is gone by the time it has come this share of a layer toward you
export const DEPTH_BLUR = 5; // blur added per layer away, in screen pixels
export const DEPTH_LOAD_AHEAD = 1.5; // a page's frame is loaded once its layer is within this many layers ahead
export const DEPTH_ROAM = 1.35; // how far sideways you can go, in steps between pages
export const DEPTH_EXTEND_LEAN = 0.75; // a path is carried on only when you are this close to its page sideways, in steps: you choose which way goes deeper
export const DEPTH_EXTEND_AHEAD = 2; // and within this many layers of its last page, so the next pages are found before you get there
export const DEPTH_GLOW_STEPS = 1.6; // where each direction's colour sits, in steps out, now that every layer lies one step out

export const PEEK_MS = 450; // holding E longer than this springs back on release
export const SWIPE_ENTER = 340; // sideways two-finger travel that enters
export const SWIPE_MAX = 400;
export const SWIPE_BIAS = 1.5; // how much more sideways than vertical a swipe must be
export const SWIPE_PUSH = -0.35;
export const SWIPE_REST_MS = 140;
export const SWIPE_DECAY = 9;

/* ---------- Wander ---------- */
/** Negative means you travel the way your fingers go. */
export const DRAG = -1;
export const POINTER_GAIN = 1.8;
export const KEY_SPEED = 620;
/* Steering by where the cursor is: its direction from the middle of the screen is the way you walk, and its distance is how fast. */
export const STEER_BY_CURSOR = true; // false brings back two fingers and dragging
export const STEER_DEAD = 0.14; // within this share of the way to the screen's edge, you stand still
export const STEER_FULL = 0.92; // at this share of the way to the edge, you are at full speed
export const STEER_MAX_SPEED = 1500; // world units a second at full speed
export const STEER_CURVE = 1.6; // above 1, speed builds slowly near the middle and quickly near the edge
export const MEET_HOLDS = false; // true: a page you meet pulls you to its middle and holds you until you push on. false: you glide past, and it is only marked as met
export const MEET_LEAVE = 1.25; // when not held, a page stops being "met" once you are this many meet-radii from its middle
export const STEER_MET_SPEED = 0.45; // share of full speed the cursor must ask for before you walk on from something you met
export const WHEEL_LINE = 18;
export const WHEEL_TAKE = 15;
export const FLOW_LAG = 13;
export const FULL_FLOW = 1000;
export const HEAD_AT = 0.07; // how hard you must be moving for your heading to count
export const HEAD_TURN = 6;
export const HEAD_RISE = 5;
export const HEAD_FADE = 0.55;

/* Hold to keep walking: a deliberate stroke that ends with fingers still down keeps going. */
export const HOLD_GAP = 75;
export const HOLD_MIN = 200;
export const HOLD_MAX = 560;
export const HOLD_FULL = 260;
export const HOLD_LIMIT = 12000;
export const HOLD_MIN_EVENTS = 4;
export const HOLD_MIN_DIST = 36;
export const HOLD_CANCEL_PX = 1.5;
export const HOLD_IGNORE_MAG = 2.5;
export const STROKE_GAP_MS = 140;
export const COAST_MS = 320;
export const COAST_RATIO = 5;

/* ---------- Focus: only what is ahead of you or near you comes clear ---------- */
export const FOCUS_AHEAD_DOT: [number, number] = [0.8, 0.975];
export const FOCUS_AHEAD_DIST: [number, number] = [1500, 2500];
export const FOCUS_NEAR: [number, number] = [350, 950];
export const FOCUS_RATE = 5;
export const CARD_BLUR = 16; // most a far-off card is blurred, in pixels (was 46)
export const PAGE_BLUR_BASE = 2; // blur on the page you stepped off, as soon as you are off it
export const PAGE_BLUR_FAR = 9; // and the most that is added as you walk away from it (was 26)
export const CARD_BLUR_POW = 1.2;
export const BLUR_STEP = 3; // a real page's blur moves in steps this big, in its own pixels, so it is not redrawn every frame
export const CARD_MIN_SCALE = 0.93;
export const CARD_MIN_OPACITY = 0.5;
export const VIEW_MARGIN = 460;
export const BLOOM_RATE = 1.1;

/* ---------- Meet ---------- */
export const MEET_RADIUS = 340;
export const MEET_MIN_FLOW = 30;
export const MEET_AT = 0.8;
export const MEET_SETTLE = 3; // how fast the camera settles on what you met
export const MEET_REST = 0.12; // below this you count as having slowed down
export const MEET_PUSH = 0.3; // above this you are pushing on
export const MEET_TURN_DOT = 0.72; // heading that counts as turning away
export const MEET_TIMEOUT_MS = 11000;
export const MEET_SKIP_CLEAR = 620; // walk this far off before the same thing can stop you again

/* ---------- Open ---------- */
export const CLICK_SLOP = 8; // a drag longer than this is walking, not a click
export const CLICK_FOCUS = 0.8;
export const WALK_ON_MAX = 7;

/* ---------- Your trail ---------- */
export const WALK_STEP = 110;
export const WALK_MIN_POINTS = 4;
export const WAKE_STEP = 70;
export const WAKE_LIFE = 6;
export const WAKE_RADIUS = 240;

/* ---------- Landmarks at the screen edge ---------- */
export const MARK_RANGE = 2600;

/* ---------- The gooey cursor ---------- */
export const KNOB_FACTOR = 1;
export const KNOB_REACH = 40; // was 46
export const KNOB_SPRING = 210;
export const KNOB_DAMP = 15;
/* Radii of the cursor's parts at rest and with the knob pulled all the way out. Pulled out, the knob's lobe is the head,
   and each part trailing behind it must stay narrower than the one in front. */
export const CURSOR_LOBE_R: [number, number] = [27, 23]; // the head (was 33, 28)
export const CURSOR_KNOB_R: [number, number] = [19, 17]; // the grey middle of the head (was 28, 24)
export const CURSOR_BODY_R: [number, number] = [24, 15];
export const CURSOR_TAIL1_R: [number, number] = [17, 12];
export const CURSOR_TAIL2_R: [number, number] = [12, 10]; // the tail's end stays round, not a point (was 6)
export const CURSOR_OPACITY = 0.75; // one opacity for the whole cursor, head and tail, so it reads as one connected shape (was 0.92)
export const DROPS = [
  { k: 1400, d: 75, leash: 26 }, // the head: stiff, so it stays on the real pointer (was 260, 22, which trailed behind it)
  { k: 260, d: 24, leash: 20 }, // short leashes keep the tail one tapering shape, not a string of beads (were 34)
  { k: 150, d: 17, leash: 14 },
];

/* ---------- The colour field ---------- */
export const GROUND = "#eeece8";
export const BG_DOWNSCALE = 12;
export const FIELD_PARALLAX = 0.75;
export const CROSSING_BLOB_RADIUS = 1150;
/** One colour per strand, in strand order. */
export const CROSSING_BLOB_COLOURS: [number, number, number][] = [
  [118, 232, 70], [104, 224, 176], [198, 242, 120], [143, 188, 255], [200, 166, 255], [122, 210, 232], [170, 236, 110],
];
/* In the extension the colours stand for the four directions: one colour each, lying out that way. Opposite directions get colours far apart. All four are from the palette above and below. */
export const DIRECTION_COLOURS: Record<"left" | "right" | "up" | "down", [number, number, number]> = {
  left: [118, 232, 70], right: [200, 166, 255], up: [255, 214, 100], down: [143, 188, 255],
};
export const DIRECTION_MUTE = 0.45; // how far each direction's colour is pulled toward grey: 0 is the full colour, 1 is grey
/* Warm colour with no strand under it, out past the ring between each pair of neighbouring crossings.
   These are the reference's warm blobs, spread round the outskirts now that there is no "left side". */
export const OUTSKIRT_REACH = 1.6; // how far out, as a multiple of the midpoint between two crossings
export const OUTSKIRT_RADIUS = 1250;
export const OUTSKIRT_COLOURS: [number, number, number][] = [
  [255, 170, 90], [255, 160, 195], [255, 214, 100], [255, 196, 150], [255, 186, 120],
];
/* The glow ahead of you takes the colours of the crossings that lie that way; your wake takes
   the colours of the crossings you are near. Same for everyone: it reads only where you are. */
export const TINT_AHEAD_POW = 3; // higher = only crossings straight ahead count
export const TINT_AHEAD_RANGE = 2500;
export const TINT_NEAR_RANGE = 1200;
export const BLOOM_RADIUS = 620;
export const TRACE_WARMTH_RADIUS = 480;

/* ---------- Small things ---------- */
export const TOAST_MS = 3800;
export const TRACE_MAX_CHARS = 140;

/* ---------- The sketch layer: thin dark ink over the field ---------- */
export const INK = "43, 42, 39";
export const INK_WIDTH = 2.6; // world units; about 1.3px on screen
export const INK_ROUGHNESS = 1.5; // how much the line wobbles
export const INK_BOWING = 1.4; // how much straight lines bend
export const SPRITE_RES = 1.25; // drawing pixels per world unit

/* Landmarks: one small drawing per crossing, standing just above its card. */
export const LANDMARK_SCALE = 1;
export const LANDMARK_OPACITY = 0.62;
export const LANDMARK_GAP = 26; // between the card's top edge and the drawing's feet

/* Your own trail: blue ink, like everything a person leaves. Sizes in screen pixels. */
export const SHOW_TRAIL = false; // the line drawn behind you as you walk
export const SHOW_WAKE = false; // the warm patches of colour left in the field where you have just walked
export const SHOW_WEAR = false; // the marks earlier walks wear into the ground (ticks, dots, pale paths)
export const GRAIN_OPACITY = 0.4; // strength of the grain over the colour field; 0 is none
export const GRAIN_TILE = 256; // the grain repeats every this many screen pixels
export const GRAIN_CONTRAST = 0.5; // 1 is specks of pure black and white, lower is softer and reads as finer
/* Topography lines over the colour field. Set back on 30 November to the first, plainer version, which Lilith preferred:
   smooth even lines over gentle made-up ground. The page-shaped version is still here: raise CONTOUR_STEP_RISE,
   CONTOUR_HILL_SPREAD, CONTOUR_ROUGH and CONTOUR_PATCHY and lower CONTOUR_TERRAIN_HEIGHT to bring it back. */
export const SHOW_CONTOURS = true;
export const CONTOUR_OPACITY = 0.11; // how faint the lines are
export const CONTOUR_WIDTH = 1;
export const CONTOUR_INTERVAL = 0.13; // height between one line and the next; smaller is more lines
export const CONTOUR_PAGE_HEIGHT = 0.75; // how high the first page of a path stands
export const CONTOUR_STEP_RISE = 0; // how much higher each next page along a path stands: further out is further up
export const CONTOUR_HOME_HEIGHT = 0.75; // the page you stepped off is low ground
export const CONTOUR_HILL_SPREAD = 0.48; // how wide a page's hill is, as a share of the page's own width and height
export const CONTOUR_TERRAIN_HEIGHT = 0.5; // the made-up ground between pages: kept low, so the pages shape the lines
export const CONTOUR_TERRAIN_SCALE = 2600; // how wide that ground's rises and dips are, in world pixels
export const CONTOUR_ROUGH = 0; // small wobble, so lines are not perfectly smooth
export const CONTOUR_PATCHY = 0; // how much a line fades in its faint stretches: 0 is the same strength all along
export const CONTOUR_CELL_PX = 15; // the lines are worked out on a grid this fine, in screen pixels
/* Zooming out to see more of the field */
export const VIEW_WIDEST = 0.42; // how far you can zoom out: the field is drawn at this share of its usual size
export const VIEW_WHEEL_RATE = 0.0022; // how fast two fingers or a pinch zoom
export const VIEW_EASE = 9; // how quickly the view settles
export const FLAT_RING_SPACING = 1.15; // in the flat field, how much further out each next page of a path lies, in steps
/* How things answer you */
export const CURSOR_OPEN_RATE = 9; // how fast the cursor opens over a page you can enter
export const CURSOR_OPEN_HEAD = 1.28; // how much wider its head gets there
export const CURSOR_OPEN_KNOB = 0.45; // and how much smaller its grey middle
export const DIRECTION_REST_OPACITY = 0.62; // a direction's label when you are not heading its way
export const DIRECTION_LEAN_SCALE = 1.08; // how much the label of the way you are heading grows
/* How things arrive */
/* (A found page fades in inside its placeholder; that timing is in styles.css, on .card.pagecard.) */
/* Footsteps between the pages you actually entered, in order */
export const FOOT_OPACITY = 0.13;
export const FOOT_LENGTH = 26; // of one footprint, in world pixels
export const FOOT_STRIDE = 78; // from one footprint to the next
export const FOOT_APART = 13; // how far left and right feet fall from the line between the two pages
export const SHOW_WALKER = false; // the small figure at the middle of the screen
export const TRAIL_WIDTH = 5;
export const TRAIL_THINNING = 0.5;
export const TRAIL_SMOOTHING = 0.6;
export const TRAIL_STREAMLINE = 0.45;
export const TRAIL_TAPER = 70; // how long the stroke thins toward where you are now
export const TRAIL_OPACITY = 0.2;
export const TRAIL_VIEW_MARGIN = 200;

/* The walker: you, at the centre of the screen. Sizes in screen pixels. */
export const WALKER_SIZE = 1.3;
export const WALKER_OPACITY = 0.82;
export const WALKER_INK_WIDTH = 1.25;
export const WALKER_ROUGHNESS = 0.4; // gentler than the landmarks, because the figure is tiny
export const WALKER_BOB = 3; // how high each step lifts
export const WALKER_STRIDE = 90; // world units per step
export const WALKER_LEAN = 0.14; // radians at full speed
export const WALKER_MOVING_AT = 0.03; // how fast before it counts as walking
export const WALKER_ASIDE_RATE = 5; // how quickly it steps aside when you meet something
export const WALKER_ASIDE_GAP = 20; // how far outside the met card's lower left corner it waits

/* ---------- Other walkers, live (playhtml presence) ---------- */
export const PRESENCE_ON = true;
/** Everyone in the same room sees each other. Tied to the seed, because positions only mean the same thing in the same world. */
export const PRESENCE_ROOM = "encounter-field-" + WORLD_SEED;
export const PRESENCE_SEND_MS = 140; // how often your position is shared, at most (playhtml allows about 20 a second)
export const PRESENCE_MIN_MOVE = 10; // world units you must move before it is shared again
export const OTHER_OPACITY = 0.45; // other walkers are fainter than you
export const OTHER_FOLLOW_RATE = 7; // how quickly a figure catches up with its walker's last known place
export const OTHER_STILL_MS = 450; // no news for this long and the figure stands still

/* ---------- What people leave: saved walks and lines (playhtml page data) ---------- */
/** One room holds presence and everything saved. Tied to the seed, because positions only mean the same thing in the same world. */
export const SHARED_ROOM = PRESENCE_ROOM;
export const SHARED_CONNECT_MS = 8000; // give up on the server after this long and keep things in memory
export const WALK_SAVE_POINTS = 120; // a long walk is saved in pieces this long
export const WALKS_KEPT = 60; // only the most recent walks are kept, so the shared data stays small
export const LINES_KEPT = 300;
export const LINES_ON_CARD = 2;
export const LINES_IN_PANEL = 8;
export const PLANT_SPACING = 46; // between the sprouts under a card
export const PLANT_DROP = 46; // how far below the card's bottom edge they stand
export const PLANT_ROW = 10; // sprouts in a row before they start again
export const PLANT_OPACITY = 0.7;

/* ---------- Path wear: the ground remembers where people walked, and grows back (SPEC section 6) ---------- */
export const WEAR_CELL = 80; // world units
/** A walk counts half as much after this long. 30 minutes for testing; 7 days (7 * 24 * 60 * 60 * 1000) for the exhibition. */
export const WEAR_HALF_LIFE_MS = 30 * 60 * 1000;
export const WEAR_FORGET_HALF_LIVES = 5; // older walks than this are dropped from the shared data
export const WEAR_NEIGHBOUR = 0.35; // how much a walk wears the cells beside its line
export const WEAR_LOW = 0.5; // flattened grass from here
export const WEAR_MEDIUM = 1.3; // a dotted path from here (about two recent walks)
export const WEAR_HIGH = 2.4; // a solid pale path from here (about three)
export const WEAR_REFRESH_MS = 60 * 1000; // how often fading is recalculated
export const WEAR_PATH_WIDTH = 30; // world units
export const WEAR_GRASS_OPACITY = 0.24;
export const WEAR_DOT_OPACITY = 0.3;
export const WEAR_PATH_OPACITY = 0.55;

/* ---------- Your home space (a mock, to try the interaction; SPEC section 4). Nothing in it is shared or sent anywhere. ---------- */
export const HOMESPACE_ON = true; // false takes away the "home" button and the space behind it
export const HOMESPACE_RATE = 3.4; // how fast the field gives way to your space, and back
export const HOMESPACE_ARRIVE_SCALE = 0.9; // your space starts this much smaller and grows as it arrives
export const HOMESPACE_ROAM: [number, number] = [2300, 1600]; // how far from the middle of your space you can walk, sideways and up or down
/* The colour of the ground there: x, y, then a colour from the field's own palette (muted the same way as the directions). */
export const HOMESPACE_GLOWS: [number, number, number, number, number][] = [
  [-900, -350, 118, 232, 70], [1100, 650, 198, 242, 120], [500, -1100, 255, 214, 100], [-1700, 900, 143, 188, 255], [2100, -500, 255, 160, 195],
];
export const HOMESPACE_GLOW_RADIUS = 1250;
/** Where the topography lines of your space are read from the made-up ground, so they are not the field's lines. */
export const HOMESPACE_GROUND = { x: 41000, y: -27000 };
/* The garden as it is the first time you come: which drawing, and where its feet stand. Lilith's own, as a start. */
export const HOMESPACE_STARTER: [string, number, number][] = [
  ["sign", -150, 260], ["tree", -1240, -260], ["pine", -900, -480], ["pine", -1010, -120], ["birdhouse", 620, -330],
  ["blanket", 520, 620], ["swing", -820, 760], ["bench", 1290, 40], ["tree", 1560, -420], ["flowers", -360, 520],
  ["flowers", 930, 260], ["flowers", -1420, 420], ["flowers", 240, -560],
];
/* The garden's pen: one even, unhurried line, after nendo's sketches. In a drawing's own units, as INK_WIDTH is. */
export const GARDEN_PEN = {
  width: 2.8, // about 1.4px on screen
  wobble: 1.5, // how far the hand drifts off the line
  wave: 32, // over what length it drifts; larger is calmer
  tremor: 0.22, // a smaller, quicker shake on top of the drift, as a share of it
  corner: 9, // how round a corner is, unless a drawing says otherwise
  step: 3, // the line is made of pieces this long
};
export const THING_SIZE = 1.5; // garden drawings are drawn this many times their own size
export const THING_NEAR: [number, number] = [420, 1300]; // a drawing comes clear when you or the cursor come this near (world units)
export const THING_REST_OPACITY = 0.4; // how faint a drawing is from far off
export const THING_OPACITY = 0.82; // and how strong it is close up
export const THING_REST_SCALE = 0.93; // from far off it is drawn this much smaller, and grows from its feet as you come near
export const KEPT_WIDTH = 560; // a kept page's slip, in world units
export const KEPT_NEAR: [number, number] = [280, 780]; // a kept page comes up when you or the cursor come this near
export const KEPT_REST_SCALE = 0.42; // tucked away, it is this share of its full size
export const KEPT_REST_OPACITY = 0.62;
export const KEPT_REST_BLUR = 5; // and blurred by this much, in world units
export const KEPT_LIFT = 44; // how far it rises off the ground as it comes up
export const KEPT_OPEN_AT = 0.8; // how far up before its lines show and a click opens the page
export const TUFT_COUNT = 110; // tufts of grass scattered over the ground
export const TUFT_OPACITY = 0.3;
export const SHELF_THUMB = 42; // size of a drawing on the shelf, in screen pixels
export const SHELF_KEEPS = 30; // how many pages you met are remembered for the shelf; the oldest go first
export const HOMESPACE_STAND_INS = 6; // web app only: things from the curated set put on the shelf as if you had met them, so there is something to drag
export const HOMESPACE_STORE = "encounter-homespace"; // where your space is kept, in this browser only

/* ---------- The minimap (extension) ---------- */
export const MINIMAP_ON = true; // a small map of the field in the bottom left corner: where the pages lie and where you are. Click it to walk there
export const MINIMAP_SIZE: [number, number] = [176, 124]; // its width and height on screen, in pixels
export const MINIMAP_PAD = 0.7; // empty ground shown around the outermost pages, in page widths
export const MINIMAP_OPACITY = 0.94;
export const MINIMAP_FIT_RATE = 5; // how fast the map eases to a new size when a page is found further out
export const MINIMAP_TRAVEL_RATE = 3.2; // how fast a click on the map carries you there: higher arrives sooner
export const MINIMAP_CURSOR_RATE = 14; // how fast the walking cursor steps aside for a plain pointer over the map, and comes back
export const MINIMAP_ARRIVE = 3; // within this many steps of the spot you clicked, you have arrived
