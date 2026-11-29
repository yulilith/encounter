/* Other walkers, live. While you are in the field, where you stand is shared through playhtml
   (https://playhtml.fun), and everyone else in the field appears as a faint figure.
   Nothing is saved: a walker disappears when they step back onto the page or close the tab.
   No names, no colours, no count of who is here. */
import { playhtml } from "playhtml";
import { PRESENCE_MIN_MOVE, PRESENCE_ON, PRESENCE_ROOM, PRESENCE_SEND_MS } from "../config";
import { wrapX, wrapY } from "../engine/math";
import { S } from "../engine/state";

const KEY = "walker";
type Shared = { x: number; y: number; f: number };
export type Other = { x: number; y: number; tx: number; ty: number; face: number; phase: number; heardAt: number };

/** Everyone else in the field right now, by playhtml's per-browser id. */
export const others = new Map<string, Other>();

type People = typeof playhtml.people;
let people: People | null = null;
let sent: Shared | null = null, sentAt = 0;

const isShared = (v: unknown): v is Shared =>
  !!v && typeof v === "object" && ["x", "y", "f"].every(k => Number.isFinite((v as Record<string, unknown>)[k]));

export async function startPresence() {
  if (!PRESENCE_ON || people) return;
  try {
    playhtml.init({ room: PRESENCE_ROOM, onError: () => { people = null; others.clear(); } });
    await playhtml.ready;
    people = playhtml.people;
    people.onChange(KEY, everyone => {
      const here = new Set<string>();
      for (const p of everyone) {
        const v = p.presence[KEY];
        if (p.isMe || !isShared(v)) continue;
        here.add(p.pid);
        const o = others.get(p.pid);
        if (o) { o.tx = v.x; o.ty = v.y; o.face = v.f < 0 ? -1 : 1; o.heardAt = performance.now(); }
        else others.set(p.pid, { x: v.x, y: v.y, tx: v.x, ty: v.y, face: v.f < 0 ? -1 : 1, phase: 0, heardAt: 0 });
      }
      for (const pid of others.keys()) if (!here.has(pid)) others.delete(pid);
    });
    addEventListener("pagehide", () => people?.setMyPresence(KEY, null));
  } catch (err) {
    console.warn("[presence] other walkers can't be reached right now", err);
    people = null;
  }
}

/** Called every frame. Shares where you are while you're in the field, and nothing once you leave. */
export function sharePresence(face: number) {
  if (!people) return;
  if (!S.mode) {
    if (sent) { people.setMyPresence(KEY, null); sent = null; }
    return;
  }
  const now = performance.now();
  if (now - sentAt < PRESENCE_SEND_MS) return;
  const x = Math.round(S.cam.x), y = Math.round(S.cam.y), f = face < 0 ? -1 : 1;
  if (sent && sent.f === f && Math.hypot(wrapX(x - sent.x), wrapY(y - sent.y)) < PRESENCE_MIN_MOVE) return;
  sent = { x, y, f }; sentAt = now;
  people.setMyPresence(KEY, sent);
}
