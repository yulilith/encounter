/* Your wall: the plants you have added to it. This is the only sense of "friend" there is. It is a list of plant ids kept
   in this browser, never sent anywhere, and the other person is not told. Nothing is counted. */
import { useSyncExternalStore } from "react";
import { FRIENDS_STORE } from "../config";
import seeds from "./seeds.json";

/* Until you change your wall for the first time, the sample plants hang on it, so it is not bare. Each can be taken down
   like anyone else's. */
let ids: string[] = (seeds as { id: string }[]).map(s => s.id);
try { const raw = JSON.parse(localStorage.getItem(FRIENDS_STORE) ?? "null"); if (Array.isArray(raw)) ids = raw.filter(v => typeof v === "string").slice(0, 400); } catch { /* the samples */ }
let version = 0;
const listeners = new Set<() => void>();
/* Another tab changed the wall. */
addEventListener("storage", e => {
  if (e.key !== FRIENDS_STORE) return;
  try { const raw = JSON.parse(e.newValue ?? "[]"); ids = Array.isArray(raw) ? raw.filter(v => typeof v === "string") : []; } catch { ids = []; }
  version++; listeners.forEach(f => f());
});

export const useFriends = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f); }; }, () => version);
export const isFriend = (id: string) => ids.includes(id);
export function setFriend(id: string, on: boolean) {
  ids = on ? [...ids.filter(v => v !== id), id] : ids.filter(v => v !== id);
  try { localStorage.setItem(FRIENDS_STORE, JSON.stringify(ids)); } catch { /* it lasts until the tab closes */ }
  version++; listeners.forEach(f => f());
}
