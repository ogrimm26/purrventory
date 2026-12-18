import { useEffect, useState } from 'react';

let sheets = 0;
let interactions = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Keep decorative cats out of the way of a sheet or focused task. */
export function sheetOpen(open: boolean) {
  sheets = Math.max(0, sheets + (open ? 1 : -1));
  notify();
}

/** Text entry, swipes and scrolls temporarily give the interface a quiet moment. */
export function companionInteraction(active: boolean) {
  interactions = Math.max(0, interactions + (active ? 1 : -1));
  notify();
}

export function useCompanionStage() {
  const [, refresh] = useState(0);
  useEffect(() => {
    const listener = () => refresh((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return sheets === 0 && interactions === 0;
}
