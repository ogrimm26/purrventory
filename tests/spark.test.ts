/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artSvg, BIN_BOX, TINT } from '../src/ui/sparkArt.ts';
import { binned, calm, climber, evenly, flight, framesOf, gulp, lengthOf, poseOf, sparks, unpacked, type Actor, type Kind } from '../src/ui/sparkPlan.ts';
import { chooser } from '../src/ui/soundRules.ts';

const KINDS: Kind[] = ['added', 'landed', 'saved', 'undone', 'basket', 'chosen', 'drip', 'dust', 'crumbs', 'feast', 'hello'];
const MILK = { name: 'Milk', category: 'dairy' };
const MANY = ['Milk', 'Eggs', 'Zorblax', 'Curd', 'Bread', 'Onions', 'Rice', 'Paneer'].map((name) => ({ name, category: 'other' }));
/** Chance, but the same every time. */
const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const moments: [string, Actor[]][] = [
  ...KINDS.map((k): [string, Actor[]] => [k, sparks(k, { step: 5 }, dice())]),
  ...KINDS.map((k): [string, Actor[]] => [`calm ${k}`, calm(k)]),
  ['gulp', gulp(MILK, dice())],
  ['one in the bin', binned([MILK], dice())],
  ['many in the bin', binned(MANY, dice())],
  ['flight', flight(MILK, -120, -300)],
  ['unpacked', unpacked(MANY, dice())],
];

test('every moment is quick: seen from the first frame, over in a second, and nothing is left behind', () => {
  for (const [name, cast] of moments) {
    assert.ok(lengthOf(cast) <= 1000, `${name} takes ${lengthOf(cast)} ms`);
    assert.ok(cast.some((a) => a.at === 0), `${name} starts at once`);
    for (const a of cast) {
      const last = framesOf(a).at(-1)!;
      assert.equal(last.offset, 1);
      // gone, shrunk to nothing, or followed there and then by the next picture of the same thing
      const relay = 'food' in a.art || ('bin' in a.art && a.art.bin === 'front');
      assert.ok(relay || last.pose.seen === 0 || last.pose.sx === 0, `${name} ends with something on screen`);
    }
  }
});

test('one burst is a dozen pieces at most, and none is ever stretched out of shape or thrown off the screen', () => {
  for (const k of KINDS) assert.ok(sparks(k, { step: 5 }, dice()).length <= 14, k);
  for (const [name, cast] of moments) {
    if (name === 'flight') continue; // goes as far as it is sent
    for (const a of cast)
      for (const { offset, pose } of framesOf(a)) {
        assert.ok([pose.x, pose.y, pose.turn, pose.sx, pose.sy, pose.seen].every(Number.isFinite), `${name} at ${offset}`);
        assert.ok(Math.abs(pose.x) < 200 && Math.abs(pose.y) < 260, `${name} flies to ${pose.x}, ${pose.y}`);
        assert.ok(pose.sx >= 0 && pose.sx < 1.7 && pose.sy >= 0 && pose.sy < 1.7, `${name} is ${pose.sx} by ${pose.sy}`);
      }
  }
});

test('sparks climb with the sounds: the same step for the same ticks', () => {
  const rate = chooser();
  const climb = climber();
  const steps = [0, 2, 4, 7, 9, 12];
  for (const t of [0, 900, 1800, 4400, 5000, 5600, 6200, 9000, 9500]) {
    const heard = Math.round(12 * Math.log2(rate('basket', t)!.rate));
    assert.equal(steps[climb.next(t)], heard, `at ${t} ms`);
  }
  climb.stop();
  assert.equal(climb.next(9900), 0);
  assert.ok(sparks('basket', { step: 5 }).length > sparks('basket', { step: 0 }).length);
});

test('the food is eaten in three pictures, one after the other with no gap', () => {
  const plate = gulp(MILK, dice()).filter((a) => 'food' in a.art);
  assert.deepEqual(plate.map((a) => 'food' in a.art && a.art.bites), [0, 1, 2]);
  plate.slice(1).forEach((a, i) => {
    assert.equal(a.at, plate[i].at + plate[i].ms);
    const [end, start] = [poseOf(plate[i].move, plate[i].ms, plate[i].ms), poseOf(a.move, 0, a.ms)];
    assert.ok(Math.abs(end.x - start.x) < 0.01 && Math.abs(end.y - start.y) < 0.01 && Math.abs(end.turn - start.turn) < 0.01);
  });
});

test('a clock that starts and ends gently, made even again', () => {
  const gentle = (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2); // what withTiming does unless told otherwise
  for (let t = 0; t <= 1; t += 0.05) assert.ok(Math.abs(evenly(gentle(t)) - t) < 1e-9);
  assert.equal(evenly(1), 1);
});

test('the pictures are whole: closed tags, no strange numbers, in the ink they are given', () => {
  const arts = [
    ...(['paw', 'star', 'heart', 'fish', 'sparkle', 'crumb', 'drop', 'puff', 'pow', 'glow'] as const).map((sprite) => artSvg({ sprite, tint: TINT.pink }, '#123456')),
    ...MANY.flatMap((food) => [0, 1, 2].map((bites) => artSvg({ food, bites }, '#123456'))),
    ...(['back', 'front', 'lid'] as const).map((bin) => artSvg({ bin }, '#123456')),
  ];
  for (const svg of arts) {
    assert.match(svg, /^<svg [^>]*viewBox="[\d. ]+">.*<\/svg>$/s);
    assert.doesNotMatch(svg, /NaN|undefined/);
    const tags = svg.replace(/<[^>]*\/>/g, '');
    const open = [...tags.matchAll(/<([a-z]+)/gi)].map((m) => m[1]);
    const shut = [...tags.matchAll(/<\/([a-z]+)>/gi)].map((m) => m[1]);
    assert.deepEqual(open.sort(), shut.sort());
  }
  assert.ok(BIN_BOX.h > BIN_BOX.w);
});
