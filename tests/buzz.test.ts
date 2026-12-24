/// <reference types="node" />
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { beats, buzzer, FELT, lengthOf, PATTERNS, type Buzz } from '../src/ui/buzzRules.ts';

const ALL = Object.keys(PATTERNS) as Buzz[];

test('every pattern starts and ends with a beat, can be felt, and is over quickly', () => {
  for (const b of ALL) {
    const p = PATTERNS[b];
    assert.equal(p.length % 2, 1, `${b} ends on a pause`);
    assert.ok(p.every((ms) => Number.isInteger(ms) && ms > 0) && p.length < 99, b);
    if (b !== 'tick' && b !== 'tap') assert.ok(Math.max(...beats(p).map((x) => x.ms)) >= FELT, `${b} may not be felt`);
    assert.ok(lengthOf(p) <= (b === 'purr' ? 1200 : b === 'away' ? 650 : 280), `${b}: ${lengthOf(p)} ms`);
  }
});

test('no two moments feel the same, apart from the shopping list’s tick and untick', () => {
  const seen = new Map<string, Buzz>();
  for (const b of ALL.filter((x) => x !== 'unbasket')) {
    const k = PATTERNS[b].join();
    assert.ok(!seen.has(k), `${b} is ${seen.get(k)}`);
    seen.set(k, b);
  }
});

test('the shelf’s knocks fall where the sound’s do', () => {
  assert.deepEqual(beats(PATTERNS.away).map((x) => x.at), [0, 125, 235, 360, 520]); // make_sfx.py, "away"
});

test('ticks on the shopping list get firmer; a pause or an untick starts over', () => {
  const feel = buzzer();
  assert.deepEqual([0, 500, 1000, 1500, 2000, 2500, 3000].map((t) => feel('basket', t)![0]), [30, 33, 36, 39, 42, 45, 45]);
  assert.deepEqual(feel('basket', 9000), [30]);
  feel('basket', 9500);
  feel('unbasket', 10000);
  assert.deepEqual(feel('basket', 10500), [30]);
});

test('a plain touch doesn’t cut short what says more; anything else takes over', () => {
  const feel = buzzer();
  feel('away', 0);
  assert.equal(feel('tick', 100), null);
  assert.equal(feel('tap', 300), null);
  assert.equal(feel('land', 350), null);
  assert.deepEqual(feel('undo', 400), PATTERNS.undo);
  assert.deepEqual(feel('tap', 700), PATTERNS.tap);
});

test('a slider dragged fast doesn’t become one long buzz', () => {
  const feel = buzzer();
  let n = 0;
  for (let t = 0; t < 1000; t += 10) if (feel('tick', t)) n++;
  assert.ok(n <= 21, `${n} in a second`);
});

test('stroked again it purrs on, and a new purr comes as the last one ends', () => {
  const feel = buzzer();
  const long = lengthOf(PATTERNS.purr);
  assert.ok(feel('purr', 0));
  assert.equal(feel('purr', 300), null);
  assert.ok(feel('purr', long - 200));
  assert.equal(feel('land', long), null, 'the hop at the third stroke lands in silence');
  assert.ok(feel('tap', long + 100), 'a button is felt through a purr');
});

/* ---------- the browser ---------- */
const G = globalThis as any;
const page = { coarse: true, touched: true, hidden: false, buzzed: [] as unknown[] };
const nav: any = { vibrate: (p: unknown) => page.buzzed.push(p) };
Object.defineProperty(nav, 'userActivation', { get: () => ({ hasBeenActive: page.touched }) });
Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true });
G.document = { get visibilityState() { return page.hidden ? 'hidden' : 'visible'; } };
G.matchMedia = () => ({ matches: page.coarse });
const web = await import('../src/ui/buzz.web.ts');
beforeEach(() => {
  Object.assign(page, { coarse: true, touched: true, hidden: false, buzzed: [] });
  nav.vibrate = (p: unknown) => page.buzzed.push(p);
});

test('web: an Android phone buzzes, once touched and while it is looked at', () => {
  web.vibrate('save', [30, 60, 30]);
  page.touched = false;
  web.vibrate('save', [1]);
  page.touched = true;
  page.hidden = true;
  web.vibrate('save', [1]);
  page.hidden = false;
  web.still();
  assert.deepEqual(page.buzzed, [[30, 60, 30], 0]);
});

test('web: a computer and an iPhone have no switch and no buzz, and nothing throws', () => {
  page.coarse = false;
  assert.equal(web.canBuzz(), false);
  web.vibrate('tap', [25]);
  page.coarse = true;
  nav.vibrate = undefined;
  assert.equal(web.canBuzz(), false);
  web.vibrate('tap', [25]);
  web.still();
  nav.vibrate = () => {
    throw new Error('blocked');
  };
  web.vibrate('tap', [25]);
  web.still();
  assert.deepEqual(page.buzzed, []);
});
