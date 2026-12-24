import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { allow, play, setUp } from './player';
import { chooser, type Ask, type Sfx } from './soundRules';

/**
 * One place for "juice": sounds (original, synthesised by scripts/make_sfx.py, their loudness baked in) and haptics,
 * both switchable in settings. Every call is fire-and-forget and never throws.
 *
 * A sound only ever answers the person's own touch, one per action: where a tap also saves, throws out or undoes
 * something, that is what is heard and the button itself keeps quiet (sfx="none").
 */
const SOURCES: Record<Sfx, unknown> = {
  tap: require('../../assets/sfx/tap.wav'),
  tick: require('../../assets/sfx/tick.wav'),
  open: require('../../assets/sfx/open.wav'),
  save: require('../../assets/sfx/save.wav'),
  add: require('../../assets/sfx/add.wav'),
  basket: require('../../assets/sfx/basket.wav'),
  undo: require('../../assets/sfx/undo.wav'),
  error: require('../../assets/sfx/error.wav'),
  finish: require('../../assets/sfx/finish.wav'),
  toss: require('../../assets/sfx/toss.wav'),
  away: require('../../assets/sfx/away.wav'),
  mrrp1: require('../../assets/sfx/mrrp1.wav'),
  mrrp2: require('../../assets/sfx/mrrp2.wav'),
  mrrp3: require('../../assets/sfx/mrrp3.wav'),
  purr: require('../../assets/sfx/purr.wav'),
  meow: require('../../assets/sfx/meow.wav'),
  hello: require('../../assets/sfx/hello.wav'),
};
setUp(SOURCES);

const prefs = { sound: true, haptics: true };
export function setFeedbackPrefs(p: { sound: boolean; haptics: boolean }) {
  prefs.sound = p.sound;
  prefs.haptics = p.haptics;
  allow(p.sound);
}

const choose = chooser();
/** `coat`: whose voice, for a cat. */
function sound(ask: Ask, coat?: string | null) {
  if (!prefs.sound) return;
  const s = choose(ask, performance.now(), coat);
  if (s) play(s.name, s.rate);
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
  /** Felt, not heard: something with its own sound follows. */
  touch: () => haptic('light'),
  open: () => (haptic('light'), sound('open')),
  added: () => (haptic('success'), sound('add')),
  saved: () => (haptic('success'), sound('save')),
  /** Ticked on the shopping list, and unticked again. */
  basket: () => (haptic('select'), sound('basket')),
  unbasket: () => (haptic('select'), sound('undo')),
  /** The whole shop is put away. */
  away: () => (haptic('success'), sound('away')),
  finished: () => (haptic('success'), sound('finish')),
  discarded: () => (haptic('warning'), sound('toss')),
  undone: () => (haptic('success'), sound('undo')),
  /** Welcome: this phone has its cat, or the other phone has joined. */
  hello: () => (haptic('success'), sound('hello')),
  /** Stroked: it purrs, and purrs on for as long as it is stroked. */
  pet: (coat?: string | null) => (haptic('light'), sound('purr', coat)),
  /** A cat in the UI notices you. */
  mrrp: (coat?: string | null) => (haptic('select'), sound('mrrp', coat)),
  error: () => (haptic('error'), sound('error')),
  /** Sounds were just switched on: worth waiting a moment for, the files may not be here yet. */
  soundsOn: () => (setFeedbackPrefs({ ...prefs, sound: true }), play('meow', 1, 1500)),
};
