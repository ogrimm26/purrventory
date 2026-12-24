/// <reference types="node" />
// Run: npm test   (node --test, native TS type stripping)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  addMonths,
  describeDaysLeft,
  diffDays,
  effectiveExpiry,
  freshnessOf,
  isIsoDate,
  moodFor,
  today,
  worst,
} from '../src/domain/expiry.ts';

test('date arithmetic across month, year and leap day', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29'); // leap year
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(diffDays('2026-12-15', '2027-01-15'), 31);
  assert.equal(diffDays('2027-01-15', '2026-12-15'), -31);
});

test('addMonths clamps to month end', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-12-15', 6), '2027-06-15');
  assert.equal(addMonths('2026-08-31', 1), '2026-09-30');
});

test('isIsoDate rejects impossible dates', () => {
  assert.ok(isIsoDate('2028-02-29'));
  assert.ok(!isIsoDate('2027-02-29'));
  assert.ok(!isIsoDate('2026-13-01'));
  assert.ok(!isIsoDate('15/12/2026'));
  assert.ok(!isIsoDate(null));
});

test('today() uses local calendar date', () => {
  assert.equal(today(new Date(2026, 11, 15, 23, 59)), '2026-12-15');
  assert.equal(today(new Date(2027, 0, 1, 0, 1)), '2027-01-01');
});

test('effective expiry: printed date only', () => {
  assert.equal(effectiveExpiry({ kind: 'bought', boughtOn: '2026-12-01', expiresOn: '2027-03-01' }), '2027-03-01');
});

test('effective expiry: opening shortens it', () => {
  // Milk with best-before 20 Dec, opened 15 Dec, good 3 days once open -> 18 Dec.
  const x = { kind: 'bought' as const, boughtOn: '2026-12-14', expiresOn: '2026-12-20', openedOn: '2026-12-15', openLifeDays: 3 };
  assert.equal(effectiveExpiry(x), '2026-12-18');
});

test('effective expiry: printed date wins when earlier than open-life', () => {
  const x = { kind: 'bought' as const, boughtOn: '2026-12-01', expiresOn: '2026-12-16', openedOn: '2026-12-10', openLifeDays: 30 };
  assert.equal(effectiveExpiry(x), '2026-12-16');
});

test('effective expiry: unopened item ignores open-life', () => {
  assert.equal(effectiveExpiry({ kind: 'bought', boughtOn: '2026-12-01', openLifeDays: 3 }), null);
});

test('effective expiry: prepped food counts from the day it was made', () => {
  assert.equal(effectiveExpiry({ kind: 'prepped', boughtOn: '2026-12-15', openLifeDays: 3 }), '2026-12-18');
});

test('effective expiry: zero open-life means same day; invalid dates ignored', () => {
  assert.equal(effectiveExpiry({ kind: 'bought', boughtOn: '2026-12-01', openedOn: '2026-12-15', openLifeDays: 0 }), '2026-12-15');
  assert.equal(effectiveExpiry({ kind: 'bought', boughtOn: '2026-12-01', expiresOn: 'soon-ish' }), null);
});

test('freshness thresholds and moods', () => {
  assert.equal(freshnessOf(null), 'unknown');
  assert.equal(freshnessOf(-1), 'expired');
  assert.equal(freshnessOf(0), 'today');
  assert.equal(freshnessOf(1), 'soon');
  assert.equal(freshnessOf(3), 'soon');
  assert.equal(freshnessOf(4), 'fresh');
  assert.equal(freshnessOf(4, 5), 'soon'); // custom "use soon" window
  assert.equal(freshnessOf(2, 1), 'fresh');
  assert.equal(moodFor('expired'), 'sad');
  assert.equal(worst(['fresh', 'unknown', 'soon']), 'soon');
  assert.equal(worst(['fresh', 'expired', 'today']), 'expired');
  assert.equal(worst([]), 'fresh');
});

test('describeDaysLeft wording', () => {
  assert.equal(describeDaysLeft(0), 'expires today!');
  assert.equal(describeDaysLeft(-1), 'expired yesterday');
  assert.equal(describeDaysLeft(-4), 'expired 4 days ago');
  assert.equal(describeDaysLeft(1), '1 day left');
  assert.equal(describeDaysLeft(200), '~7 months left');
});

