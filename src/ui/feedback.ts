import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * One place for "juice": sounds (original, synthesised by scripts/make_sfx.py)
 * and haptics, both switchable in settings. Every call is fire-and-forget and
 * never throws.
 */

const SOURCES = {
  tap: require('../../assets/sfx/tap.wav'),
  tick: require('../../assets/sfx/tick.wav'),
  pop: require('../../assets/sfx/pop.wav'),
  chime: require('../../assets/sfx/chime.wav'),
  sad: require('../../assets/sfx/sad.wav'),
  purr: require('../../assets/sfx/purr.wav'),
  mrrp: require('../../assets/sfx/mrrp.wav'),
  whoosh: require('../../assets/sfx/whoosh.wav'),
} as const;

export type Sfx = keyof typeof SOURCES;

const VOLUME: Record<Sfx, number> = { tap: 0.4, tick: 0.2, pop: 0.5, chime: 0.55, sad: 0.45, purr: 0.7, mrrp: 0.5, whoosh: 0.25 };

const prefs = { sound: true, haptics: true };
export function setFeedbackPrefs(p: { sound: boolean; haptics: boolean }) {
  prefs.sound = p.sound;
  prefs.haptics = p.haptics;
}

const players: Partial<Record<Sfx, AudioPlayer>> = {};
let audioReady = false;

function player(name: Sfx): AudioPlayer | null {
  try {
    if (!audioReady) {
      audioReady = true;
      // UI sounds respect the iPhone's silent switch and mix with the user's music.
      // Safari has its own word for the same thing, and expo-audio doesn't pass it on.
      const session = Platform.OS === 'web' ? (navigator as Navigator & { audioSession?: { type: string } }).audioSession : undefined;
      if (session) session.type = 'ambient';
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    }
    let p = players[name];
    if (!p) {
      p = createAudioPlayer(SOURCES[name]);
      players[name] = p;
    }
    return p;
  } catch {
    return null;
  }
}

export function sound(name: Sfx) {
  if (!prefs.sound) return;
  const p = player(name);
  if (!p) return;
  try {
    p.volume = VOLUME[name];
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    /* audio is a nicety */
  }
}

type Buzz = 'light' | 'medium' | 'heavy' | 'select' | 'success' | 'warning' | 'error';

export function haptic(kind: Buzz) {
  if (!prefs.haptics || Platform.OS === 'web') return;
  const done = (p: Promise<void>) => p.catch(() => {});
  switch (kind) {
    case 'select':
      return done(Haptics.selectionAsync());
    case 'success':
      return done(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    case 'warning':
      return done(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    case 'error':
      return done(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
    case 'heavy':
      return done(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
    case 'medium':
      return done(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    default:
      return done(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  }
}

/** Named moments, so screens say what happened rather than which buzz to use. */
export const fx = {
  tap: () => (haptic('light'), sound('tap')),
  select: () => (haptic('select'), sound('tick')),
  tick: () => (haptic('select'), sound('tick')),
  open: () => (haptic('light'), sound('whoosh')),
  added: () => (haptic('success'), sound('pop')),
  saved: () => (haptic('success'), sound('pop')),
  finished: () => (haptic('success'), sound('chime')),
  discarded: () => (haptic('warning'), sound('sad')),
  /** Petting: purring / leaning in purr, a head-bonk gets a trill, a slow blink is quiet. */
  pet: (how: 'purr' | 'lean' | 'bonk' | 'blink' = 'purr') => (haptic(how === 'blink' ? 'select' : 'light'), how === 'blink' ? undefined : sound(how === 'bonk' ? 'mrrp' : 'purr')),
  /** A cat in the UI notices you. */
  mrrp: () => (haptic('select'), sound('mrrp')),
  error: () => (haptic('error'), sound('tap')),
};
