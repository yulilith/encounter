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
/* After user testing (30 November): stepping off from the toolbar icon left the cursor at the top right, and the walk set off that way by itself. */
export const STEER_ARMS_AT_START = true; // you stand still after stepping off until the cursor has come onto the page you started from; false: the cursor steers at once
export const DIRECTION_LABELS_PAUSE = true; // pointing at a direction's words is not walking, so they can be clicked and retyped in peace; false: pointing at one walks toward it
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
export const DIRECTION_MUTE = 0.2; // how far each direction's colour is pulled toward grey: 0 is the full colour, 1 is grey (was 0.45; testers could not tell the sides apart)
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
export const DIRECTION_REST_OPACITY = 0.88; // a direction's label when you are not heading its way (was 0.62; testers found the words hard to read)
export const DIRECTION_LEAN_SCALE = 1.16; // how much the label of the way you are heading grows (was 1.08)
/* The sides of the screen (extension): each side carries its direction's colour, so opposite sides are told apart at a glance
   and the side you are heading for lights up. Under each direction's words lies a soft patch of that colour, blurred, so the words can be read. */
export const SIDE_COLOUR_REACH = 0.26; // how far in from its edge a side's colour reaches, as a share of the screen
export const SIDE_COLOUR_EDGE = 0.7; // how strong the colour is right at the edge, at its fullest (0 to 1)
export const SIDE_COLOUR_REST = 0.45; // share of that shown when you are not heading that way
export const SIDE_COLOUR_LEAN = 1; // when you are heading straight for it
export const SIDE_COLOUR_AWAY = 0.2; // and on the side you are walking away from
export const LABEL_BLUR = 12; // blur under each direction's words, in pixels; 0 is none. Drawn every frame over live pages: lower it if walking stutters
export const LABEL_PATCH_REST = 0.5; // how strong the patch of colour under a direction's words is at rest (0 to 1)
export const LABEL_PATCH_LEAN = 0.9; // and when you are heading that way
/* The page you started from */
export const START_MARK_OPACITY = 0.6; // strength of the line drawn around it
/* The guide: a card that says what the field is and what the four sides mean */
export const GUIDE_OPENS: "first" | "always" | "never" = "first"; // opens by itself the first time you step off in this browser, every time, or only from its "?" button
export const GUIDE_STORE = "encounter-guide-seen"; // where "has seen the guide" is kept, in this browser only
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
export const HOMESPACE_MUTE = 0.45; // how far those colours are pulled toward grey. Its own number, so the garden kept its look when the directions' colours were strengthened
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

/* ---------- The garden (index.html, src/places/): the main build since 11 December 2026 ----------
   A separate build of the 10 December idea: each person has a place of their own, seen through a window. */