import { formatDate, parseUserDate } from '../src/domain/expiry.ts';

test('parseUserDate is day-first and validates', () => {
  assert.equal(parseUserDate('2026-12-15'), '2026-12-15');
  assert.equal(parseUserDate('15/12/2026'), '2026-12-15');
  assert.equal(parseUserDate('5-1-27'), '2027-01-05');
  assert.equal(parseUserDate(' 29.02.2028 '), '2028-02-29');
  assert.equal(parseUserDate('29/02/2027'), null);
  assert.equal(parseUserDate('12/31/2026'), null); // US order rejected
  assert.equal(parseUserDate('tomorrow'), null);
});

test('formatDate', () => {
  assert.equal(formatDate('2026-12-05'), '5 Dec 2026');
  assert.equal(formatDate(null), '—');
});

import { describeLife, nearestStop, LIFE_STOPS, PRESETS } from '../src/domain/presets.ts';
import { CATEGORIES } from '../src/domain/categories.ts';

test('presets point at real categories and sane numbers', () => {
  const ids = new Set(CATEGORIES.map((c) => c.id));
  for (const p of PRESETS) {
    assert.ok(ids.has(p.category), p.name);
    assert.ok(p.expiresIn == null || p.expiresIn > 0, p.name);
    assert.ok(p.openLife == null || p.openLife >= 0, p.name);
    assert.ok(p.kind === 'prepped' ? p.openLife != null : true, `${p.name}: prep needs a shelf life`);
  }
});

test('life slider helpers', () => {
  assert.deepEqual([...LIFE_STOPS].sort((a, b) => a - b), [...LIFE_STOPS]);
  assert.equal(nearestStop(6), 5);
  assert.equal(nearestStop(8), 7);
  assert.equal(nearestStop(400), 365);
  assert.equal(nearestStop(null), 0);
  assert.equal(describeLife(3, 'bought'), 'Good for 3 days once opened');
  assert.equal(describeLife(21, 'prepped'), 'Good for 3 weeks');
  assert.equal(describeLife(90, 'bought'), 'Good for 3 months once opened');
  assert.equal(describeLife(null, 'bought'), 'No limit once opened');
});

import { hourLabel, nudge, planReminders } from '../src/domain/reminders.ts';

test('reminder planning: quiet days are skipped, today/tomorrow wording', () => {
  const items = [
    { name: 'Paneer', eatBy: '2026-12-15' },
    { name: 'Milk', eatBy: '2026-12-16' },
    { name: 'Curd', eatBy: '2026-12-16' },
    { name: 'Rice', eatBy: '2027-06-01' },
    { name: 'Salt', eatBy: null },
  ];
  const plan = planReminders(items, '2026-12-15', 7);
  assert.deepEqual(plan.map((p) => p.day), ['2026-12-15', '2026-12-16']);
  assert.equal(plan[0].body, 'Paneer needs eating today. Tomorrow: Milk and Curd.');
  assert.equal(plan[1].body, 'Milk and Curd need eating today.');
  // something due the day after the horizon is announced on the last day only
  const edge = planReminders([{ name: 'Eggs', eatBy: '2026-12-22' }], '2026-12-15', 7);
  assert.deepEqual(edge.map((p) => [p.day, p.body]), [['2026-12-21', 'Eat by tomorrow: Eggs.']]);
});

test('reminder planning: long lists are summarised', () => {
  const items = ['A', 'B', 'C', 'D', 'E'].map((name) => ({ name, eatBy: '2026-12-15' }));
  assert.equal(planReminders(items, '2026-12-15')[0].body, 'A, B, C and 2 more need eating today.');
  assert.equal(planReminders([], '2026-12-15').length, 0);
  assert.equal(nudge('2026-12-15').day, '2026-12-22');
});

test('hourLabel', () => {
  assert.deepEqual([7, 12, 0, 19, 22].map(hourLabel), ['7 am', '12 pm', '12 am', '7 pm', '10 pm']);
});

import { matchFoodIcon, FOOD_KEYWORDS } from '../src/domain/foodMatch.ts';

