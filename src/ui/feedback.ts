import { still, vibrate } from './buzz';
import { buzzer, type Buzz } from './buzzRules';
import { allow, play, setUp } from './player';
import { chooser, type Ask, type Sfx } from './soundRules';
import { tellCats } from './companionState';
import { burst, eaten, homeAndDry, praise, refuse, spotOf, touched, trashed, type Placed } from './spark';
import type { Food } from './sparkArt';
import { climber } from './sparkPlan';

/**
 * One place for "juice": sounds (original, synthesised by scripts/make_sfx.py, their loudness baked in) and vibration
 * (buzzRules.ts), both switchable in settings. Every call is fire-and-forget and never throws.
 *
 * A sound only ever answers the person's own touch, one per action: where a tap also saves, throws out or undoes
 * something, that is what is heard and the button itself keeps quiet (sfx="none").
 *
 * The same moments are seen (spark.ts): a burst where the finger was, a glint or a shake of what it pressed.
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

const climb = climber();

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
  added: () => (haptic('add'), sound('add'), praise(), burst(touched(), 'added')),
  saved: () => (haptic('save'), sound('save'), praise(), burst(touched(), 'saved')),
  /** Ticked on the shopping list, and unticked again. `from`: the box that was ticked. */
  basket: (from?: Placed) => {
    haptic('basket');
    sound('basket');
    const step = climb.next(performance.now());
    if (from) spotOf(from, (at) => burst(at, 'basket', { step }));
    else burst(touched(), 'basket', { step });
  },
  unbasket: () => (haptic('unbasket'), sound('undo'), climb.stop()),
  /** The whole shop is put away. */
  away: () => (haptic('away'), sound('away'), praise()),
  finished: () => (haptic('finish'), sound('finish'), tellCats('finished')),
  discarded: () => (haptic('toss'), sound('toss'), tellCats('discarded')),
  /** Seen at the tap itself, while it is still being saved; heard and felt once it is (above). */
  eating: (food: Food) => eaten(food),
  tossing: (foods: Food[]) => trashed(foods),
  adding: () => burst(touched(), 'added'),
  unpacking: (foods: Food[]) => homeAndDry(foods),
  using: () => burst(touched(), 'saved'),
  undoing: () => burst(touched(), 'undone'),
  undone: () => (haptic('undo'), sound('undo'), climb.stop(), burst(touched(), 'undone')),
  /** Welcome: this phone has its cat, or the other phone has joined. */
  hello: () => (haptic('hello'), sound('hello'), burst(touched(), 'hello')),
  /** Stroked: it purrs, and purrs on for as long as it is stroked. */
  pet: (coat?: string | null) => (haptic('purr'), sound('purr', coat)),
  /** A cat in the UI notices you. */
  mrrp: (coat?: string | null) => (haptic('mrrp'), sound('mrrp', coat)),
  error: () => (haptic('error'), sound('error'), refuse()),
  /** Vibration was just switched on: this is what a purr feels like. */
  hapticsOn: () => {
    prefs.haptics = true;
    haptic('purr');
  },
  /** Sounds were just switched on: worth waiting a moment for, the files may not be here yet. */
  soundsOn: () => (setFeedbackPrefs({ ...prefs, sound: true }), play('meow', 1, 1500)),
};
