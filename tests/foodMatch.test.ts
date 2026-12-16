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