export const PLACES_ROOM = "encounter-places-0"; // the playhtml room the prototype shares places and people in
export const PLACES_CONNECT_MS = 8000;           // give up on the server after this long; the prototype then works alone
export const PLACES_MAX_SHARED = 60;             // at most this many other people's places are read
export const PLACE_MAX_THINGS = 80;              // things in one place
export const PLACE_TEXT_MAX = 1200;              // characters in one kept passage
export const PLACE_NAME_MAX = 28;
export const PLACE_PUBLISH_MS = 700;             // wait this long after a change before sharing your place again
export const PLACE_PRESENCE_MS = 120;             // at most this often, where you are is shared
/** While your page is on screen it says "still here" this often. */
export const PLACE_BEAT_MS = 8000;
/** Someone whose page has said nothing for this long is taken to have left, and their blob goes. */
export const PLACE_GONE_MS = 25000;
export const PLACE_SQUASH = 0.5;                 // a platform is drawn this much flatter than it is wide
export const PLACE_THING_SIZE = 0.23;            // a thing's height as a share of the platform's width, at the front
export const PLACE_DEPTH_SHRINK = 0.22;          // things at the back are drawn this much smaller
export const PLACE_SPREAD = 0.8;                 // how far from the middle a thing may stand (1 is the edge)
export const PLACE_SPOT_TRIES = 60;              // random spots tried when a new thing looks for room
/** How far a pointer may move, in pixels, and still count as a tap or click. Fingers wobble more than a mouse. */
export const TAP_SLOP_PX = 8;
/** How far past the edge of a platform someone else's blob may drift (1 is the edge). */
export const PLACE_LIGHT_REACH = 1.12;
export const KEEP_MIN_CHARS = 12;                // a selection shorter than this isn't offered for keeping
export const MAP_SLOT = 560;                     // distance between neighbouring places on the map
export const MAP_ZOOM_MIN = 0.25;
export const MAP_ZOOM_MAX = 1.6;
export const KEPT_STORE = "encounter-kept";      // where the extension keeps highlighted passages (chrome.storage.local)
/* Keeping from a web page (src/extension/keep.ts): words you select, the whole page as a link, or an image. */
export const IMAGES_STORE = "encounter-images";  // where the extension keeps a small copy of each image you kept (chrome.storage.local), by the kept thing's id
export const KEEP_INK = "#e8185a";               // the highlight's ink before the garden has said what your plant's colours are
export const KEEP_INK_ON = "#fff7ea";            // and the colour of words set on that ink
export const KEEP_INK_MIN_CHROMA = 0.3;          // a plant whose print ink is greyer than this (0 to 1) highlights in its second ink instead
export const KEEP_GRAIN = 0.62;                  // how strongly the grain shows on highlighted and kept words (0 to 1)
export const KEEP_GRAIN_TILE_PX = 96;            // the grain is one square of specks this wide, repeated
export const KEEP_GRAIN_RECTS_MAX = 400;         // a highlight is grained over at most this many pieces of line
export const KEEP_DONE_MS = 4200;                // how long "your plant grew a branch" stays up
export const KEEP_IMAGE_MIN_PX = 140;            // an image narrower or shorter than this on the page is not offered for keeping
export const KEEP_IMAGE_HOVER_MS = 450;          // the pointer rests on an image this long before "add image to my plant" appears
export const KEEP_IMAGE_PX = 520;                // a kept image is made this many pixels on its longer side before it is stored
export const KEEP_IMAGE_QUALITY = 0.72;          // and saved as a JPEG of this quality
export const KEEP_IMAGES_MAX = 30;               // this many kept images are stored in the browser; the oldest go first
export const KEEP_IMAGE_MAX_CHARS = 150000;      // a kept image larger than this (as text) is not stored: the browser gives an extension about 10 MB in all
export const KEEP_IMAGE_TALLEST = 1.5;           // on the plant a kept image is shown at most this many times as tall as it is wide
/* Only these pages are handed the passages the extension has kept. Add the deployed address when there is one. */
export const PLACES_APP_ORIGINS = ["http://localhost:5173"];
export const PLACES_APP_URL = "http://localhost:5173/";
/* The garden: one plant per person, a branch for each passage they kept */
export const PLANT_BASE_H = 190;                 // how tall a plant with nothing kept is, in drawing units
export const PLANT_STEP = 32;                    // how much taller it grows with each kept passage
export const PLANT_MAX_TWIGS = 12;               // a plant shows its newest passages, up to this many
export const PLANT_LABEL_WORDS = 12;             // a branch is labelled with this many of the passage's first words
export const PLANT_LABEL_CHARS = 72;             // and never more than this many letters
export const PLANT_LABEL_LINES = 3;              // the words are set in a column of at most this many lines
export const PLANT_LABEL_WRAP_PX = 150;          // and the column is never wider than this
export const PLANT_LABEL_LEADING = 1.25;         // the distance from one line of the column to the next, in letter sizes
export const PLANT_FADE_DAYS = 30;               // a branch this old has faded as far as it goes
export const PLANT_FADE_MIN = 0.5;               // and is drawn this strong (1 is full)
export const PLANT_GROW_MS = 5200;               // a plant grows in over this long when you arrive
export const PLANT_LABEL_PX = 15;                // the size of the words at the end of a branch
export const PLANT_BAR_PX = 11.5;                // the size of the words when they are set on bars (the same number is in places.css)
export const PLANT_BAR_LEADING = 1.68;           // from one bar to the next, in letter sizes (also in places.css)
export const PLANT_BAR_PAD_PX = 5;               // ink to the left and right of the words on a bar
export const PLANT_LABELS: "crisp" | "ink" | "text" = "ink";   // how the words on a plant are set. crisp: sharp bars laid over the print. ink: the bars are printed in the grainy ink. text: no bars, the words alone printed in the grainy ink
export const PLANT_LABEL_GAP_PX = 14;            // between the end of a branch and its words
export const PLANT_LABEL_ROOM_PX = 140;           // a plant is made smaller only until each of its words has this much room; past that the words are cut short
export const PLANT_MAX_SCALE = 3.2;              // a young plant is not blown up past this many pixels to a drawing unit
/* The print: how the plant's rough shapes are turned into ink (src/places/ink.ts) */
export const PRINT_LEAF = 8.5;                   // the size of one leaf, in drawing units
export const PRINT_LEAF_MIN_PX = 3.2;            // and never smaller than this on screen
export const PRINT_GRAIN_PX = 1;                 // the size of one grain of ink
export const PRINT_GRAIN = 0.045;                // how much of the ink the grain knocks out (0 to 1)
export const PRINT_BITE = 0.16;                  // how rough the edge of a solid shape is
export const PRINT_GAPS = 1.25;                  // how full of holes the foliage is
export const PRINT_FULL = 1.46;                  // how solid the middle of a lump of foliage is (lower is lacier all through)
export const PRINT_DUST = 0.0003;                // stray specks on the paper (the share of grains that carry one)
export const PRINT_WIND = 0;                     // how far the top of the foliage sways, in drawing units. 0 is still: Lilith found the sway looked like fluid (11 December 2026); it was 4
export const PRINT_TEXTURES = ["waves", "grain", "photocopy", "dots", "mix"] as const;   // the ways a photographed plant can be screened (ink.ts)
export const PRINT_TEXTURE: number | "vary" = "vary";   // what every photographed plant but the orchid uses (the orchid keeps the waves): one of those by number, or "vary" = each plant gets one of PRINT_TEXTURE_VARY. Try one with ?tex=2 on the page's address.
export const PRINT_TEXTURE_VARY = [1, 2, 3];     // grain, photocopy and dots: the three Lilith liked (11 December 2026)
export const PRINT_ORCHID_LINES = true;          // print an orchid as a screen of wavy lines, thick where the flower is light (after a second poster, 11 December 2026)
export const PRINT_LINE_FULL = 1.0;             // how much of the gap between lines the lightest part fills (1 or more: the lines run together into solid ink)
export const PRINT_WARP_PX = 1.2;                 // the orchid's shapes are pushed about by this much, so no edge is a clean curve
export const PRINT_LINE_NOISE = 0.16;             // how much the lines swell and thin at random, as light and shade would make them (0: an even fill)
export const PRINT_LINE_FADE = 0.2;              // how far in from an edge the lines taper, as a share of PRINT_LEAF (0: a hard edge)
export const PRINT_LINE_HALO = 0.05;             // faint thin lines round the flower, where a photograph would have a soft edge
export const PRINT_LINE_GRAIN = 1.5;               // how many times grainier the orchid's ink is than a tree's
export const PRINT_LINE_PX = 3.7;                // from one line to the next, in screen pixels
export const PRINT_WAVE_PX = 2.6;                // how far a line waves from side to side
export const PRINT_WAVE_LEN_PX = 17;             // and over what length, roughly
export const ORCHID_ZOOM_MARGIN_PX = 26;         // an orchid's page is zoomed onto its flowers: they fill the page's height but for this much above and below
export const PRINT_DOTS = false;                 // print every plant's masses as a screen of small dots (tried on 11 December 2026; Lilith liked the solid ink better)
export const PRINT_DOT_PX = 3.4;                 // an orchid is printed as a screen of small square dots: one dot's cell, in screen pixels
export const PRINT_DOT_FILL = 0.39;              // half the width of a dot, as a share of its cell (0.5 leaves no gap between dots)
export const PRINT_EAT = 1.75;                   // how much of an orchid is eaten away in blobs (above about 1.2, holes open inside it too)
export const PRINT_EAT_SOFT = 0.34;              // how far the eating reaches in from an edge, as a share of PRINT_LEAF
export const PRINT_EAT_SIZE = 2.6;               // the size of the eaten blobs, as a multiple of PRINT_LEAF
/* A photographed plant's stages: it starts as a small sprout and gets bigger and fuller with every passage kept (Lilith, 11 December 2026). */
export const PHOTO_SIZE_MIN = 0.4;               // how large a plant with nothing kept is, as a part of its full size
export const PHOTO_SIZE_CURVE = 0.7;             // under 1 = the first passages make it grow fastest
export const PHOTO_SPROUT = 0.2;                 // with nothing kept, this much of the stem or trunk shows, from the foot up
export const PHOTO_SPROUT_WIDTH = 0.16;           // and only this much of the photograph's width, centred over the foot
export const PHOTO_RISE_MARGIN_PX = 60;          // the stem shows up to this far (in the photograph's pixels) above its highest open flower
export const ORCHID_THUMB_FILL = 1.12;            // how much of a wall window's width the orchid's photograph takes (over 1 = cropped)
export const COMPOSE_OFF_MIN = 0.07;             // a plant stands at least this far to one side of the middle of its picture (as a share of the width)
export const COMPOSE_OFF_MAX = 0.2;              // and at most this far, on its own page
export const COMPOSE_LEAN = 1.9;                 // how much it leans back toward the middle: radians for each whole width it stands off
export const COMPOSE_THUMB_SPREAD = 1.9;         // in its window on the wall it stands this many times further off, and leans the more
export const COMPOSE_THUMB_ZOOM = [0.9, 1.5];    // and is drawn between this much and this much of the window's height, so some are cut by the frame
export const COMPOSE_THUMB_SINK = 0.16;          // its foot is up to this far below where the ground would be (as a share of the window)
export const PRINT_THUMB_PX = 420;               // the size a plant is printed at for its window on the wall
export const PLANT_SLIP_W_PX = 250;              // how wide the inset that holds a passage is (the same number is in places.css)
export const PLANT_SLIP_GAP_PX = 14;             // between a label and the inset opened beside it
export const PLANT_SLIP_EXTRA_PX = 78;           // the height of an inset's date and buttons, used to guess how tall it will be
export const PLANT_SLIP_LINE_CHARS = 30;         // about this many letters of a passage fit on one line of the inset
export const PLANT_PIC_SCREEN_PX = 2.1;            // the tiny picture's dot screen, finer than a large picture's so that the page can still be made out
export const PLANT_PIC_PX = 132;                 // the width of the tiny picture of the page, printed where an open passage's twig leaves the plant (it replaced a bare square frame, which meant nothing: Lilith, 11 December 2026)
/* The picture of the page a passage is from, printed in the plant's own colours (src/places/Riso.tsx, src/places/shots.ts) */
export const PLANT_SHOT_ASPECT = 0.56;           // the picture's height for a width of 1: the top of the page, as wide as the slip
export const PLANT_SHOT_PX = 600;                // the picture is printed at most this many pixels wide
export const SHOTS_STORE = "encounter-shots";    // where the extension keeps those pictures (chrome.storage.local), by page address
export const PLANT_SHOT_KEEP_W = 480;            // a screenshot is made this many pixels wide before it is kept
export const PLANT_SHOT_KEEP_QUALITY = 0.6;      // and saved as a JPEG of this quality
export const PLANT_SHOTS_MAX = 24;              // this many pictures are kept in the browser; the oldest go first
export const PLANT_SHOT_MAX_CHARS = 200000;      // a picture larger than this (as text) is not kept
export const PRINT_SHOT_SCREEN_PX = 3.4;         // the pitch of the dot screen the picture is printed through, in screen pixels
export const PRINT_SHOT_CONTRAST = 1.35;         // how hard the picture's tones are pushed apart before printing
export const PRINT_SHOT_GRAIN = 0.16;            // how much the ink speckles
export const PRINT_SHOT_TINT = 0.5;              // how strong the second colour's flat layer is under the dots
export const PRINT_SHOT_WHITE_PAGE = 0.62;       // a picture lighter than this on average is a mostly white page: pale ink prints its words, not its paper
export const PRINT_SHOT_SHIFT_PX = 1.6;         // the second colour is printed this far out of register
export const PLANT_SLIP_LINGER_MS = 260;       // a passage stays open this long after the pointer leaves it, so you can move onto it
export const SEEN_STORE = "encounter-seen";      // when you last looked at each plant, kept in this browser
export const ME_STORE = "encounter-me";          // which plant is yours and whether your window is open, for the extension's page script
export const BLOB_RADIUS = 52;                   // half the width of the blob another person is drawn as, in drawing units
/* The blob is printed as a ring of ink specks (src/places/blob.ts) */
export const BLOB_GRAIN = 0.62;                  // how fine the specks are (higher = finer), per drawing unit
export const BLOB_GRAIN_SMALL = 0.3;             // a blob drawn small inside a wall window has specks this many times coarser, so they still show
export const BLOB_SOFT = 3;                      // how far the specks scatter past the blob's outline, in drawing units
export const BLOB_UNEVEN = 0.04;                 // the scale of the slow unevenness that makes some parts of a blob heavier (lower = broader)
export const BLOB_TONE = [0.34, 0.5, 0.8, 0.7];  // how much ink: in the middle, most of the way out, at the rim, and at the very edge (0 to 1)
/* Other readers on ordinary web pages (the extension's near.js) */
export const NEAR_ROOM = "encounter-near-0-";    // the start of the room name two readers of one page share; the rest is the page's address, scrambled
export const NEAR_SIZE_PX = 150;                 // how wide another reader's blob is on a page
export const NEAR_PEEK_PX = 30;                  // a reader who is further up or down the page shows this much at the edge of the screen
export const NEAR_REST: [number, number] = [0.82, 0.4]; // where on your screen you are taken to be until your pointer moves (share of width, of height)
export const NEAR_OPACITY = 0.92;
export const NEAR_HOLD_MS = 1400;                // hold your pointer on someone's blob this long and you look in through their window
export const NEAR_HOLD_RADIUS_PX = 58;           // how near the middle of a blob counts as being on it
export const NEAR_PEEK_SIZE: [number, number] = [900, 720]; // the most room their window takes over the page, in pixels
export const NEAR_SYNC_MS = 12000;                // after a highlight is kept, the garden is loaded out of sight for this long so your plant grows
/* Passages kept from a page are shown on that page to whoever reads it next (Lilith, 11 December 2026). */
export const NEAR_KEPT_DATA = "kept";             // the name of the list, in the page's own room, of what has been kept from it
export const NEAR_KEPT_PX = 64;                   // how wide a keeper's blob is beside what they kept
export const NEAR_KEPT_GAP_PX = 8;                // the room between that blob and the words
export const NEAR_KEPT_TINT = 0.3;                // how strongly the kept words are tinted in the keeper's ink (0 to 1)
export const NEAR_KEPT_EACH = 20;                 // at most this many passages a person are shown on one page, the newest
export const NEAR_KEPT_PEOPLE = 30;               // from at most this many people
export const NEAR_KEPT_MAX = 40;                  // and this many passages on a page in all
export const NEAR_KEPT_RETRY_MS = 2500;           // a page still filling in gets a second look for the words after this long
export const FIELD_ON = false;                   // the earlier field (the toolbar icon stepping off the page). Off: the icon opens the garden

