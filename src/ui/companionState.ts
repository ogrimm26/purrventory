import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Platform, type GestureResponderEvent } from 'react-native';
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

// ---- what the cats notice

/** What just became of some food (feedback.ts says so, wherever it happened). */
export type CatNews = 'finished' | 'discarded';
/** Told on another page, it is still news this long after: time enough to come back to the cat, ms. */
const FRESH = 2500;
let news: { what: CatNews; at: number } | null = null;
const hearers = new Set<() => void>();
export function tellCats(what: CatNews) {
  news = { what, at: Date.now() };
  hearers.forEach((h) => h());
}
/** `hear` each piece of news once: at once while `here`, or on coming back in time. */
export function useCatNews(here: boolean, hear: (what: CatNews) => void) {
  const latest = useRef(hear);
  useEffect(() => {
    latest.current = hear;
  });
  const heard = useRef<number | null>(null); // the time of the last piece it knows
  useEffect(() => {
    heard.current ??= Date.now(); // what happened before it was there is no news
    if (!here) return;
    const listen = () => {
      if (!news || news.at <= (heard.current ?? 0) || Date.now() - news.at > FRESH) return;
      heard.current = news.at;
      latest.current(news.what);
    };
    listen();
    hearers.add(listen);
    return () => {
      hearers.delete(listen);
    };
  }, [here]);
}

/** A finger (or mouse button) on the screen, in screen points. */
export interface Touch {
  kind: 'down' | 'move' | 'up';
  x: number;
  y: number;
}
type Feel = (t: Touch) => void;
const feelers = new Set<Feel>();
const felt = (kind: Touch['kind'], x: number, y: number) => feelers.forEach((f) => f({ kind, x, y }));

let down = false;
// capture, so it comes first: before a button's own press, and even where something stops the event on its way
const onPointer = (e: PointerEvent) => {
  if (e.type === 'pointermove' && !down) return;
  if (e.type === 'pointerdown') down = true;
  else if (e.type !== 'pointermove') down = false;
  felt(e.type === 'pointerdown' ? 'down' : e.type === 'pointermove' ? 'move' : 'up', e.clientX, e.clientY);
};
const POINTER = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;

/** Follow every touch on the screen (in a browser), for as long as a cat is there to notice. */
export function onTouch(feel: Feel): () => void {
  if (Platform.OS === 'web' && !feelers.size) POINTER.forEach((n) => document.addEventListener(n, onPointer, { capture: true, passive: true }));
  feelers.add(feel);
  return () => {
    feelers.delete(feel);
    if (Platform.OS === 'web' && !feelers.size) POINTER.forEach((n) => document.removeEventListener(n, onPointer, { capture: true }));
  };
}
/** On phones there is no document to listen to: the cat's own button passes its presses on. */
export const feltPress = (kind: 'down' | 'up', e: GestureResponderEvent) => {
  if (Platform.OS !== 'web') felt(kind, e.nativeEvent.pageX, e.nativeEvent.pageY);
};
