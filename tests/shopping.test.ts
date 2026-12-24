/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SQLiteDatabase } from 'expo-sqlite';
import { openDb } from './phone.ts';

const repo = await import('../src/db/repo.ts');
const shop = await import('../src/db/shopping.ts');
const { migrate } = await import('../src/db/schema.ts');
const { write } = await import('../src/db/write.ts');
const { readStates, applyStates } = await import('../src/db/states.ts');
const { addDays, today } = await import('../src/domain/expiry.ts');
const { guessLife } = await import('../src/domain/life.ts');

const phone = async () => {
  const db = openDb();
  await migrate(db);
  return db;
};
/** Everything one phone has, to the other, and back. */
const meet = async (a: SQLiteDatabase, b: SQLiteDatabase) => {
  const from = await readStates(a);
  await write(b, () => applyStates(b, from));
  const back = await readStates(b);
  await write(a, () => applyStates(a, back));
};
const pause = (ms = 3) => new Promise((r) => setTimeout(r, ms));
const place = async (db: SQLiteDatabase, path: string) => (await repo.listLocations(db)).find((l) => l.path === path)!.id;
const item = (name: string, more = {}) => ({
  name, category: 'dairy', kind: 'bought' as const, level: 'full' as const, pct: 100, count: null, size_qty: null, size_unit: null, bought_on: today(),
  expires_on: null, opened_on: null, open_life_days: 3, location_id: null, note: null, added_by: null, ...more,
});
const names = (xs: { name: string }[]) => xs.map((x) => x.name);
const view = async (db: SQLiteDatabase, id: string) => (await repo.getStock(db, id))!;
const LOW = { level: 'low' as const, pct: 20 };

test('commas, spaces and new lines', () => {
  assert.deepEqual(shop.splitNames(' milk,  brown   bread ,,eggs\n दूध,'), ['Milk', 'Brown bread', 'Eggs', 'दूध']);
  assert.deepEqual(shop.splitNames(' , '), []);
});

test('adding: once per food, in the order typed, with who and what kind', async () => {
  const db = await phone();
  const priya = await repo.upsertMember(db, { name: 'Priya', coat: 'ginger' });
  assert.equal((await shop.addToList(db, [{ name: 'Milk' }, { name: 'Onions' }, { name: 'milk' }], priya)).length, 2);
  assert.equal((await shop.addToList(db, [{ name: 'Doodh' }, { name: 'Kanda' }], null)).length, 0);
  const { need } = await shop.listShopping(db);
  assert.deepEqual(need.map((r) => [r.name, r.category, r.why, r.added_name]), [['Milk', 'dairy', 'typed', 'Priya'], ['Onions', 'produce', 'typed', 'Priya']]);
});

test('ticked, put back, removed and undone', async () => {
  const db = await phone();
  const [milk] = await shop.addToList(db, [{ name: 'Milk' }, { name: 'Eggs' }], null);
  await shop.setShopping(db, [milk], 'got');
  let l = await shop.listShopping(db);
  assert.deepEqual([names(l.need), names(l.got)], [['Eggs'], ['Milk']]);
  await shop.setShopping(db, [milk], 'removed');
  l = await shop.listShopping(db);
  assert.deepEqual([names(l.need), names(l.got)], [['Eggs'], []]);
  await shop.setShopping(db, [milk], 'got');
  assert.deepEqual(names((await shop.listShopping(db)).got), ['Milk']);
});

test('finishing the last one puts it on the list, and undo takes both back', async () => {
  const db = await phone();
  const milk = await repo.addStock(db, item('Milk'), null);
  const listed = await shop.finishStock(db, [await view(db, milk)], null);
  assert.equal(listed.length, 1);
  let l = await shop.listShopping(db);
  assert.deepEqual(l.need.map((r) => [r.name, r.why]), [['Milk', 'finished']]);
  assert.deepEqual(l.low, []); // on the list, so not suggested too
  await shop.undoFinish(db, [milk], listed, null);
  l = await shop.listShopping(db);
  assert.deepEqual([l.need, l.low], [[], []]);
  assert.equal((await view(db, milk)).status, 'active');
  // taken back, not refused: it is listed again the next time
  assert.equal((await shop.finishStock(db, [await view(db, milk)], null)).length, 1);
});

test('finishing adds nothing for cooked food, food there is more of, or food on the list', async () => {
  const db = await phone();
  const add = async (name: string, more = {}) => view(db, await repo.addStock(db, item(name, more), null));
  assert.deepEqual(await shop.finishStock(db, [await add('Rajma', { kind: 'prepped', category: 'prep' })], null), []);
  const curd = await add('Curd');
  await add('Dahi');
  assert.deepEqual(await shop.finishStock(db, [curd], null), []);
  await shop.addToList(db, [{ name: 'Eggs' }], null);
  assert.deepEqual(await shop.finishStock(db, [await add('Egg')], null), []);
  // two packs of one food finished together are one thing to buy; a pack that has gone off is no help
  await add('Paneer', { expires_on: addDays(today(), -3) });
  assert.equal((await shop.finishStock(db, [await add('Paneer'), await add('Paneer')], null)).length, 1);
});