/* The home screen's three views (11 December 2026): the wall of windows you have added, the leaves, and the map. */
export const FRIENDS_STORE = "encounter-wall";   // whose plants you have added to your wall, kept in this browser only
export const HOME_VIEW_STORE = "encounter-home-view"; // which of the three views you were in last
export const LEAVES_SEEN_STORE = "encounter-leaves-seen"; // when you last looked at the leaves
export const WINDOW_ADDED_WORDS = 7;             // under a window: this many first words of what was added last
export const LEAVES_MAX = 36;                    // at most this many leaves fall in one visit, newest first
export const LEAVES_STANDIN = 30;                // with nothing new, this many passages from the sample plants fall instead
export const LEAVES_WAIT_MS = 400;              // wait this long for the shared room before letting the stand-ins fall
export const LEAF_EVERY_MS = 300;                // from one leaf let go to the next
export const LEAF_SIZE_PX: [number, number] = [150, 240]; // a leaf's length on screen, smallest and largest
export const LEAF_FALL_PX_S: [number, number] = [150, 250]; // how fast one falls
export const LEAF_SWAY_PX: [number, number] = [20, 52];  // how far it swings from side to side
export const LEAF_SWAY_HZ: [number, number] = [0.16, 0.36]; // and how often
export const LEAF_TURN = 0.09;                   // how far it tips as it swings, in radians
export const LEAF_FLOOR_PX = 92;                 // where the first leaves come to rest, up from the bottom of the screen
export const LEAF_PILE_BIN_PX = 96;              // the pile is kept track of in strips this wide
export const LEAF_PILE_RISE_PX = 27;             // each leaf that lands raises its strip by this much
export const LEAF_TAG_WORDS = 7;                 // pointing at a leaf shows this many of its first words
export const MAP_PLANT_PX = 560;                 // how wide a plant stands on the map, in map units
export const MAP_ZOOM_START = 0.8;
export const MAP_CONTOUR_OPACITY = 0.22;         // how faint the map's topography lines are
export const MAP_CONTOUR_WIDTH_PX = 1.5;         // how thick a line is drawn before the print bites into it
export const MAP_INK = "#fff7ea";               // the ink the map's lines are printed in: the cream of the garden's words
export const MAP_CONTOUR_INTERVAL = 0.16;         // height between one line and the next; smaller is more lines
export const MAP_CONTOUR_CELL_PX = 14;           // the lines are worked out on a grid this fine, in screen pixels
export const MAP_TERRAIN_SCALE = 1500;           // how wide the made-up ground's rises and dips are, in map units
export const MAP_HILL_HEIGHT = 0.62;             // every plant stands on a hill this high, so lines ring it
export const MAP_HILL_SPREAD = 340;              // and this wide
export const MAP_KEY_STEP_PX = 70;               // an arrow key moves the map this far
export const LEAF_PLATE_PX = 420;                // a leaf is first drawn at this size, in tones, before it is printed
export const LEAF_KINDS_EACH = 5;                // how many slightly different leaves each kind of plant has
/* What makes a made leaf look grown and not drawn. Each is 0 for none. */
export const LEAF_WOBBLE = 0.03;                 // how far its outline wanders from the drawn one, as a share of its length (slow, wide)
export const LEAF_ROUGH = 0.007;                 // and how ragged the edge is (quick, small)
export const LEAF_BEND = 0.09;                   // how far it curls to one side along its length
export const LEAF_BLOTCH = 0.75;                 // how uneven its tone is: patches that took more ink and patches that took less
export const LEAF_SPECKS = 70;                   // small marks on it: flecks of ink and pinpricks of none
export const LEAF_HOLES = 0.22;                  // how much of it is eaten away, in holes and at the edge (above about 0.3 it falls apart)
/* The leaves are printed like a risograph: two flat inks, the plant's sky and its ink, each grainy and laid down unevenly,
   the second a little out of register with the first and printed over it so the two mix where they meet. */
