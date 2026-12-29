import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Easing, Platform } from 'react-native';

/** Durations, ms. One set for the whole app, so everything moves at the same pace. */
export const D = { pressIn: 90, pressOut: 180, micro: 140, enter: 220, exit: 160, screen: 240, back: 200, stagger: 25 };

/** `in` for things arriving (quick, then settling), `out` for things leaving. */
export const EASE = { in: Easing.bezier(0.2, 0.8, 0.2, 1), out: Easing.bezier(0.4, 0, 1, 1) };

/** `snap` for sheets, `pop` for small things with a little overshoot. */
export const SPRING = {
  snap: { stiffness: 420, damping: 30, mass: 1 },
  pop: { stiffness: 380, damping: 18, mass: 0.8 },
};

// Read once when the app loads, not per component: an entrance must know before it starts, not a moment after.
const media = Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduced = media?.matches ?? false;
const listeners = new Set<() => void>();
const set = (value: boolean) => {
  if (value === reduced) return;
  reduced = value;
  listeners.forEach((l) => l());
};
if (Platform.OS !== 'web') AccessibilityInfo.isReduceMotionEnabled().then(set, () => {});
if (Platform.OS !== 'web' || media) AccessibilityInfo.addEventListener('reduceMotionChanged', set);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const read = () => reduced;
/** The same, for what isn't a component. */
export const motionReduced = read;

/**
 * Follows the device's "reduce motion" setting everywhere we add delight.
 * Motion is a garnish in Purrventory, never a requirement for understanding
 * what changed on screen.
 */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, read, read);
}
