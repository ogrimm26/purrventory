import type { Buzz } from './buzzRules';

/**
 * Vibration in a browser: Chrome and Samsung Internet on Android. Firefox has none, nor do iPhone browsers (since iOS
 * 26.5 not even by the hidden-switch trick expo-haptics uses), and a computer has the function but no motor.
 */
export const canBuzz = (): boolean => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function vibrate(_: Buzz, pattern: number[]) {
  try {
    // before the first touch the browser refuses, and says so in the console
    const touched = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true;
    if (canBuzz() && touched && document.visibilityState !== 'hidden') navigator.vibrate(pattern);
  } catch {
    /* a buzz is a nicety */
  }
}

/** Stops at once (the switch in Settings). */
export function still() {
  try {
    if (canBuzz()) navigator.vibrate(0);
  } catch {
    /* nothing was moving */
  }
}
