/// <reference types="node" />
// Run: npm test   (node --test, native TS type stripping)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchCategory } from '../src/domain/foodMatch.ts';
import { CATEGORIES } from '../src/domain/categories.ts';

test('category from a typed name: dairy goes to the fridge, spices beat their veg namesakes', () => {
  const cases: [string, string | null][] = [
    ['Milk', 'dairy'],
    ['Amul butter 500 g', 'dairy'],
    ['Paneer', 'dairy'],
    ['dahi', 'dairy'],
    ['Curd', 'dairy'],
    ['Eggs', 'meat'],
    ['Spinach', 'produce'],
    ['dhaniya', 'produce'],
    ['Dhaniya powder', 'spices'],
    ['Jeera', 'spices'],
    ['Garam masala', 'spices'],
    ['Basmati rice', 'grains'],
    ['Toor dal', 'grains'],
    ['Tomato ketchup', 'sauces'],
    ['Mango pickle', 'sauces'],
    ['Leftover rajma', 'prep'],
    ['Idli batter', 'prep'],
    ['Pav', 'bakery'],
    ['Kulfi', 'frozen'],
    ['Chai', 'drinks'],
    ['Namkeen', 'snacks'],
    ['दूध', 'dairy'],
    ['palak', 'produce'],
    ['Potato chips', 'snacks'],
    ['Banana chips', 'snacks'],
    ['Garlic bread', 'bakery'],
    ['Aloo paratha', 'bakery'],
    ['Washing powder', null],
    ['', null],
  ];
  for (const [name, want] of cases) assert.equal(matchCategory(name), want, name);
  // every guess is a real category
  const ids = new Set(CATEGORIES.map((c) => c.id));
  for (const [name] of cases) {
    const c = matchCategory(name);
    if (c) assert.ok(ids.has(c), `${name} → ${c}`);
  }
});

import { searchTerms } from '../src/domain/foodMatch.ts';
test('search finds other names of the same food', () => {
  assert.ok(searchTerms('doodh').includes('milk'));
  assert.ok(searchTerms('दूध').includes('milk'));
  assert.ok(searchTerms('Coriander').includes('dhaniya'));
  assert.ok(searchTerms('eggs').includes('anda'));
  assert.ok(searchTerms('gram flour').includes('besan'));
  assert.ok(searchTerms('nariyal').includes('coconut'));
  assert.deepEqual(searchTerms('olive oil'), ['olive oil']);
  assert.deepEqual(searchTerms('  '), []);
});

import { matchStorage } from '../src/domain/foodMatch.ts';
test('produce that lives on the counter', () => {
  for (const n of ['Aloo', 'Pyaaz', 'onions', 'Garlic', 'Bananas']) assert.equal(matchStorage(n), 'counter', n);
  for (const n of ['Spinach', 'Milk', 'Tomato', 'Potato chips', 'Garlic bread', 'Aloo paratha', 'Coconut milk']) assert.equal(matchStorage(n), null, n);
});