test('suggestions: low without a fuller pack, the last of a count, finished and thrown out', async () => {
  const db = await phone();
  const add = (name: string, more = {}) => repo.addStock(db, item(name, more), null);
  await add('Milk', LOW);
  await add('Ghee', LOW);
  await add('Ghee');
  await add('Eggs', { count: 1, category: 'meat' });
  await add('Leftover dal', { ...LOW, kind: 'prepped', category: 'prep' });
  await repo.act(db, await add('Bread'), { type: 'finished' }, null);
  await repo.act(db, await add('Curd'), { type: 'discarded' }, null);
  const old = await add('Tea');
  await repo.act(db, old, { type: 'finished' }, null);
  await db.runAsync(`UPDATE stock SET updated_at = ? WHERE id = ?`, new Date(Date.now() - 15 * 86_400_000).toISOString(), old);
  const { low } = await shop.listShopping(db);
  assert.deepEqual(low.map((x) => [x.name, x.why]).sort(), [['Bread', 'finished'], ['Curd', 'gone'], ['Eggs', 'low'], ['Milk', 'low']]);
  await shop.addToList(db, low, null);
  const l = await shop.listShopping(db);
  assert.equal(l.need.length, 4);
  assert.deepEqual(l.low, []);
  assert.equal(l.need.find((r) => r.name === 'Milk')!.have.length, 1);
});

test('a suggestion taken off the list stays away until the food is used again', async () => {
  const db = await phone();
  const milk = await repo.addStock(db, item('Milk', LOW), null);
  await pause();
  const ids = await shop.addToList(db, (await shop.listShopping(db)).low, null);
  await shop.setShopping(db, ids, 'removed');
  assert.deepEqual((await shop.listShopping(db)).low, []);
  await pause();
  await repo.act(db, milk, { type: 'used', level: 'out', pct: 5 }, null);
  assert.deepEqual(names((await shop.listShopping(db)).low), ['Milk']);
});

test('usually bought: three times or more, none at home', async () => {
  const db = await phone();
  const buy = (name: string) => repo.addStock(db, item(name), null);
  for (const n of ['Bananas', 'Banana', 'Kela', 'Paneer', 'Paneer', 'Curd', 'Curd', 'Curd']) await buy(n);
  await db.runAsync(`UPDATE stock SET status = 'finished', updated_at = '2026-01-01T00:00:00.000Z' WHERE name != 'Curd'`);
  assert.equal((await shop.listShopping(db)).usual.length, (await import('../src/domain/foodMatch.ts')).sameFood('Banana', 'Kela') ? 1 : 0);
  await db.runAsync(`UPDATE stock SET status = 'finished', updated_at = '2026-01-01T00:00:00.000Z'`);
  assert.ok(names((await shop.listShopping(db)).usual).includes('Curd'));
});

test('unpacking: as last time, else as the Add form guesses', async () => {
  const db = await phone();
  const door = await place(db, 'Fridge › Door');
  const freezer = await place(db, 'Freezer');
  await repo.act(db, await repo.addStock(db, item('Milk', { location_id: door, open_life_days: 9, size_qty: 500, size_unit: 'ml' }), null), { type: 'finished' }, null);
  await repo.act(db, await repo.addStock(db, item('Chicken', { category: 'meat', location_id: freezer }), null), { type: 'finished' }, null);
  const spoilt = await repo.addStock(db, item('Curd', { expires_on: addDays(today(), -2) }), null);
  await repo.addStock(db, item('Paneer', { expires_on: addDays(today(), -2), expires_guess: 1 }), null); // only our guess: not "old"
  await shop.addToBasket(db, ['Milk', 'Chicken', 'Curd', 'Paneer', 'Aloo', 'Zorblax'], null);
  const by = Object.fromEntries((await shop.listUnpack(db)).map((x) => [x.name, x]));
  assert.deepEqual([by.Milk.location_id, by.Milk.open_life_days, by.Milk.size_qty, by.Milk.days], [door, 9, 500, guessLife('Milk', 'dairy')]);
  assert.deepEqual([by.Chicken.location_id, by.Chicken.days], [freezer, null]);
  assert.deepEqual([by.Curd.old, by.Paneer.old], [[{ id: spoilt, name: 'Curd' }], []]);
  assert.equal(by.Aloo.location_id, await place(db, 'Counter'));
  assert.deepEqual([by.Zorblax.category, by.Zorblax.days, by.Zorblax.location_id], ['other', null, await place(db, 'Kitchen shelves')]);
});

