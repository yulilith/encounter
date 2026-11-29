/* Every tuning number lives here. Values are the ones in reference/encounter-space.html
   unless a comment says otherwise. Distances are world units, rates are per second. */

/* ---------- World ---------- */
export const WORLD_W = 9400;
export const WORLD_H = 7600;
/** SPEC section 11, still open: wrap around (true, as in the reference) or soft edges (false). */
export const WORLD_WRAPS = true;

/* ---------- Placement (milestone 2 replaces the lane clamp and the hand-placed crossings) ---------- */
export const JITTER_ANGLE = 2.39996; // golden angle, so the jitter is the same for everyone
export const JITTER_BETWEEN = 120; // a thing on two or more strands
export const JITTER_ALONE = 620; // a thing on one strand
export const RELAX_PASSES = 220;
export const RELAX_W = 760;
export const RELAX_H = 560;
export const LANE_CLAMP = { x0: 1000, x1: 4500, y0: -3500, y1: 3500 };

/* ---------- Enter and leave ---------- */
export const ZOOM_OUT = 0.5;
export const ZOOM_OUT_NARROW = 0.42;
export const NARROW_WIDTH = 720;
export const PAGE_SCALE_OUT = 0.72;
export const PAGE_RADIUS_OUT = 46;
export const ENTER_RATE = 3.2;
export const ENTER_RATE_REDUCED = 30;
export const HOME_RATE = 4.6; // how fast the camera returns to the page on leaving
export const CURSOR_RATE = 10;
export const LIVE_AT = 0.7; // how far into the transition before you can walk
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
export const FOCUS_NEAR: [number, number] = [300, 620];
export const FOCUS_RATE = 5;
export const CARD_BLUR = 46;
export const CARD_BLUR_POW = 1.2;
export const CARD_MIN_SCALE = 0.93;
export const CARD_MIN_OPACITY = 0.38;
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
export const KNOB_REACH = 46;
export const KNOB_SPRING = 210;
export const KNOB_DAMP = 15;
export const DROPS = [
  { k: 260, d: 22, leash: 26 },
  { k: 130, d: 15, leash: 34 },
  { k: 80, d: 11, leash: 34 },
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
/** Colour with no strand under it: x, y, r, g, b, radius. */
export const LOOSE_BLOBS: [number, number, number, number, number, number][] = [
  [-1500, -200, 255, 170, 90, 1150], [-2600, 320, 255, 160, 195, 1250], [-3800, -300, 255, 214, 100, 1250],
  [-2400, -2600, 255, 196, 150, 1250], [-2600, 2500, 255, 186, 120, 1250],
];
/** Tint of the glow ahead of you and of your wake, by heading. A leftover of the reference's
    left/right lanes, kept untouched for milestone 1; to settle when lanes go in milestone 2. */
export const HEADING_TINTS: { d: [number, number]; c: [number, number, number] }[] = [
  { d: [-1, 0], c: [255, 176, 110] },
  { d: [1, 0], c: [122, 232, 80] },
];
export const BLOOM_RADIUS = 620;
export const TRACE_WARMTH_RADIUS = 480;

/* ---------- Small things ---------- */
export const TOAST_MS = 3800;
export const TRACE_MAX_CHARS = 140;
