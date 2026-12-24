/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from './phone.ts';

const { migrate } = await import('../src/db/schema.ts');
const { listActive } = await import('../src/db/repo.ts');
const { listShopping } = await import('../src/db/shopping.ts');
const { addSampleFood } = await import('../src/db/demo.ts');
const { ideas } = await import('../src/domain/meals.ts');

test('the sample kitchen shows every state, a list and something to cook', async () => {
  const db = openDb();
  await migrate(db);
  await addSampleFood(db, null);
  const all = await listActive(db);
  const named = (f: (i: (typeof all)[number]) => boolean) => all.filter(f).map((i) => i.name);
  assert.deepEqual(named((i) => i.freshness === 'expired'), ['Curd', 'Leftover dal']);
  assert.deepEqual(named((i) => i.check), ['Fresh cream']);
  assert.ok(all.every((i) => i.location_path && !(i.check && i.freshness === 'expired')));
  assert.deepEqual((await listShopping(db)).need.map((r) => r.name), ['Eggs', 'Onions']);
  assert.ok(ideas(all).length > 0);
});
