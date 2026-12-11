/* One tick of the walk: movement, heading, meeting, and what comes into focus. Ported from the reference. */
import {
  BLOOM_RATE, CLICK_FOCUS, MINIMAP_ARRIVE, MINIMAP_TRAVEL_RATE, CURSOR_OPEN_RATE, MEET_HOLDS, MEET_LEAVE, VIEW_EASE, VIEW_WIDEST, SHOW_WAKE, BLUR_STEP, CARD_BLUR, CARD_BLUR_POW, CARD_MIN_OPACITY, CARD_MIN_SCALE, COAST_MS, COAST_RATIO, CURSOR_RATE,
  ENTER_RATE, ENTER_RATE_REDUCED, FLOW_LAG, FOCUS_AHEAD_DIST, FOCUS_AHEAD_DOT, FOCUS_NEAR, FOCUS_RATE, FULL_FLOW,
  HEAD_AT, HEAD_FADE, HEAD_RISE, HEAD_TURN, HOLD_FULL, HOLD_GAP, HOLD_LIMIT, HOLD_MAX, HOLD_MIN,
  HOLD_MIN_DIST, HOLD_MIN_EVENTS, HOME_RATE, KEY_SPEED, KNOB_DAMP, KNOB_FACTOR, KNOB_REACH, KNOB_SPRING, LIVE_AT,
  MEET_AT, MEET_MIN_FLOW, MEET_PUSH, MEET_RADIUS, MEET_REST, MEET_SETTLE, MEET_SKIP_CLEAR, MEET_TIMEOUT_MS,
  MEET_TURN_DOT, SWIPE_DECAY, SWIPE_REST_MS, VIEW_MARGIN, WAKE_LIFE, WAKE_STEP, WALK_SAVE_POINTS, WALK_STEP, WHEEL_TAKE,
  STEER_BY_CURSOR, STEER_CURVE, STEER_DEAD, STEER_FULL, STEER_MAX_SPEED, STEER_MET_SPEED,
  PAGE_FAR_SCALE, PAGE_MEET_RADIUS, PAGE_RADIUS_OUT, PAGE_REVEAL_MAX_MS, PAGE_SCALE_OUT, PAGES_LOAD_AHEAD, PAGES_LOADING_AT_ONCE, REST_AT,
  DEPTH_BLUR, DEPTH_COMMIT, DEPTH_DIM, DEPTH_EXTEND_AHEAD, DEPTH_EXTEND_LEAN, DEPTH_HERE, DEPTH_IDLE_MS, DEPTH_LEAVE_FADE, DEPTH_LOAD_AHEAD,
  DEPTH_OVER, DEPTH_ROAM, DEPTH_SETTLED, DEPTH_SHOW_IN, DEPTH_SHOW_OUT, DEPTH_SNAP,
} from "../config";
import { arm, meet, release, saveMyWalk } from "./actions";
import { KEYMAP } from "./input";
import { clamp, mix, smooth, wrapX, wrapY } from "./math";
import { type Card, CARDS, cell, depthScale, layered, pathEndReach, reduce, S } from "./state";
import { nearing } from "../directions/store";
import { tintAt } from "./tint";
import { activeEl, host } from "../host";
import { snapshot } from "./kept";
import { ui } from "./ui";
import { HS } from "../homespace/state";
import { overKept, stepHome, travelHome } from "../homespace/step";

function stepStick(dt: number, ux: number, uy: number) {
  const { knob, drops, ptr } = S;
  const shown = Math.pow(S.jt, 0.62) * KNOB_REACH * KNOB_FACTOR;
  const steps = Math.max(1, Math.ceil(dt / 0.012)), h = dt / steps;
  for (let s = 0; s < steps; s++) {
    knob.vx += ((ux * shown - knob.x) * KNOB_SPRING - knob.vx * KNOB_DAMP) * h;
    knob.vy += ((uy * shown - knob.y) * KNOB_SPRING - knob.vy * KNOB_DAMP) * h;
    knob.x += knob.vx * h; knob.y += knob.vy * h;
    drops.forEach((n, i) => {
      const tx = i ? drops[i - 1].x : ptr.x, ty = i ? drops[i - 1].y : ptr.y;
      n.vx += ((tx - n.x) * n.k - n.vx * n.d) * h; n.vy += ((ty - n.y) * n.k - n.vy * n.d) * h;
      n.x += n.vx * h; n.y += n.vy * h;
      const ox = n.x - tx, oy = n.y - ty, od = Math.hypot(ox, oy);
      if (od > n.leash) { n.x = tx + ox / od * n.leash; n.y = ty + oy / od * n.leash; }
    });
  }
  S.stickT = Math.min(1, Math.hypot(knob.x, knob.y) / KNOB_REACH);
}

