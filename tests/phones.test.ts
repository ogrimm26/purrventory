/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { openDb } from './phone.ts';
import type { Wire } from '../src/sync/round.ts';

const repo = await import('../src/db/repo.ts');
const P = await import('../src/db/phones.ts');
const { migrate } = await import('../src/db/schema.ts');
const { write } = await import('../src/db/write.ts');
const { start, join, round, waiting } = await import('../src/sync/round.ts');
const { keysFrom, seal, open, newSecret } = await import('../src/sync/crypto.ts');
const { readStates } = await import('../src/db/states.ts');
const { saveCopy, readCopy } = await import('../src/db/backup.ts');

/** What docs/sharing.sql does, in memory. */
async function wire(): Promise<Wire> {
  let seq = 0;
  const slots = new Map<string, any>();
  const rpc = async (fn: string, a: any): Promise<any> => {
    if (fn === 'purr_push') for (const r of a.p_rows) slots.set(`${r.rid}/${a.p_dev}`, { ...r, dev: a.p_dev, seq: ++seq });
    const rows = [...slots.values()].filter((s) => s.seq > a.p_after && s.dev !== a.p_dev).sort((x, y) => x.seq - y.seq).slice(0, a.p_limit);
    return { epoch: 'e1', rows };
  };
  const k = await keysFrom(newSecret());
  return { rpc, token: k.token, seal: (a, b) => seal(k, a, b), open: (a, b) => open(k, a, b), write };
}
const phone = async (...cats: string[]) => {
  const db = openDb();
  await migrate(db);
  for (const name of cats) await repo.upsertMember(db, { name, coat: 'ginger' });
  if (cats.length) await repo.setSetting(db, 'me', (await repo.listMembers(db))[0].id);
  return db;
};
const cat = (name: string) => ({ id: randomUUID(), name, coat: 'grey' });
const me = async (db: SQLiteDatabase) => (await repo.getMe(db))?.name;
const names = async (db: SQLiteDatabase) => (await repo.listMembers(db)).map((m) => m.name).sort();
const paired = (db: SQLiteDatabase) => repo.setSetting(db, 'pairing', '{}');
const named = async (db: SQLiteDatabase, name: string) => (await repo.listMembers(db)).find((m) => m.name === name)!;
const food = (db: SQLiteDatabase, name: string, by: string | null) =>
  repo.addStock(db, { name, category: 'dairy', kind: 'bought', level: 'full', pct: 100, count: null, size_qty: null, size_unit: null, bought_on: '2026-12-20', expires_on: null, opened_on: null, open_life_days: null, location_id: null, note: null, added_by: by }, by);

/** The first phone shares, the second joins. */
async function shareWith(a: SQLiteDatabase, b: SQLiteDatabase) {
  const w = await wire();
  await start(a, w);
  await paired(a);
  await round(a, w);
  await join(b, w);
  await paired(b);
  const meet = async () => {
    for (const db of [a, b, a, b]) await round(db, w);
  };
  return { w, meet };
}
/** The version before: no phone says which cat it is. */
async function asBefore(db: SQLiteDatabase) {
  await db.execAsync(`DELETE FROM phones; DELETE FROM clock WHERE tbl = 'phones'; DELETE FROM outbox WHERE tbl = 'phones'`);
}

test('a new phone joins: the first one’s cat is spoken for, and it gets its own', async () => {
  const [a, b] = [await phone('Omar'), await phone()];
  const { meet } = await shareWith(a, b);
  assert.deepEqual(await P.catsElsewhere(b), [(await named(b, 'Omar')).id]);
  assert.equal(await P.mustChoose(b), true);
  await P.beCat(b, cat('Priya'));
  await meet();
  assert.deepEqual([await me(a), await me(b)], ['Omar', 'Priya']);
  assert.deepEqual([await P.catsElsewhere(a), await P.catsElsewhere(b)], [[(await named(a, 'Priya')).id], [(await named(a, 'Omar')).id]]);
  assert.deepEqual([await P.sameCat(a), await P.sameCat(b)], [null, null]);
  // changing the owner on one phone leaves the other alone
  await repo.upsertMember(b, { ...(await named(b, 'Priya')), name: 'Pri' });
  await meet();
  assert.deepEqual([await me(a), await me(b)], ['Omar', 'Pri']);
});

test('a phone that comes with a cat of its own isn’t asked; one with the same name is', async () => {
  const [a, b] = [await phone('Omar', 'Priya'), await phone('priya')];
  await shareWith(a, b);
  assert.equal(await P.mustChoose(b), false);
  assert.equal(await me(b), 'Priya');
  const [c, d] = [await phone('Omar'), await phone('Omar')];
  await shareWith(c, d);
  assert.equal(await P.mustChoose(d), true);
});