test('food icon matching: English, Hindi, longest keyword wins', () => {
  const cases: [string, string | null][] = [
    ['Amul butter 500 g', 'butter'],
    ['Paneer', 'paneer'],
    ['Pyaaz', 'onion'],
    ['Red onions', 'onion'],
    ['Mango pickle', 'jar-with-orange-content'],
    ['Coconut milk', 'coconut'],
    ['Butter chicken', 'poultry-leg'],
    ['Peanut butter', 'peanuts'],
    ['Dosa batter', 'bowl-with-spoon'],
    ['Dosa', 'flatbread'],
    ['Toor dal', 'dal'],
    ['Dal chawal', 'curry-rice'],
    ['Basmati rice', 'cooked-rice'],
    ['Green chillies', 'hot-pepper'],
    ['Shimla mirch', 'bell-pepper'],
    ['Dhaniya', 'coriander'],
    ['Palak', 'leafy-green'],
    ['Eggs', 'egg'],
    ['Leftovers', 'curry-bowl'],
    ['Rajma', 'beans'],
    ['Cheese slices', 'cheese-wedge'],
    ['Coconut oil', 'oil-bottle'],
    ['Jaggery', 'jaggery'],
    ['Tuna in water', 'fish'],
    ['Watermelon', 'watermelon'],
    ['Coconut water', 'coconut'],
    ['Chocolate chips', 'chocolate-bar'],
    ['Dal chini', 'spice-bowl'],
    ['Mustard', 'jar'],
    ['दूध', 'glass-of-milk'],
    ['Ice cream', 'ice-cream'],
    ['Masala chai', 'hot-beverage'],
    ['Garam masala', null], // a spice: falls back to the category icon
    ['Chana masala', 'curry-bowl'],
    ['Something odd', null],
    ['', null],
  ];
  for (const [name, want] of cases) assert.equal(matchFoodIcon(name), want, name);
});

test('food keywords are unique across icons', () => {
  const seen = new Map<string, string>();
  for (const [icon, kws] of Object.entries(FOOD_KEYWORDS))
    for (const k of new Set(kws)) {
      assert.ok(!seen.has(k) || seen.get(k) === icon, `"${k}" maps to both ${seen.get(k)} and ${icon}`);
      seen.set(k, icon);
    }
});

import { describeAgo, formatDay, howSoon, isGuessed } from '../src/domain/expiry.ts';

test('long ago is told in months, then years', () => {
  assert.equal(describeDaysLeft(-59), 'expired 59 days ago');
  assert.equal(describeDaysLeft(-60), 'expired 2 months ago');
  assert.equal(describeDaysLeft(-400), 'expired 13 months ago');
  assert.equal(describeDaysLeft(-800), 'expired 2 years ago');
  assert.equal(describeDaysLeft(800), '~2 years left');
  assert.equal(describeAgo('2026-10-25', '2026-12-24'), '2 months ago');
  assert.equal(describeAgo('2024-12-20', '2026-12-24'), '2 years ago');
});

test('a day that is only our guess: about, then check it, never expired', () => {
  assert.equal(describeDaysLeft(4, true), 'about 4 days');
  assert.equal(describeDaysLeft(1, true), 'about 1 day');
  for (const d of [0, -1, -400]) assert.equal(describeDaysLeft(d, true), 'check it');
  assert.equal(describeDaysLeft(null, true), 'no date');
const x = { kind: 'bought' as const, expires_guess: 1, expires_on: '2026-12-28', days_left: 4 };
  assert.ok(isGuessed(x));
  assert.ok(isGuessed({ ...x, days_left: 2 })); // opened: how long it keeps is a guess too
  assert.ok(isGuessed({ ...x, expires_guess: 0, expires_on: null })); // no date from the pack at all
  assert.ok(!isGuessed({ ...x, expires_guess: 0 }));
  assert.ok(!isGuessed({ ...x, days_left: null }));
  assert.equal(formatDay('2026-12-04'), '4 Dec');
});

test('how soon, for an idea to cook', () => {
  assert.deepEqual([-1, 0, 1, 2, null].map(howSoon), ['check it first', 'today', 'tomorrow', null, null]);
});

test('reminders ask for a look at guessed food, on the day', () => {
  const plan = planReminders([{ name: 'Milk', eatBy: '2026-12-16' }, { name: 'Tomatoes', eatBy: '2026-12-16', guess: true }], '2026-12-15');
  assert.deepEqual(plan.map((p) => p.body), ['Eat by tomorrow: Milk.', 'Milk needs eating today. Have a look at: Tomatoes.']);
});