export const RISO_GRAIN = 0.2;                   // how much of each ink the grain knocks out (0 to 1)
export const RISO_PATCHY = 0.3;                  // how unevenly the drum lays an ink down, in wide soft patches
export const RISO_SHIFT_PX = 2.4;                // how far the second ink is out of register, on a leaf 120 pixels long
export const LEAVES_SKY: string | null = null; // what the leaves fall through: a colour set by name ("peony" is the pink one; see PALETTES in kit.tsx), "mine" for your own plant's, or null for the black of the wall
/* The map as one garden (11 December 2026): the plants stand straight on the ground, close enough to overlap. */
export const MAP_PRINT_PX = 560;                 // the size a plant is printed at for the map
export const MAP_CROWD = 0.85;                    // how close together the plants stand: 1 is a whole slot apart, less is closer
export const MAP_APART = 0.5;                    // two plants never stand closer than this share of a slot
export const MAP_STRAY = 0.2;                    // how far a plant strays from its slot, as a share of a slot, so there are no rows
export const MAP_PAPER_SPREAD = 0.014;           // how far a plant's first ink (its sky) spreads past its second, as a share of its size
export const MAP_NEAR = 0.9;                     // every plant has a neighbour within this share of a slot, so none stands off alone
/* The ground of the map is a garden (11 December 2026): grainy drifts of flowers and dark foliage wherever the land is
   high enough, which is round every plant; the low land between stays black, with the topography lines on it. */
