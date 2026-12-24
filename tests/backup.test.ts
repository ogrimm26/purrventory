/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { SQLiteDatabase } from 'expo-sqlite';
import { openDb } from './phone.ts';

const repo = await import('../src/db/repo.ts');
const { migrate, SCHEMA_VERSION } = await import('../src/db/schema.ts');
const { saveCopy, readCopy, bringBack, thingsIn } = await import('../src/db/backup.ts');
const { readStates } = await import('../src/db/states.ts');
const { SETUP_SCRIPT } = await import('../src/sync/setupScript.ts');

const phone = async () => {
  const db = openDb();
  await migrate(db);
  return db;
};
const food = (name: string, location_id: string | null = null) => ({
  name, category: 'dairy', kind: 'bought' as const, level: 'full' as const, pct: 100, count: null, size_qty: null, size_unit: null, bought_on: '2026-12-20',
  expires_on: null, opened_on: null, open_life_days: 3, location_id, note: null, added_by: null,
});
const paths = async (db: SQLiteDatabase) => (await repo.listLocations(db)).map((l) => l.path).sort();
const copyOf = async (db: SQLiteDatabase) => {
  const r = readCopy(await saveCopy(db));
  assert.ok('copy' in r);
  return r.copy;
};
const pause = () => new Promise((r) => setTimeout(r, 3));

test('a new phone gets the kitchen back, and a second time changes nothing', async () => {
  const a = await phone();
  const door = (await repo.listLocations(a)).find((l) => l.path === 'Fridge › Door')!.id;
  await repo.upsertMember(a, { name: 'Meera', coat: 'ginger' });
  await repo.addStock(a, food('Milk', door), null);
  await repo.addStock(a, food('Curd'), null);
  const gone = await repo.addStock(a, food('Paneer'), null);
  await repo.act(a, gone, { type: 'finished' }, null);
  const copy = await copyOf(a);
  assert.equal(thingsIn(copy), 2);
  const b = await phone();
  assert.equal((await bringBack(b, copy)).things, 2);
  assert.deepEqual(await bringBack(b, copy), { things: 0, changed: 0 });
  assert.deepEqual(await paths(b), await paths(a));
  assert.deepEqual((await repo.listActive(b)).map((i) => [i.name, i.location_path]).sort(), [['Curd', null], ['Milk', 'Fridge › Door']]);
  assert.equal((await repo.listMembers(b))[0].name, 'Meera');
});

test('an old copy adds what is missing and never undoes a newer change', async () => {
  const a = await phone();
  const milk = await repo.addStock(a, food('Milk'), null);
  const copy = await copyOf(a);
  await pause();
  await repo.act(a, milk, { type: 'finished' }, null);
  const ghee = await repo.addStock(a, food('Ghee'), null);
  assert.deepEqual(await bringBack(a, copy), { things: 0, changed: 0 });
  assert.equal((await repo.getStock(a, milk))!.status, 'finished');
  assert.equal((await repo.getStock(a, ghee))!.status, 'active');
  await a.runAsync('DELETE FROM stock WHERE id = ?', milk);
  await a.runAsync("DELETE FROM clock WHERE tbl = 'stock' AND id = ?", milk);
  await a.runAsync('DELETE FROM outbox');
  assert.equal((await bringBack(a, copy)).things, 1);
  assert.equal((await a.getAllAsync('SELECT * FROM outbox WHERE id = ?', milk)).length, 1); // the other phone may need it too
});

test('places the kitchen renamed or removed don’t come back with an empty phone', async () => {
  const a = await phone();
  const at = async (path: string) => (await repo.listLocations(a)).find((l) => l.path === path)!.id;
  await pause();
  await repo.renameLocation(a, await at('Kitchen shelves'), 'Pantry');
  await repo.deleteLocation(a, await at('Store room'));
  await repo.addStock(a, food('Milk'), null);
  const copy = await copyOf(a);
  const b = await phone();
  await pause();
  const counter = (await repo.listLocations(b)).find((l) => l.path === 'Counter')!.id;
  await repo.addLocation(b, 'Balcony', 'shelf', null); // their own new place stays
  await repo.renameLocation(b, counter, 'Worktop');
  await bringBack(b, copy);
  const got = await paths(b);
  assert.deepEqual(got.filter((p) => !/^(Worktop|Balcony)/.test(p)), await paths(a));
  assert.ok(got.includes('Balcony') && got.includes('Worktop'));
});

test('a phone with food keeps all its places', async () => {
  const a = await phone();
  await pause();
  await repo.renameLocation(a, (await repo.listLocations(a)).find((l) => l.path === 'Store room')!.id, 'Loft');
  const b = await phone();
  await repo.addStock(b, food('Rice'), null);
  await bringBack(b, await copyOf(a));
  assert.ok((await paths(b)).includes('Store room'));
});

test('anything else is refused with a reason, before a thing is written', async () => {
  const a = await phone();
  await repo.addStock(a, food('Milk'), null);
  const text = await saveCopy(a);
  const problem = (t: string) => {
    const r = readCopy(t);
    return 'problem' in r ? r.problem : null;
  };
  assert.equal(problem(` \n${text}\n`), null);
  for (const t of ['', 'hello', '[]', 'null', '{"app":"other","version":1,"rows":[]}']) assert.match(problem(t)!, /isn’t a Purrventory copy/);
  assert.match(problem(text.slice(0, -40))!, /missing/);
  assert.match(problem(JSON.stringify({ ...JSON.parse(text), version: SCHEMA_VERSION + 1 }))!, /newer version/);
  const bad = JSON.parse(text);
  bad.rows[0].v.name = { a: 1 };
  assert.match(problem(JSON.stringify(bad))!, /damaged/);
});

test('settings of this phone and the invite stay out of the copy', async () => {
  const a = await phone();
  await repo.setSetting(a, 'pairing', '{"secret":"abc-secret"}');
  await repo.setSetting(a, 'theme', 'dark');
  const text = await saveCopy(a);
  assert.ok(!text.includes('abc-secret') && !text.includes('theme'));
  assert.ok((await readStates(a)).length > 0);
});

test('the script on the Copy button is the one in docs/sharing.sql', () => {
  assert.equal(SETUP_SCRIPT, readFileSync(new URL('../docs/sharing.sql', import.meta.url), 'utf8'));
});
