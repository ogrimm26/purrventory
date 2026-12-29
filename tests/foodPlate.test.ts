import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faded, plateSvg, ringShare } from '../src/ui/foodPlate.ts';

test('the ring shrinks as the days run out, and today still shows', () => {
  const days = [60, 30, 14, 7, 3, 2, 1, 0];
  const shares = days.map(ringShare);
  assert.equal(shares[0], 1);
  assert.equal(shares[1], 1);
  for (let i = 2; i < shares.length; i++) assert.ok(shares[i] < shares[i - 1], `${days[i]} days`);
  assert.ok(shares.at(-1)! > 0);
  assert.equal(ringShare(-1), 0);
  assert.equal(ringShare(null), 0);
});

test('gone-off food loses its colour and keeps its lines', () => {
  assert.equal(faded('<path fill="#ea5a47" stroke="#000"/>'), '<path fill="#bf7273" stroke="#000"/>');
  assert.equal(faded('<path fill="#fff"/>'), '<path fill="#cac5cf"/>');
});

const food = { body: '<path id="food"/>', x: 4, y: 4, size: 64 };
const look = { plate: '#111111', ring: '#222222', track: '#333333' };
test('no date: a plain ring; past a date we only guessed: broken, but the food stands up', () => {
  assert.ok(!plateSvg(food, { ...look, days: null }).includes('#222222'));
  const guessed = plateSvg(food, { ...look, days: -2 });
  assert.ok(guessed.includes('stroke-dasharray') && !guessed.includes('rotate(-9'));
  assert.ok(plateSvg(food, { ...look, days: -2, off: true }).includes('rotate(-9'));
});
