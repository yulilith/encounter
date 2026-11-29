/* What other walkers left. The reference kept this in a database that only exists inside Claude.
   Until Supabase arrives in milestone 4 this is an empty store that cannot be written to,
   so the "leave a line" box and the "lines other walkers left" list stay hidden. */

export type Trace = { item: string; text: string; at: number };

export const shared = {
  traces: [] as Trace[],
  walks: [] as [number, number][][],
  canWrite: false,
};

export const tracesFor = (item: string) => shared.traces.filter(t => t.item === item);

export async function leaveTrace(_item: string, _text: string): Promise<boolean> {
  return false;
}

export function ago(t: number): string {
  const s = (Date.now() - t) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return Math.round(s / 60) + " minutes ago";
  if (s < 86400) return Math.round(s / 3600) + " hours ago";
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : d + " days ago";
}
