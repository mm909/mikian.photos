/* TO THE LOG SCREEN, from anywhere (owner, 2026-12-16: in a live race, ← Back → Discard "landed me on a
   live view ... nobody on the water yet · 0 racing"). A race's Discard lands where any discarded row
   lands: the log screen (the + ), the PM5 still on. The race room says so here; App.tsx opens the log and
   RowScreen.tsx shuts its races page over it. */
const subs = new Set<() => void>();
export function toLog(): void {
  subs.forEach((f) => f());
}
export function onToLog(f: () => void): () => void {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
