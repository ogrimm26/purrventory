import { still, vibrate } from './buzz';
import { buzzer, type Buzz } from './buzzRules';
import { allow, play, setUp } from './player';
import { chooser, type Ask, type Sfx } from './soundRules';

/**
 * One place for "juice": sounds (original, synthesised by scripts/make_sfx.py, their loudness baked in) and vibration
 * (buzzRules.ts), both switchable in settings. Every call is fire-and-forget and never throws.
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

const prefs = { sound: false, haptics: false }; // until Settings are read
export function setFeedbackPrefs(p: { sound: boolean; haptics: boolean }) {
  prefs.sound = p.sound;
  if (prefs.haptics && !p.haptics) still();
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

const feel = buzzer();
function haptic(buzz: Buzz) {
  if (!prefs.haptics) return;
  const p = feel(buzz, performance.now());
  if (p) vibrate(buzz, p);
}

/** Named moments, so screens say what happened rather than which buzz to use. */
export const fx = {
  tap: () => (haptic('tap'), sound('tap')),
  select: () => (haptic('tick'), sound('tick')),
  tick: () => (haptic('tick'), sound('tick')),
  /** Felt, not heard: a swipe has gone far enough. */
  touch: () => haptic('open'),
  /** The cat's paws are back on the ground. */
  land: () => haptic('land'),
  open: () => (haptic('open'), sound('open')),
  added: () => (haptic('add'), sound('add')),
  saved: () => (haptic('save'), sound('save')),
  /** Ticked on the shopping list, and unticked again. */
  basket: () => (haptic('basket'), sound('basket')),
  unbasket: () => (haptic('unbasket'), sound('undo')),
  /** The whole shop is put away. */
  away: () => (haptic('away'), sound('away')),
  finished: () => (haptic('finish'), sound('finish')),
  discarded: () => (haptic('toss'), sound('toss')),
  undone: () => (haptic('undo'), sound('undo')),
  /** Welcome: this phone has its cat, or the other phone has joined. */
  hello: () => (haptic('hello'), sound('hello')),
  /** Stroked: it purrs, and purrs on for as long as it is stroked. */
  pet: (coat?: string | null) => (haptic('purr'), sound('purr', coat)),
  /** A cat in the UI notices you. */
  mrrp: (coat?: string | null) => (haptic('mrrp'), sound('mrrp', coat)),
  error: () => (haptic('error'), sound('error')),
  /** Vibration was just switched on: this is what a purr feels like. */
  hapticsOn: () => {
    prefs.haptics = true;
    haptic('purr');
  },
  /** Sounds were just switched on: worth waiting a moment for, the files may not be here yet. */
  soundsOn: () => (setFeedbackPrefs({ ...prefs, sound: true }), play('meow', 1, 1500)),
};