test('two phones that were already one cat: both notice, and either can leave with what it did', async () => {
  for (const leaver of [0, 1]) {
    const [a, b] = [await phone('Omar'), await phone()];
    const omar = await named(a, 'Omar');
    await food(a, 'Milk', omar.id);
    const { w, meet } = await shareWith(a, b);
    await repo.setSetting(b, 'me', omar.id); // "Which cat is you?" with one cat to tap
    await food(b, 'Curd', omar.id);
    await repo.upsertMember(b, { ...omar, name: 'Priya' }); // and then "tap to edit"
    await meet();
    assert.deepEqual([await me(a), await me(b)], ['Priya', 'Priya']); // what they saw
    assert.deepEqual([(await P.sameCat(a))?.name, (await P.sameCat(b))?.name], ['Priya', 'Priya']);
    const db = [a, b][leaver];
    await P.beCat(db, cat(leaver ? 'Meera' : 'Omar'));
    for (const x of [a, b, a, b]) await round(x, w);
    assert.deepEqual([await me(a), await me(b)], leaver ? ['Priya', 'Meera'] : ['Omar', 'Priya']);
    assert.deepEqual([await P.sameCat(a), await P.sameCat(b)], [null, null]);
    for (const x of [a, b]) {
      const by = Object.fromEntries(await Promise.all((await repo.listActive(x)).map(async (i) => [i.name, (await repo.listEvents(x, i.id))[0].member_name])));
      assert.deepEqual(by, { Milk: await me(a), Curd: await me(b) });
      const added = await x.getAllAsync('SELECT s.name, m.name AS who FROM stock s JOIN members m ON m.id = s.added_by ORDER BY s.name');
      assert.deepEqual(added, [{ name: 'Curd', who: await me(b) }, { name: 'Milk', who: await me(a) }]);
    }
    assert.equal((await waiting(a)) + (await waiting(b)), 0);
  }
});

test('only one of the two has the new version: whichever it is, it notices and can leave', async () => {
  for (const newer of [0, 1]) {
    const [a, b] = [await phone('Omar'), await phone()];
    const { w } = await shareWith(a, b);
    const omar = await named(a, 'Omar');
    await repo.setSetting(b, 'me', omar.id);
    await repo.upsertMember(b, { ...omar, name: 'Priya' });
    for (const x of [b, a]) await round(x, w);
    for (const x of [a, b]) await asBefore(x);
    const db = [a, b][newer];
    assert.equal((await P.sameCat(db))?.name, 'Priya');
    await P.beCat(db, cat('Meera'));
    assert.equal(await P.sameCat(db), null);
    for (const x of [db, a, b]) await round(x, w);
    assert.deepEqual([await me(a), await me(b)], newer ? ['Priya', 'Meera'] : ['Meera', 'Priya']);
    assert.deepEqual(await names(a), ['Meera', 'Priya']);
  }
});

test('one person, two phones: said once, and never asked again', async () => {
  const [a, b] = [await phone('Omar'), await phone()];
  const { meet } = await shareWith(a, b);
  await P.beCat(b, await named(b, 'Omar'), true);
  await meet();
  assert.equal(await P.sameCat(b), null);
  assert.equal((await P.sameCat(a))?.name, 'Omar');
  await P.beCat(a, await named(a, 'Omar'), true);
  await meet();
  assert.deepEqual([await P.sameCat(a), await P.sameCat(b)], [null, null]);
  assert.deepEqual([await me(a), await me(b)], ['Omar', 'Omar']);
});

test('a phone that lost its list joins again as itself: its old self is forgotten', async () => {
  const [a, b] = [await phone('Omar', 'Priya'), await phone()];
  const { w, meet } = await shareWith(a, b);
  await P.beCat(b, await named(b, 'Priya'));
  await meet();
  const c = await phone();
  await join(c, w);
  await paired(c);
  assert.equal((await P.catsElsewhere(c)).length, 2);
  await P.beCat(c, await named(c, 'Priya'), true);
  for (const x of [c, a, c]) await round(x, w);
  assert.deepEqual(await P.catsElsewhere(c), [(await named(a, 'Omar')).id]);
  assert.deepEqual([await me(a), await P.sameCat(a), await P.sameCat(c)], ['Omar', null, null]);
});

test('switching to another cat takes nothing along, and no phone is mentioned without sharing', async () => {
  const a = await phone('Omar', 'Priya');
  const omar = await named(a, 'Omar');
  const milk = await food(a, 'Milk', omar.id);
  await P.beCat(a, await named(a, 'Priya'));
  assert.equal((await repo.listEvents(a, milk))[0].member_name, 'Omar');
  assert.deepEqual([await P.catsElsewhere(a), await P.sameCat(a)], [[], null]);
});

test('a saved copy says nothing about phones', async () => {
  const [a, b] = [await phone('Omar'), await phone()];
  await shareWith(a, b);
  assert.ok((await readStates(a)).some((r) => r.t === 'phones'));
  const r = readCopy(await saveCopy(a));
  assert.ok('copy' in r && r.copy.rows.length && !r.copy.rows.some((x) => x.t === 'phones'));
});