export const MAP_GROUND_CELL = 1.25;                // the ground is laid in grains this big, in map units
export const MAP_GROUND_TILE = 500;              // and made a square of this size at a time, as you wander
export const MAP_GARDEN_FROM = -0.06;             // the garden covers land higher than this (the plants stand on hills)
export const MAP_GARDEN_EDGE = 0.16;              // over this much height its edge thins out into grains
export const MAP_DRIFT_SCALE = 110;              // how big the drifts of flowers are
export const MAP_DRIFT_FROM = 0.5;              // more of the garden is flowers as this falls (-1 to 1)
export const MAP_DRIFT_NEAR = 190;               // within this far of a plant, the flowers are in that plant's colour
export const MAP_FLOWERS = ["#f2ecdd", "#f2ecdd", "#f0d3df", "#ece3b0"];   // elsewhere they are one of these: pink, white, red, yellow, pale blue
export const MAP_FOLIAGE = ["#07130c", "#0b2013", "#123419", "#1b4d22", "#2c6e2b", "#4c8c34"];   // the greens under and between them, dark to light
export const MAP_FLOWER_GAPS = 0.5;             // how much foliage shows through a drift, in grains
export const MAP_BENCH_EVERY = 330;              // one bench may stand in each square of this size
export const MAP_BENCH_CHANCE = 0.4;             // and does in this share of them, where there is garden
export const MAP_BENCH_PX = 190;                 // a bench's width, in map units
export const MAP_BENCH_CLEAR = 120;              // no bench closer than this to the foot of a plant
export const MAP_BENCH_REACH = 1100;             // benches are looked for this far out from the plants
export const MAP_BENCH_INK = "#fff7ea";
export const MAP_DRIFT_PATCH = 500;               // away from the plants, each patch of about this size is flowers of one colour
export const MAP_MOUND_RISE = 0.7;                // a drift of flowers thickens from its rim to its middle over this much
export const MAP_MOUND_SHADE = 0;               // how far below a drift its shadow falls, in map units
export const MAP_STRAY_FLOWERS = 0.03;          // how many single flowers stray into the green
export const MAP_PLANT_SOFT = 3;                // how far a plant's edge thins out into the ground, in grains
export const MAP_PLANT_INK = 0.3;                // how many of a plant's grains are its ink and not its sky, where its print is densest
export const LEAF_LEAN = 0.3;                     // a falling leaf holds this share of the angle it will come to rest at, and only rocks a little about it
export const MAP_CLEARING = 140;                  // round each plant, this far out, the ground is dark green with no flowers
export const MAP_GARDEN_ZOOM_MIN = 0.5;           // you cannot step further back from the garden than this: from far off it is only noise