/* Layers: two fingers carry you in depth. When they stop you settle on a layer: the next one if you went far enough, otherwise back.
   Only while you are between layers do the others show. */
function stepDepth(dt: number, now: number) {
  if (!S.mode || S.into) {
    if (!S.mode) S.depth -= S.depth * (1 - Math.exp(-dt * HOME_RATE));
    S.depthShow *= Math.exp(-dt * DEPTH_SHOW_OUT);
    return;
  }
  let deepest = 0;
  for (const c of CARDS) if (c.dir && (!c.empty || c.waiting) && (c.step ?? 0) > deepest) deepest = c.step!;
  S.depth = clamp(S.depth, -DEPTH_OVER, deepest + DEPTH_OVER);
  const scrolling = now - S.depthAt < DEPTH_IDLE_MS;
  const base = Math.floor(S.depth), frac = S.depth - base;
  const target = clamp(S.depthDir > 0 ? (frac > DEPTH_COMMIT ? base + 1 : base) : (frac < 1 - DEPTH_COMMIT ? base : base + 1), 0, deepest);
  if (!scrolling) S.depth += (target - S.depth) * (1 - Math.exp(-dt * DEPTH_SNAP));
  const between = scrolling || Math.abs(target - S.depth) > DEPTH_SETTLED;
  S.depthShow += ((between ? 1 : 0) - S.depthShow) * (1 - Math.exp(-dt * (between ? DEPTH_SHOW_IN : DEPTH_SHOW_OUT)));
}

/* The frames that are loading now. Real pages are heavy, so only a few load at a time. */
const loading = new Set<HTMLIFrameElement>();

/** Starts loading a found page in its frame, if there is room. The page stays hidden until it has finished loading
    (or a few seconds have passed), and then fades in whole. */
function loadFrame(c: Card) {
  const frame = c.el.querySelector("iframe");
  if (!frame) return;
  const src = frame.dataset.src;
  if (!src) { c.loaded = true; return; }
  /* The frame on screen is still the one of the page that lay here before: wait until the interface has drawn the new one. */
  if (c.link && host.frameUrl && src !== host.frameUrl(c.link)) return;
  /* This frame already holds this page: stepping off the same page a second time must not load everything again. */
  if (frame.getAttribute("src") === src) { c.loaded = true; return; }
  for (const f of loading) if (!f.isConnected) loading.delete(f);
  if (loading.size >= PAGES_LOADING_AT_ONCE) return;
  c.loaded = true;
  frame.classList.remove("shown");
  const show = () => { clearTimeout(latest); loading.delete(frame); frame.classList.add("shown"); };
  const latest = window.setTimeout(show, PAGE_REVEAL_MAX_MS);
  frame.addEventListener("load", show, { once: true });
  loading.add(frame);
  frame.src = src;
}

/* How much of the field showed last tick, so cards are redrawn while it gives way to your home space. */
let lastFieldK = 1;

