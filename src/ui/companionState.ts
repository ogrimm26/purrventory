import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';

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

const onAppState = (changed: () => void) => {
  const sub = AppState.addEventListener('change', changed);
  return () => sub.remove();
};
const inFront = () => AppState.currentState !== 'background';

/**
 * Whether anyone can see this screen: it is the focused one and the app is in front. Off it, every cat stands still.
 * It lets go a moment late, so a cat isn't frozen or reset while its screen is still sliding away.
 */
export function useOnStage() {
  const focused = useIsFocused();
  const seen = useSyncExternalStore(onAppState, inFront, () => true) && focused;
  const [lately, setLately] = useState(seen);
  useEffect(() => {
    const t = setTimeout(() => setLately(seen), seen ? 0 : 300);
    return () => clearTimeout(t);
  }, [seen]);
  return seen || lately;
}