/* The wall's windows carry grain over ground and plant alike, as on the sheet of cut papers Lilith gave as a reference (11 December 2026). */
export const WALL_GRAIN_DARK = 0.16;              // how strong the dark specks are
export const WALL_GRAIN_LIGHT = 0.14;            // and the light ones
export const WALL_GRAIN_FREQ = 1.1;              // how fine: specks to a hundredth of a window's height

/* A grown plant's page is larger than the screen, and you scroll or drag to see the rest of it (Lilith, 11 December 2026). */
export const PLANT_SCROLL_ZOOM = 2;               // every photographed plant's page, in screens each way: a close view you look around in, as on the orchid page Lilith liked (it was 1.35 for full-grown plants only)
export const PLANT_SCROLL_MAX_PX = 12e6;         // the picture is never more than this many device pixels, so a large page stays quick
/* One plant on the map for every page kept (11 December 2026). */
export const MAP_PIECE_PX = 185;                  // how wide one of them stands, in map units, give or take a fifth
export const MAP_SCATTER = 215;                   // how far a person's plants spread from their spot, growing with how many there are
export const MAP_PIECES_MAX = 5;                  // at most this many a person, the newest
export const PLANT_SCROLL_LABEL_PX = 280;         // on a page that scrolls, each side keeps this much room for label words