export function step(dt: number) {
  const { cam, flow, wheel, head, stroke, keys } = S;
  const mode = S.mode;
  const into = S.into;
  S.k += ((mode && !into ? 1 : 0) - S.k) * (1 - Math.exp(-dt * (reduce ? ENTER_RATE_REDUCED : ENTER_RATE)));
  S.stickK += ((mode ? 1 : 0) - S.stickK) * (1 - Math.exp(-dt * CURSOR_RATE));
  const clockMs = performance.now();
  if (!mode && S.lateral && clockMs - S.lateralAt > SWIPE_REST_MS) S.lateral *= Math.exp(-dt * SWIPE_DECAY);
  const k = S.k;

  const live = mode && k > LIVE_AT && !into;
  /* Your home space: while you are there the field waits, faded out, and the same steering walks you around your space. */
  stepHome(dt);
  const atHome = HS.on, afield = mode && !atHome, fieldK = 1 - HS.k;
  const inLayers = layered();
  if (inLayers) stepDepth(dt, clockMs);
  /* Entering a page in the field: the view closes in on it until it fills the screen, and then the tab goes there. */
  if (into) {
    const f = 1 - Math.exp(-dt * MEET_SETTLE * 2);
    cam.x += (into.x - cam.x) * f; cam.y += (into.y - cam.y) * f;
    if (k < REST_AT && !S.gone && into.link) {
      S.gone = true;
      const link = into.link, go = () => location.assign(link);
      /* The world is kept first, so that stepping off the page you are entering brings you back into it. */
      (host.keep?.(snapshot(into)) ?? Promise.resolve()).then(go, go);
    }
  }
  /* Arrow keys and WASD walk too. */
  if (live && keys.size) {
    let kx = 0, ky = 0;
    for (const kk of keys) if (KEYMAP[kk]) { kx += KEYMAP[kk][0]; ky += KEYMAP[kk][1]; }
    const n = Math.hypot(kx, ky);
    if (n) { wheel.x += kx / n * KEY_SPEED * dt; wheel.y += ky / n * KEY_SPEED * dt; S.hold = null; S.goTo = null; arm(); }
  }
  /* Just after stepping off, the cursor is wherever it was left, and it does not steer. It starts to once it has moved and come
     onto the page you started from, which lies in the middle of the screen: from there every way out is a choice.
     Walking some other way first (the keys, the map) is a choice too. */
  if (!S.armed && live && (S.goTo || (S.ptrFresh
    && Math.max(Math.abs(S.ptr.x - S.W / 2) / (S.W / 2), Math.abs(S.ptr.y - S.H / 2) / (S.H / 2)) < S.ZmBase * PAGE_SCALE_OUT))) arm();
  /* The cursor steers: which way it lies from the middle of the screen is the way you go, and how far is how fast. */
  if (STEER_BY_CURSOR && live && S.armed && S.ptrSeen && !S.overUi && !HS.drag && !ui.get().detail && !ui.get().guide && !S.keys.size && activeEl()?.tagName !== "INPUT") {
    const px = S.ptr.x - S.W / 2, py = S.ptr.y - S.H / 2, far = Math.hypot(px, py);
    /* Measured against the edge in that direction, so the corners are no faster than the sides. */
    const edge = far > 1 ? Math.min(S.W / 2 / Math.max(Math.abs(px) / far, 1e-6), S.H / 2 / Math.max(Math.abs(py) / far, 1e-6)) : 1;
    const ask = Math.pow(smooth(STEER_DEAD, STEER_FULL, far / edge), STEER_CURVE);
    /* Something you met holds you until you clearly head off again. */
    if (ask > 0 && !(MEET_HOLDS && S.met && ask < STEER_MET_SPEED)) { wheel.x += px / far * ask * STEER_MAX_SPEED * dt; wheel.y += py / far * ask * STEER_MAX_SPEED * dt; S.goTo = null; } // steering yourself takes over from the map
  }
  const take = 1 - Math.exp(-dt * WHEEL_TAKE);
  let rx = live ? wheel.x * take : 0, ry = live ? wheel.y * take : 0;
  wheel.x = live ? wheel.x - rx : 0; wheel.y = live ? wheel.y - ry : 0;

  /* Hold to keep walking: a deliberate stroke that ends with your fingers still down carries on. */
  if (live && !stroke.done && clockMs - stroke.last > HOLD_GAP) {
    stroke.done = true;
    const coasting = stroke.last - stroke.peakAt > COAST_MS && stroke.peak > COAST_RATIO * stroke.lastMag;
    const dist = Math.hypot(stroke.x, stroke.y);
    if (!S.met && !stroke.lifted && !coasting && stroke.n >= HOLD_MIN_EVENTS && dist > HOLD_MIN_DIST) {
      S.hold = { x: stroke.x / dist, y: stroke.y / dist, speed: mix(HOLD_MIN, HOLD_MAX, Math.min(1, dist / HOLD_FULL)), at: clockMs };
    }
  }
  if (S.hold && clockMs - S.hold.at > HOLD_LIMIT) S.hold = null;
  if (S.hold && live && !S.met) { rx += S.hold.x * S.hold.speed * dt; ry += S.hold.y * S.hold.speed * dt; }

  const lag = Math.min(1, dt * FLOW_LAG);
  flow.x += (rx / Math.max(dt, 0.001) - flow.x) * lag; flow.y += (ry / Math.max(dt, 0.001) - flow.y) * lag;
  const fl = Math.hypot(flow.x, flow.y);
  S.jt = Math.min(1, fl / FULL_FLOW);
  const jt = S.jt;
  const ux = fl > 0.5 ? flow.x / fl : 0, uy = fl > 0.5 ? flow.y / fl : 0;
  stepStick(dt, ux, uy);

  if (jt > HEAD_AT && k > LIVE_AT) {
    head.x += (ux - head.x) * Math.min(1, dt * HEAD_TURN); head.y += (uy - head.y) * Math.min(1, dt * HEAD_TURN);
    const h = Math.hypot(head.x, head.y) || 1; head.x /= h; head.y /= h;
    S.headK += (1 - S.headK) * Math.min(1, dt * HEAD_RISE);
    if (!S.moved) { S.moved = true; ui.set({ whisper: false }); }
  } else S.headK *= Math.exp(-dt * HEAD_FADE);

  /* Travel */
  /* A click on the minimap carries you to that spot, quickly at first and gently at the end. */
  if (S.goTo && (!live || atHome)) S.goTo = null;
  if (S.goTo) {
    const f = 1 - Math.exp(-dt * MINIMAP_TRAVEL_RATE);
    cam.x += (S.goTo.x - cam.x) * f; cam.y += (S.goTo.y - cam.y) * f;
    if (Math.hypot(S.goTo.x - cam.x, S.goTo.y - cam.y) < MINIMAP_ARRIVE) S.goTo = null;
  }
  if (live && atHome) travelHome(rx, ry);
  else if (live) {
    const met = S.met;
    if (met && !MEET_HOLDS) {
      /* Not held: you keep walking, and the page lets go once you have left it behind. */
      cam.x += rx; cam.y += ry;
      if (!ui.get().detail && Math.hypot(wrapX(met.x - cam.x), wrapY(met.y - cam.y)) > (met.dir ? PAGE_MEET_RADIUS : MEET_RADIUS) * MEET_LEAVE) release();
    } else if (met) {
      const dx = wrapX(met.x - cam.x), dy = wrapY(met.y - cam.y);
      cam.x += dx * (1 - Math.exp(-dt * MEET_SETTLE)); cam.y += dy * (1 - Math.exp(-dt * MEET_SETTLE));
      if (jt < MEET_REST) S.relaxed = true;
      const typingTrace = activeEl()?.id === "traceIn";
      const turned = jt > MEET_PUSH && ux * S.metDir.x + uy * S.metDir.y < MEET_TURN_DOT;
      const pushedAgain = S.relaxed && jt > MEET_PUSH;
      const timedOut = !typingTrace && !ui.get().detail && clockMs - S.metAt > MEET_TIMEOUT_MS;
      if (turned || pushedAgain || timedOut) release();
    } else { cam.x += rx; cam.y += ry; }
    /* In layers there is nothing further out sideways than one step, so you can't walk off into empty ground. */
    if (inLayers) { const [cx, cy] = cell(); cam.x = clamp(cam.x, -cx * DEPTH_ROAM, cx * DEPTH_ROAM); cam.y = clamp(cam.y, -cy * DEPTH_ROAM, cy * DEPTH_ROAM); }
    const last = S.myWalk[S.myWalk.length - 1];
    if (Math.hypot(cam.x - last[0], cam.y - last[1]) > WALK_STEP) {
      S.myWalk.push([cam.x, cam.y]);
      if (S.myWalk.length - S.walkSaved > WALK_SAVE_POINTS) saveMyWalk(); // a long walk is saved in pieces
    }
  }
  if (!mode) {
    const f = 1 - Math.exp(-dt * (reduce ? ENTER_RATE_REDUCED : HOME_RATE));
    cam.x -= cam.x * f; cam.y -= cam.y * f;
    if (k < 0.02) S.wake = [];
  }

  /* Only the direction you choose comes clear */
  /* Zooming out: the view eases to where two fingers or a pinch last put it. */
  S.view += (S.viewTo - S.view) * (1 - Math.exp(-dt * VIEW_EASE)); S.Zm = S.ZmBase * S.view;
  const wide = (1 - S.view) / (1 - VIEW_WIDEST);
  const z = mix(1, S.Zm, k), vw = S.W / z / 2 + VIEW_MARGIN, vh = S.H / z / 2 + VIEW_MARGIN;
  const endReach = pathEndReach(), leanReach = Math.min(...cell()) * DEPTH_EXTEND_LEAN;
  let over: Card | null = null, next: Card | null = null, nextD = Infinity;
  for (const c of CARDS) {
    /* A place added while walking has no element until the interface has drawn it. */
    if (!c.el) { const el = host.root.querySelector<HTMLElement>(`[data-card="${c.id}"]`); if (!el) continue; c.el = el; }
    const dx = wrapX(c.x - cam.x), dy = wrapY(c.y - cam.y), d = Math.hypot(dx, dy);
    /* Coming up to a page on a path: if it is the last one there, the path is carried on. */
    /* In layers: how many layers away this page is, how big that makes it, and how much of it shows. */
    let away = 0, far = 1, shows = 1;
    if (inLayers && c.dir) {
      away = (c.step ?? 0) - S.depth; far = depthScale(away);
      const here = clamp(1 - Math.abs(away) / DEPTH_HERE, 0, 1);
      const calm = away <= 0 ? clamp(1 + away / DEPTH_LEAVE_FADE, 0, 1) : Math.pow(DEPTH_DIM, away);
      shows = mix(here, calm, S.depthShow);
    }
    const onMyLayer = !inLayers || !c.dir || Math.abs(away) < 0.3;
    if (afield && c.dir && !c.empty && (inLayers ? d < leanReach && away > -0.5 && away <= DEPTH_EXTEND_AHEAD : d < endReach)) nearing(c);
    /* A found page loads before you reach it, wherever it is. The nearest one still waiting is started after this loop. */
    if (PAGES_LOAD_AHEAD && c.dir && !c.empty && !c.loaded && d < nextD) { next = c; nextD = d; }
    const sx = cam.x + dx, sy = cam.y + dy;
    /* An article's place with nothing in it, and nothing on its way, is not there at all. */
    const vis = (k > 0.03 || c === into) && fieldK > 0.02 && Math.abs(dx) < vw && Math.abs(dy) < vh && !(c.empty && !c.waiting && !c.note) && (shows > 0.02 || c === into);
    if (vis !== c.vis) { c.vis = vis; c.el.style.visibility = vis ? "visible" : "hidden"; }
    if (d > MEET_SKIP_CLEAR) c.skip = false;
    if (!vis) { c.r = 0; continue; }
    const a = d > 1 ? (dx * head.x + dy * head.y) / d : 1;
    const along = smooth(FOCUS_AHEAD_DOT[0], FOCUS_AHEAD_DOT[1], a) * S.headK * (1 - smooth(FOCUS_AHEAD_DIST[0], FOCUS_AHEAD_DIST[1], d));
    /* What is near the middle of the screen comes clear, and so does what is under the cursor you steer with. */
    const dp = STEER_BY_CURSOR && S.ptrSeen ? Math.hypot(dx * far - (S.ptr.x - S.W / 2) / z, dy * far - (S.ptr.y - S.H / 2) / z) : d;
    const near = 1 - smooth(FOCUS_NEAR[0], FOCUS_NEAR[1], Math.min(d, dp));
    /* The page the cursor is on, once it is clear enough to enter with a click. */
    if (afield && !into && c.dir && !c.empty && c.link && S.ptrSeen && !S.overUi && (c === S.met || c.r >= CLICK_FOCUS)
      && Math.abs(dx * far - (S.ptr.x - S.W / 2) / z) < S.W * PAGE_SCALE_OUT * far / 2 && Math.abs(dy * far - (S.ptr.y - S.H / 2) / z) < S.H * PAGE_SCALE_OUT * far / 2) over = c;
    /* Zoomed out to see the whole picture, everything comes clear. */
    c.r += (Math.max(along, near, wide) - c.r) * Math.min(1, dt * FOCUS_RATE);
    /* You meet a thing when you come within reach of it while moving. */
    if (afield && !into && !S.met && !c.skip && !c.empty && onMyLayer && k > MEET_AT && d < (c.dir ? PAGE_MEET_RADIUS : MEET_RADIUS) && fl > MEET_MIN_FLOW) meet(c, ux, uy);
    /* A real page: the same size as the page you stepped off. Its frame is only loaded once it comes into view. */
    if (c.dir) {
      if (!PAGES_LOAD_AHEAD && !c.empty && !c.loaded && away < DEPTH_LOAD_AHEAD && d < nextD) { next = c; nextD = d; }
      /* A page you are entering comes out of its layer as it grows. */
      const mine = c === into, lens = mine ? mix(1, far, k) : far;
      const scale = (mine ? mix(1, PAGE_SCALE_OUT, k) : PAGE_SCALE_OUT * mix(PAGE_FAR_SCALE, 1, c.r)) * lens;
      const px = cam.x + dx * lens, py = cam.y + dy * lens;
      const blur = Math.pow(1 - c.r, CARD_BLUR_POW) * CARD_BLUR / PAGE_SCALE_OUT + Math.max(0, away) * DEPTH_BLUR / (PAGE_SCALE_OUT * S.Zm * far);
      c.sx = px; c.sy = py; c.lastR = c.r;
      c.el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${scale.toFixed(4)})`;
      c.el.style.opacity = mine ? "1" : String(mix(CARD_MIN_OPACITY, 1, c.r) * smooth(0.05, 0.5, k) * shows * fieldK);
      /* Blur changes in whole steps: a live page is drawn again every time its blur changes, which is what made walking stutter. */
      const soft = mine || blur < BLUR_STEP / 2 ? "none" : `blur(${Math.round(blur / BLUR_STEP) * BLUR_STEP}px)`;
      if (soft !== c.soft) { c.soft = soft; c.el.style.filter = soft; }
      c.el.style.borderRadius = (mine ? PAGE_RADIUS_OUT * k : PAGE_RADIUS_OUT) + "px";
      /* Nearer layers lie over deeper ones. */
      c.el.style.zIndex = mine ? (inLayers ? "1000" : "3") : inLayers ? String(Math.max(1, 500 - (c.step ?? 0))) : "";
      continue;
    }
    if (Math.abs(sx - c.sx) > 0.4 || Math.abs(sy - c.sy) > 0.4 || Math.abs(c.r - c.lastR) > 0.006 || fieldK !== lastFieldK) {
      c.sx = sx; c.sy = sy; c.lastR = c.r;
      c.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(${mix(CARD_MIN_SCALE, 1, c.r)})`;
      c.el.style.opacity = String(mix(CARD_MIN_OPACITY, 1, c.r) * smooth(0.05, 0.5, k) * fieldK);
      c.el.style.filter = c.r > 0.985 ? "none" : `blur(${(Math.pow(1 - c.r, CARD_BLUR_POW) * CARD_BLUR).toFixed(1)}px)`;
    }
  }

  lastFieldK = fieldK;
  if (next) loadFrame(next);
  /* The cursor opens up over a page you can enter, and that page shows its caption. */
  if (over !== S.over) { S.over?.el?.classList.remove("near"); over?.el?.classList.add("near"); S.over = over; }
  S.overK += ((over || overKept() ? 1 : 0) - S.overK) * (1 - Math.exp(-dt * CURSOR_OPEN_RATE));

  /* The warm wake you leave in the colour field */
  const clock = clockMs / 1000;
  S.wake = S.wake.filter(p => clock - p.t < WAKE_LIFE);
  if (SHOW_WAKE && mode && k > LIVE_AT && Math.hypot(cam.x - S.lastStamp.x, cam.y - S.lastStamp.y) > WAKE_STEP) {
    S.wake.push({ x: cam.x, y: cam.y, t: clock, c: tintAt(cam.x, cam.y) });
    S.lastStamp.x = cam.x; S.lastStamp.y = cam.y;
  }
  for (const c of CARDS) c.bloom += ((c.seen ? 1 : 0) - c.bloom) * Math.min(1, dt * BLOOM_RATE);
}
