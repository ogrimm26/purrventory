import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import { beats, type Buzz } from './buzzRules';

/**
 * Vibration in the phone apps (browsers: buzz.web.ts). The everyday ones are the phone's own, tuned to its motor; the
 * rest is our pattern, on an iPhone knock by knock.
 */
export const canBuzz = () => true;

const { ImpactFeedbackStyle: Impact, NotificationFeedbackType: Note, AndroidHaptics: Own } = Haptics;
const ANDROID: Partial<Record<Buzz, () => Promise<void>>> = {
  tick: () => Haptics.performAndroidHapticsAsync(Own.Clock_Tick),
  tap: () => Haptics.performAndroidHapticsAsync(Own.Virtual_Key),
  open: () => Haptics.performAndroidHapticsAsync(Own.Context_Click),
};
const IPHONE: Partial<Record<Buzz, () => Promise<void>>> = {
  tick: () => Haptics.selectionAsync(),
  tap: () => Haptics.impactAsync(Impact.Light),
  open: () => Haptics.impactAsync(Impact.Soft),
  save: () => Haptics.notificationAsync(Note.Success),
  error: () => Haptics.notificationAsync(Note.Error),
};
const nothing = () => {};
let knocks: ReturnType<typeof setTimeout>[] = [];

export function vibrate(buzz: Buzz, pattern: number[]) {
  try {
    still();
    const own = (Platform.OS === 'ios' ? IPHONE : ANDROID)[buzz];
    if (own) return void own().catch(nothing);
    if (Platform.OS !== 'ios') return Vibration.vibrate([0, ...pattern]); // Android's patterns start with a wait
    const kind = (ms: number) => (buzz === 'purr' ? Impact.Soft : ms > 50 ? Impact.Heavy : ms > 35 ? Impact.Medium : Impact.Light);
    knocks = beats(pattern).map(({ at, ms }) => setTimeout(() => Haptics.impactAsync(kind(ms)).catch(nothing), at));
  } catch {
    /* a buzz is a nicety */
  }
}

/** Stops at once (the switch in Settings, or the next buzz). */
export function still() {
  knocks.forEach(clearTimeout);
  knocks = [];
  if (Platform.OS === 'android') Vibration.cancel();
}
