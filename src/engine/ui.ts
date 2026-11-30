/* The few things React needs to know about: they change on events, never per frame. */
import { useSyncExternalStore } from "react";

export type Summary = {
  line: string;
  things: string[];
  /** What each thing was when you met it. Articles can change under a place after you leave. */
  kept: { title: string; src: string; link?: string }[];
  walk: [number, number][];
  met: [number, number][];
};

export type Ui = {
  mode: boolean;
  /** You are in your home space, not the field. */
  atHome: boolean;
  whisper: boolean;
  detail: string | null;
  traceOpen: boolean;
  toast: string;
  toastOn: boolean;
  summary: Summary | null;
  summaryOn: boolean;
};

let state: Ui = { mode: false, atHome: false, whisper: false, detail: null, traceOpen: false, toast: "", toastOn: false, summary: null, summaryOn: false };
const subs = new Set<() => void>();

export const ui = {
  get: () => state,
  set(patch: Partial<Ui>) {
    let changed = false;
    for (const key in patch) if (patch[key as keyof Ui] !== state[key as keyof Ui]) changed = true;
    if (!changed) return;
    state = { ...state, ...patch };
    subs.forEach(f => f());
  },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

export const useUi = () => useSyncExternalStore(ui.subscribe, ui.get);
