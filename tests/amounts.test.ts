import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatSize, parseSize, sizeChipsFor } from '../src/domain/amounts.ts';
import { isLow, levelFill, levelLabel } from '../src/domain/categories.ts';

test('formatSize picks the natural unit', () => {
  assert.equal(formatSize(250, 'g'), '250 g');
  assert.equal(formatSize(1000, 'g'), '1 kg');
  assert.equal(formatSize(1500, 'g'), '1.5 kg');
  assert.equal(formatSize(500, 'ml'), '500 ml');
  assert.equal(formatSize(2000, 'ml'), '2 L');
  assert.equal(formatSize(null, 'g'), '');
  assert.equal(formatSize(0, 'g'), '');
  assert.equal(formatSize(250, null), '');
});

test('parseSize reads common spellings', () => {
  assert.deepEqual(parseSize('750g'), { qty: 750, unit: 'g' });
  assert.deepEqual(parseSize('1.5 kg'), { qty: 1500, unit: 'g' });
  assert.deepEqual(parseSize('1,5 KG'), { qty: 1500, unit: 'g' });
  assert.deepEqual(parseSize('2l'), { qty: 2000, unit: 'ml' });
  assert.deepEqual(parseSize('500 ML'), { qty: 500, unit: 'ml' });
  assert.deepEqual(parseSize('1 litre'), { qty: 1000, unit: 'ml' });
  assert.deepEqual(parseSize('200 gms'), { qty: 200, unit: 'g' });
  assert.equal(parseSize('lots'), null);
  assert.equal(parseSize('0 g'), null);
  assert.equal(parseSize('5'), null);
});

test('formatSize and parseSize round-trip', () => {
  for (const s of sizeChipsFor('dairy').concat(sizeChipsFor('produce'))) {
    assert.deepEqual(parseSize(formatSize(s.qty, s.unit)), s);
  }
});

test('size chips: veg get 250 g / 500 g / 1 kg, milk gets litres', () => {
  const veg = sizeChipsFor('produce').map((s) => formatSize(s.qty, s.unit));
  for (const want of ['250 g', '500 g', '1 kg']) assert.ok(veg.includes(want), want);
  assert.ok(sizeChipsFor('dairy').some((s) => s.unit === 'ml'));
});

test('N/A level is not "running low" and has no fill bar', () => {
  assert.equal(isLow('na'), false);
  assert.equal(isLow('low'), true);
  assert.equal(isLow('out'), true);
  assert.equal(levelFill('na'), null);
  assert.equal(levelLabel('na'), 'Not tracked');
  assert.equal(levelLabel('out'), 'Almost gone');
});