test('put away, undone, put away again', async () => {
  const db = await phone();
  const spoilt = await repo.addStock(db, item('Curd', { expires_on: addDays(today(), -2) }), null);
  const [curd] = await shop.addToList(db, [{ name: 'Curd' }, { name: 'Bread' }], null);
  await shop.addToBasket(db, ['curd', 'Bread', 'Eggs'], null); // two ticked, one new
  const things = await shop.listUnpack(db);
  assert.equal(things.length, 3);
  const done = await shop.putAway(db, things, [spoilt], null);
  assert.equal(done.stock.length, 3);
  const s = await view(db, curd);
  assert.deepEqual([s.name, s.expires_on, s.expires_guess, s.bought_on], ['Curd', addDays(today(), guessLife('Curd', 'dairy')!), 1, today()]);
  assert.equal((await view(db, spoilt)).status, 'discarded');
  assert.deepEqual((await shop.listShopping(db)).got, []);

  await shop.undoPutAway(db, done, null);
  assert.deepEqual(names(await repo.listActive(db)), ['Curd']); // the old one
  assert.equal((await shop.listShopping(db)).got.length, 3);

  await shop.putAway(db, (await shop.listUnpack(db)).map((x) => ({ ...x, days: null })), [], null);
  assert.equal((await repo.listActive(db)).length, 4);
  assert.deepEqual([(await view(db, curd)).expires_on, (await view(db, curd)).expires_guess], [null, 0]);
});

test('both phones put the same shopping away: one item each', async () => {
  const [a, b] = [await phone(), await phone()];
  await shop.addToBasket(a, ['Milk', 'Bread'], null);
  await meet(a, b);
  const [atA, atB] = [await shop.listUnpack(a), await shop.listUnpack(b)];
  await shop.putAway(a, atA, [], null);
  await pause();
  await shop.putAway(b, atB, [], null);
  await meet(a, b);
  for (const db of [a, b]) {
    assert.deepEqual(names(await repo.listActive(db)).sort(), ['Bread', 'Milk']);
    assert.deepEqual((await shop.listShopping(db)).got, []);
  }
  // a page still open on the other phone: nothing is added twice
  assert.deepEqual((await shop.putAway(b, atB, [], null)).stock, []);
  assert.equal((await repo.listActive(b)).length, 2);
});

test('ticked on one phone after the other put it away: it stays away', async () => {
  const [a, b] = [await phone(), await phone()];
  const [milk] = await shop.addToList(a, [{ name: 'Milk' }], null);
  await meet(a, b);
  await shop.setShopping(a, [milk], 'got');
  await shop.putAway(a, await shop.listUnpack(a), [], null);
  await pause();
  await shop.setShopping(b, [milk], 'got');
  await meet(a, b);
  for (const db of [a, b]) {
    const l = await shop.listShopping(db);
    assert.deepEqual([l.need, l.got], [[], []]);
    assert.equal((await repo.listActive(db)).length, 1);
  }
});

test('the same food from both phones is one row, and an action goes to both', async () => {
  const [a, b] = [await phone(), await phone()];
  await shop.addToList(a, [{ name: 'Milk' }], null);
  await pause();
  await shop.addToList(b, [{ name: 'doodh' }], null);
  await meet(a, b);
  const [ra] = (await shop.listShopping(a)).need;
  const [rb] = (await shop.listShopping(b)).need;
  assert.deepEqual(ra.ids, rb.ids);
  assert.equal(ra.ids.length, 2);
  await shop.setShopping(a, ra.ids, 'got');
  const done = await shop.putAway(a, await shop.listUnpack(a), [], null);
  assert.deepEqual([done.stock.length, done.list.length], [1, 2]);
  await meet(a, b);
  assert.deepEqual((await shop.listShopping(b)).need, []);
  assert.deepEqual(names(await repo.listActive(b)), ['Milk']);
});

test('bought through the Add form: off the list, whatever it was called there', async () => {
  const db = await phone();
  await shop.addToList(db, [{ name: 'Kanda' }, { name: 'Milk' }], null);
  await shop.boughtFood(db, 'Onions');
  assert.deepEqual(names((await shop.listShopping(db)).need), ['Milk']);
});

test('a week after shopping, food we only guessed about is never called gone off', async () => {
  const db = await phone();
  const monday = addDays(today(), -6);
  for (const name of ['Eggs', 'Butter', 'Ghee', 'Cheese', 'Tea', 'Coffee', 'Milk', 'Bread', 'Paneer', 'Curd']) await shop.addToBasket(db, [name], null);
  const done = await shop.putAway(db, await shop.listUnpack(db), [], null);
  await db.runAsync(`UPDATE stock SET bought_on = ?, expires_on = date(expires_on, '-6 days')`, monday);
  for (const id of done.stock) await repo.act(db, id, { type: 'used', level: 'half', pct: 60 }, null);
  await db.runAsync(`UPDATE stock SET opened_on = ?`, addDays(monday, 1));
  const food = await repo.listActive(db);
  assert.equal(food.length, 10);
  assert.deepEqual(food.filter((i) => i.freshness === 'expired' || i.freshness === 'today').map((i) => i.name), []);
  assert.deepEqual(names(food.filter((i) => i.check)).sort(), ['Bread', 'Curd', 'Milk', 'Paneer']);
});
