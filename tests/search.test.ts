/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from './phone.ts';

const repo = await import('../src/db/repo.ts');
const { migrate } = await import('../src/db/schema.ts');

const phone = async () => {
  const db = openDb();
  await migrate(db);
  return db;
};
const item = (name: string, more = {}) => ({
  name, category: 'other', kind: 'bought' as const, level: 'full' as const, pct: 100, count: null, size_qty: null, size_unit: null, bought_on: '2026-12-20',
  expires_on: null, opened_on: null, open_life_days: 3, location_id: null, note: null, added_by: null, ...more,
});
const names = (xs: { name: string }[]) => xs.map((x) => x.name);

test('search: at home by default, gone things on request and after what is at home', async () => {
  const db = await phone();
  await repo.addStock(db, item('Tamatar'), null, 'home');
  await repo.addStock(db, item('Tomatoes'), null, 'gone');
  await repo.act(db, 'gone', { type: 'finished' }, null);
  await repo.addStock(db, item('Khari', { note: 'goes with tomato soup' }), null, 'note');
  assert.deepEqual(names(await repo.searchStock(db, 'tomato')).sort(), ['Khari', 'Tamatar']);
  const all = await repo.searchStock(db, 'TOMATOES ', true);
  assert.equal(all.length, 3);
  assert.equal(all[2].name, 'Tomatoes');
  assert.deepEqual(await repo.searchStock(db, '  '), []);
  assert.deepEqual(await repo.searchStock(db, '%'), []);
});

test('you already have this: under another name, but not this one itself', async () => {
  const db = await phone();
  await repo.addStock(db, item('Amul Taaza milk', { expires_on: '2099-01-02' }), null, 'later');
  await repo.addStock(db, item('दूध', { expires_on: '2099-01-01' }), null, 'first');
  await repo.addStock(db, item('Coconut milk'), null, 'other');
  assert.deepEqual((await repo.findSameName(db, 'Milk')).map((x) => x.id), ['first', 'later']);
  assert.deepEqual((await repo.findSameName(db, 'Milk', 'first')).map((x) => x.id), ['later']);
  assert.deepEqual(await repo.findSameName(db, ' '), []);
});

test('suggestions come from the newest pack, not the last one touched', async () => {
  const db = await phone();
  await repo.addStock(db, item('Atta', { size_qty: 1000, size_unit: 'g' }), null, 'old');
  await repo.addStock(db, item('atta', { size_qty: 5000, size_unit: 'g', expires_on: '2027-04-19', expires_guess: 1 }), null, 'new');
  await repo.addStock(db, item('Rice'), null, 'rice');
  await db.runAsync(`UPDATE stock SET created_at = '2026-01-01T00:00:00.000Z' WHERE id = 'old'`);
  await db.runAsync(`UPDATE stock SET created_at = '2026-06-01T00:00:00.000Z' WHERE id = 'new'`);
  await new Promise((r) => setTimeout(r, 3));
  await repo.act(db, 'old', { type: 'finished' }, null); // touched last
  const recent = await repo.recentNames(db);
  assert.deepEqual(names(recent), ['atta', 'Rice']);
  assert.deepEqual(recent[0], { name: 'atta', category: 'other', location_id: null, open_life_days: 3, kind: 'bought', size_qty: 5000, size_unit: 'g', bought_on: '2026-12-20', expires_on: '2027-04-19', expires_guess: 1 });
  assert.deepEqual(names(await repo.suggestNames(db, 'AT')), ['atta']);
  assert.deepEqual(await repo.suggestNames(db, '_'), []);
  assert.equal((await repo.recentNames(db, 1)).length, 1);
});

test('three thousand finished packs are searched without a wait', async () => {
  const db = await phone();
  const foods = ['Tomatoes', 'Amul Taaza milk', 'Kanda', 'Toor dal', 'Britannia brown bread', 'Paneer', 'Curry leaves', 'Mango pickle'];
  await db.execAsync('BEGIN');
  for (let i = 0; i < 3000; i++)
    await db.runAsync(`INSERT INTO stock (id, name, bought_on, status, created_at, updated_at) VALUES (?, ?, '2026-01-01', 'finished', ?, ?)`, `s${i}`, `${foods[i % 8]} ${i % 40}`, `t${i}`, `t${i}`);
  await db.execAsync('COMMIT');
  await repo.searchStock(db, 'x', true);
  const t = performance.now();
  assert.equal((await repo.searchStock(db, 'pyaaz', true)).length, 100);
  const ms = performance.now() - t;
  assert.ok(ms < 150, `${ms} ms`); // a few ms here; the room is for a busy machine
  console.log(`# search over 3000: ${ms.toFixed(1)} ms`);
});
