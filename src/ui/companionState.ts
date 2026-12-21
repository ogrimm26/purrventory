import { useEffect, useState } from 'react';

let sheets = 0;
/** Who is holding the cats back now (a scroll, a swipe, a text field): each holder counts once, however often it calls. */
const holders = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Keep decorative cats out of the way of a sheet or focused task. */
export function sheetOpen(open: boolean) {
  sheets = Math.max(0, sheets + (open ? 1 : -1));
  notify();
}

/**
 * Text entry, swipes and scrolls temporarily give the interface a quiet moment. `who` names the holder, so a
 * second release (a drag's end and then its momentum's end, or a gesture that ends without starting) can't
 * cancel another holder's quiet moment, as a shared counter could.
 */
export function companionInteraction(active: boolean, who = 'anonymous') {
  const had = holders.has(who);
  if (active) holders.add(who);
  else holders.delete(who);
  if (had !== active) notify();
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
  return sheets === 0 && holders.size === 0;
}