/* The windows page has two views (Lilith, 11 December 2026): a ring of large windows that turns, one at the front at a
   time, and the wall of small ones. */
export const WALL_VIEW_DEFAULT: "ring" | "wall" = "ring";   // which shows first; the choice is then kept in this browser
export const WALL_VIEW_STORE = "encounter:wall-view";
export const RING_WINDOW_VH = 0.58;              // the front window's height, as a share of the page's height
export const RING_WINDOW_VW = 0.6;               // and never wider than this share of its width
export const RING_GAP_PX = 26;                   // the gap between neighbouring windows on the ring, the same for every pair whatever their widths
export const RING_MIN_SLOTS = 9;                 // with few windows the ring still curves as if it held this many
export const RING_PERSPECTIVE_PX = 1500;         // how deep the ring looks: smaller is more dramatic
export const RING_DRIFT_PER_S = 0.07;            // left alone, the ring turns by this many windows a second
export const RING_IDLE_MS = 1600;                // how long after you stop scrolling it starts turning by itself again
export const RING_WHEEL_PX = 420;                // this much scrolling turns the ring by one window
export const RING_TILT_DEG = 5;                  // the ring is seen from a little above, so its far side shows over the near one
export const RING_BACK_DIM = 0.3;                // how bright a window at the very back is (1 at the front): depth reads as dark
export const RING_BACK_BLUR_PX = 2.5;            // and how soft
export const MAP_PLANT_FILL = 2.3;                // how thickly a plant's grains are laid where its print has ink: less lets more ground show through
export const WINDOW_LAST_WORDS = 9;               // under a window, the last kept thing's title is cut to this many words

/* Depth on a window (Lilith, 11 December 2026): the opening should read as cut into a wall, not as a vector shape.
   All in the window's own units, where it is 100 tall. */
export const WINDOW_EDGE_ROUGH = 0.6;            // how far the edge is pushed about by noise
export const WINDOW_EDGE_FREQ = 0.55;            // how fine that noise is
export const WINDOW_EDGE_SOFT = 0.22;            // how much the edge is feathered
/* An inner shadow was tried and removed the same day: Lilith did not want it. */
export const MAP_PLANT_LIGHT = 0.82;              // how bright a plant's grains are: above 0.5 they go toward white, below toward the green
export const MAP_MOSS_REACH = 340;                // the green gathers round each plant and is gone by this far from it
export const MAP_MOSS_COVER = 0.85;                // how thick it is right under a plant: 1 is solid, less lets the dark show through

