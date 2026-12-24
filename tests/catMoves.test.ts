import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIR_MS, gallopPlan, GALLOP_SPEED, HOP, LEAP_AWAY, LIE_DOWN, LOOK_AWAY, PRINT_MS, REST_BODY, STRETCH, STRIDE_MS, strips, totalMs, track, WAKE, YARN_CHASE, YARN_ROLL, type Move } from '../src/ui/catMoves.ts';
import { catClock } from '../src/ui/catClock.ts';

const AWAKE: Record<string, Move> = { HOP, LEAP_AWAY, YARN_CHASE, WAKE, STRETCH, LOOK_AWAY };
const ALL: Record<string, Move> = { ...AWAKE, LIE_DOWN };

test('every move hands over at rest: awake on the front drawing, asleep on the last of the curl', () => {
  for (const [name, move] of Object.entries(AWAKE)) {
    const last = move[move.length - 1];
    assert.deepEqual([last.n, last.f, !!last.flip], ['turn', 2, false], name);
  }
  const last = LIE_DOWN[LIE_DOWN.length - 1];
  assert.deepEqual([last.n, last.f], ['curl', 5]);
  for (const [name, move] of Object.entries(ALL)) assert.deepEqual(track(move).at(-1)!.to, REST_BODY, name);
});

test('moves from sitting start on the front drawing or its neighbour (a tap must show at once); waking starts on the sleeping one', () => {
  for (const [name, move] of Object.entries(ALL)) {
    if (move === WAKE) continue;
    assert.ok(move[0].n === 'turn' && (move[0].f === 2 || move[0].f === 3), name);
  }
  assert.deepEqual([WAKE[0].n, WAKE[0].f], ['wake', 1]);
});

test('the turn is never skipped through: neighbouring drawings only, in and out of profile', () => {
  for (const [name, move] of Object.entries(ALL))
    move.slice(1).forEach((s, i) => {
      const before = move[i];
      if (s.n === 'turn' && before.n === 'turn') assert.ok(Math.abs(s.f - before.f) <= 1, `${name} ${before.f} → ${s.f}`);
      // front or three-quarter never cuts straight to a pose from the side
      else if (s.n === 'turn') assert.ok(s.f !== 1 && s.f !== 2 && s.f !== 3, `${name}: ${before.n} → turn[${s.f}]`);
      else if (before.n === 'turn') assert.ok(before.f !== 1 && before.f !== 2 && before.f !== 3, `${name}: turn[${before.f}] → ${s.n}`);
    });
});

test('the hop stays in profile facing left, so its tail never changes sides', () => {
  for (const s of HOP) if (s.n === 'leap') assert.equal(s.flip, true);
});

test('taps are answered briskly, and nothing hangs', () => {
  assert.ok(totalMs(HOP) >= 1200 && totalMs(HOP) <= 1500, `${totalMs(HOP)}`);
  assert.ok(totalMs(LEAP_AWAY) <= 2100, `${totalMs(LEAP_AWAY)}`);
  assert.ok(totalMs(WAKE) <= 2800, `${totalMs(WAKE)}`);
  assert.ok(totalMs(LOOK_AWAY) <= 4600, `${totalMs(LOOK_AWAY)}`);
  for (const move of Object.values(ALL)) for (const s of move) assert.ok(s.ms >= 40);
  assert.ok(LOOK_AWAY.some((s) => s.home), 'a tap can call it back');
});

test('the cat only ever goes left off the screen, never up out of the card', () => {
  for (const [name, move] of Object.entries(ALL))
    for (const { from, to } of track(move))
      for (const b of [from, to]) {
        assert.ok(b.x <= 0.1 && b.x >= -1.7, `${name} x ${b.x}`);
        assert.ok(b.y <= 0 && b.y >= -0.3, `${name} y ${b.y}`);
      }
});

test('the ball reaches the paws before the crouch is over and is shot off as the cat leaps', () => {
  const at = (aside: string) => totalMs(YARN_CHASE.slice(0, YARN_CHASE.findIndex((s) => s.aside === aside)));
  assert.equal(at('ballIn'), 0);
  assert.ok(at('ballOff') > YARN_ROLL + 150);
  assert.equal(YARN_CHASE.find((s) => s.aside === 'ballOff')!.f, 2);
  assert.ok(strips(YARN_CHASE).includes('leap'));
});

test('gallop: crosses the whole screen, one print a bound where the front paws land', () => {
  const p = gallopPlan(390);
  assert.equal(p.from, -60);
  assert.equal(p.to, 460);
  assert.ok(Math.abs(p.runMs - (520 / GALLOP_SPEED) * 1000) < 1e-6);
  assert.ok(p.prints.length >= 3);
  for (const { x, at } of p.prints) {
    assert.ok(x > 0 && x < 390);
    assert.ok(Math.abs((at - AIR_MS) % STRIDE_MS) < 1e-6);
    assert.ok(at + PRINT_MS <= p.totalMs);
  }
});

test('the clock: a new turn ends the old one, stopping ends every wait, skipping keeps the turn', async () => {
  const clock = catClock();
  const first = clock.start();
  const wait = clock.sleep(60_000);
  const second = clock.start();
  await wait; // resolved at once, or this test would time out
  assert.equal(first(), false);
  assert.equal(second(), true);
  const held = clock.sleep(60_000);
  clock.skip();
  await held;
  assert.equal(second(), true);
  const last = clock.sleep(60_000);
  clock.stop();
  await last;
  assert.equal(second(), false);
});
