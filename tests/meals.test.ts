import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ideas, MEALS, type StockLike } from '../src/domain/meals.ts';
import { foodParts, matchCategory } from '../src/domain/foodMatch.ts';

const it = (name: string, days_left: number | null = null, category = 'produce'): StockLike => ({
  id: name, name, category, days_left, freshness: days_left == null ? 'unknown' : days_left < 0 ? 'expired' : days_left === 0 ? 'today' : days_left <= 3 ? 'soon' : 'fresh',
});
const titles = (items: StockLike[], max = 60) => ideas(items, max).map((i) => i.title);

test('the recipes are sound', () => {
  assert.ok(MEALS.length >= 45);
  assert.equal(new Set(MEALS.map((m) => m.title)).size, MEALS.length);
  for (const m of MEALS) {
    const all = [...m.needs, ...(m.nice ?? [])].flatMap((n) => n.split('|'));
    for (const f of all) assert.equal(foodParts(f.replace('~', '')).length, 1, `${m.title}: ${f} is one food`);
    for (const h of m.hero) assert.ok(all.includes(h), `${m.title}: ${h} is in it`);
  }
});

test('cooks what is due, ranked: soonest, then most due food, then least to buy', () => {
  const got = ideas([it('Palak', 1), it('Amul malai paneer', 2, 'dairy'), it('Kanda'), it('Tur dal', null, 'grains')]);
  assert.deepEqual(got.map((i) => i.title), ['Palak paneer', 'Palak dal', 'Aloo palak']);
  assert.deepEqual(got[0].uses.map((u) => u.name), ['Palak', 'Amul malai paneer']);
  assert.deepEqual(got.map((i) => i.missing), [[], [], ['potatoes']]);
  // today beats tomorrow
  assert.equal(titles([it('Methi', 1), it('Bhindi', 0)])[0], 'Bhindi fry');
});

test('nothing due, nothing to say; food that has gone off is never used', () => {
  assert.deepEqual(ideas([]), []);
  assert.deepEqual(ideas([it('Milk', 6, 'dairy'), it('Rice', null, 'grains')]), []);
  assert.deepEqual(ideas([it('Milk', -1, 'dairy'), it('Palak', -2)]), []);
  for (const i of ideas([it('Tomatoes', -1), it('Paneer', 1, 'dairy')], 60)) assert.ok(!i.uses.some((u) => u.name === 'Tomatoes'), i.title);
  assert.ok(ideas([it('Tomatoes', -1), it('Paneer', 1, 'dairy'), it('Onions')], 60).find((i) => i.title === 'Paneer bhurji')!.missing.includes('tomatoes'));
  // our own guess has passed: not sure to be off, so still fine
  assert.ok(ideas([{ ...it('Palak', -2), freshness: 'soon' }]).length);
});

test('at most two things to buy, never meat, fish, eggs or cooked food', () => {
  for (const name of new Set(MEALS.flatMap((m) => m.hero)))
    for (const i of ideas([it(name.replace('~', 'Cooked '), 1, 'other')], 60)) {
      assert.ok(i.missing.length <= 2, i.title);
      for (const x of i.missing) assert.ok(matchCategory(x) !== 'meat' && !x.includes('~'), `${i.title}: ${x}`);
    }
  assert.ok(!titles([it('Bread', 1, 'bakery'), it('Milk', 1, 'dairy')]).includes('French toast'));
  assert.ok(titles([it('Bread', 1, 'bakery'), it('Eggs', 9, 'meat')]).includes('French toast'));
});

test('food that only sounds like an ingredient is left out', () => {
  assert.deepEqual(titles([it('Coconut milk', 1, 'sauces'), it('Tomato ketchup', 1, 'sauces'), it('Paneer tikka roll', 1, 'other')]), []);
  assert.ok(!titles([it('Rajma', 1, 'prep')]).some((t) => t !== 'Finish the rajma'));
});

test('cooked food: a use for it, or just eat it', () => {
  assert.deepEqual(ideas([it('Rajma', 0, 'prep')]).map((i) => [i.title, i.missing]), [['Finish the rajma', []]]);
  assert.ok(titles([it('Leftover rice', 1, 'prep')]).includes('Lemon rice'));
  assert.ok(titles([it('Dal', 1, 'prep'), it('Atta', null, 'grains')]).includes('Dal paratha'));
  assert.ok(!titles([it('Toor dal', 1, 'grains'), it('Atta', null, 'grains')]).includes('Dal paratha'));
  assert.equal(titles([it('Dosa batter', 1, 'prep')])[0], 'Onion tomato uttapam');
  // two boxes of the same: said once
  assert.equal(titles([{ ...it('Rajma', 1, 'prep'), id: 'a' }, { ...it('rajma', 1, 'prep'), id: 'b' }]).length, 1);
});