/* Body text spells itself out when a page loads (Lilith, 11 December 2026, after josephines.world). */
export const TYPE_MS_PER_CHAR = 16;              // one letter every this many milliseconds
export const TYPE_STAGGER_MS = 70;               // each window's caption starts this much after the one before
export const TYPE_START_MS = 250;

/* The wall's rows (Lilith, 11 December 2026): every row the same overall width, gaps all the same. */
export const WALL_WIN_VW = 0.205;                // the wished window size, as a share of the wall's width
export const WALL_WIN_MIN_PX = 180;
export const WALL_WIN_MAX_PX = 440;
export const WALL_GAP_PX = 4;                    // between neighbours in a row
export const WALL_ROW_OVERFILL = 1.08;           // a row may take one more window if it would overflow by no more than this
export const WALL_LAST_ROW_STRETCH = 1.25;       // the last row is stretched to full width only if that enlarges it by less than this
export const MAP_SIT_REACH = 380;                 // sitting on a bench, the plants within this far of it show what they hold
/* The shape of the map (11 December 2026): a clearing in the middle, beds round it, sand paths between, one pond. */
export const MAP_BED_SIZE = 4;                    // how many people's plants grow together in one bed
export const MAP_BED_APART = 880;                 // how far the first bed is from the clearing; later ones are further out
export const MAP_BED_RING = 330;                  // within a bed, how far each person's plants are centred from its middle
export const MAP_CLEARING_R = 210;                // the clearing's size
export const MAP_PATH_WIDTH = 46;                 // how wide a path is, in map units
export const MAP_PATH_COVER = 0.65;                // how thickly its sand is laid
export const MAP_SAND = ["#857d68", "#756d58", "#918a76", "#655d4a"];   // dimmed (Lilith, 11 December 2026) so a path does not read as the same cream as a bench; it was "#e4d9bd", "#cdbf9d", "#f1e9d3", "#b3a686"
export const MAP_POND = { x: -430, y: -470, rx: 200, ry: 120 };
export const MAP_WATER = ["#1b3a8c", "#2a55b8", "#3f74d8", "#cfe0ff"];   // deep to shallow, then the glint
export const MAP_TRAIL_STORE = "encounter-map-trail";
export const MAP_TRAIL_MAX = 8;                   // footprints lead to this many of the plants you opened last
export const MAP_STEP_PX = 30;                    // from one footprint to the next

/* Lilith's own four links (src/places/starter.json). Off for everyone (her choice, 11 December 2026: "only mine"): a
   plant takes them in only when its garden page is opened once with ?starter=1 in the address. Her Chrome plant took
   them in while this was still on. Each link is taken in one time only, so opening the address again adds nothing. */
export const STARTER_LINKS = false;

/* The same page on different plants (Lilith, 11 December 2026). On the map a page has one spot, where everyone who kept
   from it grows together; on a plant, other people's passages from a branch's page hang from that branch. */
export const MAP_SHARED_OFF = 130;                // a shared page's spot is this far from the middle of its keepers, so it is clear of a bed's bench
export const MAP_SHARED_RING = 0.22;              // its keepers' plants stand this far from that spot, as a share of a plant's width
export const MAP_SHARED_NAMES = 3;                // a plant on the map names at most this many others who kept from its page, then says "and others"
export const PLANT_GRAFTS_MAX = 3;                // a branch shows at most this many other people's passages from its page
export const PLANT_GRAFT_GAP_PX = 5;              // the room between a branch's words and what hangs from them
export const PLANT_GRAFT_BLOB_PX = 26;            // how wide the other person's blob is beside their words
export const MAP_BENCH_SPACE = 190;                // no plant stands closer to a bench than this
export const MAP_PIECE_APART = 0.8;               // two plants on the map never stand closer than this share of a plant's width
export const MAP_APART_ROUNDS = 24;                // how many times they are asked to step apart; more settles a crowded bed better

/* Submission (14 December 2026). The garden is also a public web page that anyone can try without the extension, and
   both link to the visual catalog. On the web the catalog sits next to the garden (catalog.html); the extension has no
   such neighbour, so it opens the published address. Change SITE_URL if the site is published somewhere else. */
export const SITE_URL = "https://yulilith.github.io/encounter/";
export const CATALOG_URL = SITE_URL + "catalog.html";
export const EXTENSION_URL = "https://github.com/yulilith/encounter#install-the-chrome-extension";

/* The visual catalog (catalog.html): a tab's jump to a far section cuts to this many screens short of it and glides the rest. */
export const SCROLL_GLIDE_SCREENS = 1.2;
