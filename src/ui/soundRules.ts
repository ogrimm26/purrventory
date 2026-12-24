/**
 * Which file answers a moment, and how high: no player and no screen in here, so tests/sound.test.ts can check it all.
 */
export type Sfx =
  | 'tap' | 'tick' | 'save' | 'add' | 'basket' | 'away' | 'finish' | 'toss' | 'undo' | 'open' | 'error' | 'hello'
  | 'purr' | 'mrrp1' | 'mrrp2' | 'mrrp3' | 'meow';
/** What a screen asks for: 'mrrp' is whichever of the three it hasn't just said. */
export type Ask = Exclude<Sfx, `mrrp${number}`> | 'mrrp';

/** Later than this after its moment, a sound only confuses: it is dropped, ms. */
export const LATE = 150;
/** The same sound again sooner than this is one sound, ms. */
const SAME = 60;
/** A cat says one thing at a time, ms. */
const CAT = 700;

/** Things ticked soon after each other climb a pentatonic scale, and stay at the top; after a pause it starts over. */
export const RUN = 2500;
const STEPS = [0, 2, 4, 7, 9, 12]; // semitones

/** Every coat has its own voice, a step of 0.035 from the next. The usual pairs of cats are far apart. */
const VOICE: Record<string, number> = { cream: 0.86, ginger: 0.895, grey: 0.93, tuxedo: 0.965, lilac: 1, peach: 1.035, calico: 1.07, midnight: 1.105, siamese: 1.14 };
/** Never twice quite the same, yet less than half the way to another cat's voice. */
const SPREAD = 0.015;
export const voiceOf = (coat?: string | null) => (coat && VOICE[coat]) || 1;

/** Remembers what was heard. Answers null when a moment is better left silent. */
export function chooser(random: () => number = Math.random) {
  const heard: Partial<Record<Ask, number>> = {};
  let cat: { said: Ask; at: number } | null = null;
  let mrrp = 0;
  let run = { step: 0, at: -Infinity };

  return (ask: Ask, now: number, coat?: string | null): { name: Sfx; rate: number } | null => {
    if (now - (heard[ask] ?? -Infinity) < SAME) return null;
    if (ask === 'purr' || ask === 'mrrp') {
      // stroked again while it purrs, it purrs on (the player joins them up)
      if (cat && now - cat.at < CAT && !(ask === 'purr' && cat.said === 'purr')) return null;
      cat = { said: ask, at: now };
      heard[ask] = now;
      const rate = voiceOf(coat) * (1 + (random() * 2 - 1) * SPREAD);
      if (ask === 'purr') return { name: 'purr', rate };
      mrrp = (mrrp + 1 + Math.floor(random() * 2)) % 3;
      return { name: (['mrrp1', 'mrrp2', 'mrrp3'] as const)[mrrp], rate };
    }
    heard[ask] = now;
    if (ask === 'undo') run = { step: 0, at: -Infinity };
    if (ask !== 'basket') return { name: ask, rate: 1 };
    run = { step: now - run.at < RUN ? Math.min(run.step + 1, STEPS.length - 1) : 0, at: now };
    return { name: 'basket', rate: 2 ** (STEPS[run.step] / 12) };
  };
}
