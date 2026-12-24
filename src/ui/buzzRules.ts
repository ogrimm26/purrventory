/**
 * How every moment feels in the hand: no motor and no screen in here, so tests/buzz.test.ts can check it all.
 * A pattern is ms on, off, on, … It says the same thing as the sound it goes with (soundRules.ts), beat for beat.
 */
import { RUN } from './soundRules.ts';

export type Buzz = 'tick' | 'tap' | 'open' | 'save' | 'add' | 'basket' | 'unbasket' | 'away' | 'finish' | 'toss' | 'undo' | 'error' | 'hello' | 'purr' | 'mrrp' | 'land';

/**
 * Many Android phones have a small spinning motor that needs about 25 ms to be felt at all: whatever has something to
 * say starts with FELT or more. Only a slider's stops and plain buttons are lighter, for the phones that can.
 */
export const FELT = 30;

/** One breath of a purr: 20 beats a second, swelling and fading (a longer beat feels stronger). */
const BREATH = [14, 36, 20, 30, 26, 24, 32, 18, 34, 16, 32, 18, 26, 24, 20, 30, 14];

export const PATTERNS: Record<Buzz, number[]> = {
  tick: [20],
  tap: [25],
  open: [35], // a sheet comes up, a swipe has gone far enough
  save: [30, 60, 30],
  add: [45, 90, 30], // the jar lands, its lid settles
  basket: [30], // and a little firmer with each thing ticked
  unbasket: [30],
  away: [40, 85, 35, 75, 35, 90, 40, 120, 110], // thing after thing lands on the shelf, then a contented hum
  finish: [35, 60, 70], // me-ew!
  toss: [30, 25, 30, 25, 30, 70, 60], // paper crumples, then it drops
  undo: [45, 45, 30], // back the way it came
  error: [55, 80, 55], // two knocks: no
  hello: [30, 110, 45],
  purr: [...BREATH, 170, ...BREATH],
  mrrp: [30, 25, 30, 25, 35],
  land: [32], // the cat's paws after a leap
};
const LIGHT = new Set<Buzz>(['tick', 'tap']);

export const lengthOf = (p: number[]) => p.reduce((a, b) => a + b, 0);
/** When each beat starts and how long it lasts: for phones that take single knocks instead of a pattern. */
export function beats(p: number[]): { at: number; ms: number }[] {
  const out: { at: number; ms: number }[] = [];
  let at = 0;
  p.forEach((ms, i) => {
    if (i % 2 === 0) out.push({ at, ms });
    at += ms;
  });
  return out;
}

/** A finger dragged along a slider passes stops faster than a motor can tell them apart, ms. */
const APART = 45;

/** Remembers what is being felt. Answers null when a moment is better left still. */
export function buzzer() {
  let now = { buzz: null as Buzz | null, at: -Infinity, until: -Infinity };
  let run = { step: 0, at: -Infinity };
  return (buzz: Buzz, t: number): number[] | null => {
    const running = t < now.until;
    if (buzz === now.buzz && t - now.at < APART) return null;
    // a plain touch doesn't cut short what says more
    if (running && buzz === 'land') return null; // it lands when it lands: never on top of what a touch set off
    if (running && LIGHT.has(buzz) && !LIGHT.has(now.buzz!) && now.buzz !== 'purr') return null;
    // stroked again while it purrs, it purrs on: a new purr only as this one ends
    if (running && buzz === 'purr' && now.buzz === 'purr' && now.until - t > 250) return null;
    let p = PATTERNS[buzz];
    if (buzz === 'basket') {
      run = { step: t - run.at < RUN ? Math.min(run.step + 1, 5) : 0, at: t };
      p = [FELT + run.step * 3];
    } else if (buzz === 'unbasket') run = { step: 0, at: -Infinity };
    now = { buzz, at: t, until: t + lengthOf(p) };
    return p;
  };
}
