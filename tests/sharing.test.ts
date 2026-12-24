/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { openDb } from './phone.ts';
import type { Wire } from '../src/sync/round.ts';

const repo = await import('../src/db/repo.ts');
const { migrate } = await import('../src/db/schema.ts');
const { write } = await import('../src/db/write.ts');
const { start, join, round, waiting } = await import('../src/sync/round.ts');
const { keysFrom, seal, open, newSecret } = await import('../src/sync/crypto.ts');
const { readStates, applyStates, adopt } = await import('../src/db/states.ts');
const pair = await import('../src/sync/pair.ts');

/** What docs/sharing.sql does, in memory. */
class Server {
  token: string | null = null;
  epoch = 'e1';
  seq = 0;
  slots = new Map<string, { rid: string; dev: string; seq: number; body: string }>();
  down = false;
  calls = 0;
  rpc = async (fn: string, a: any): Promise<any> => {
    this.calls++;
    if (this.down) throw new Error('offline');
    if (fn === 'purr_start') this.token ??= a.p_token;
    if (a.p_token !== this.token) throw new Error('wrong household');
    if (fn === 'purr_push') for (const r of a.p_rows) this.slots.set(`${r.rid}/${a.p_dev}`, { rid: r.rid, dev: a.p_dev, body: r.body, seq: ++this.seq });
    if (fn === 'purr_pull') {
      const rows = [...this.slots.values()].filter((s) => s.seq > a.p_after && s.dev !== a.p_dev).sort((x, y) => x.seq - y.seq).slice(0, a.p_limit);
      return { epoch: this.epoch, rows };
    }
    return { epoch: this.epoch };
  };
}
const wire = async (s: Server, secret: string): Promise<Wire> => {
  const k = await keysFrom(secret);
  return { rpc: s.rpc, token: k.token, seal: (a, b) => seal(k, a, b), open: (a, b) => open(k, a, b), write };
};
const phone = async () => {
  const db = openDb();
  await migrate(db);
  return db;
};
const item = (name: string, location_id: string | null, more = {}) => ({
  name, category: 'dairy', kind: 'bought' as const, level: 'full' as const, pct: 100, count: null, size_qty: null, size_unit: null, bought_on: '2026-12-20',
  expires_on: null, opened_on: null, open_life_days: 3, location_id, note: null, added_by: null, ...more,
});
const place = async (db: SQLiteDatabase, path: string) => (await repo.listLocations(db)).find((l) => l.path === path)!.id;
/** Everything shared, clocks and all, in a fixed order. */
const all = async (db: SQLiteDatabase) => {
  const s = await readStates(db);
  const full = s.map((r) => ({ t: r.t, id: r.id, f: Object.keys(r.v).sort().map((k) => [k, r.v[k], (r.c[k] ?? r.c['*'])?.join()]) }));
  return full.sort((a, b) => (a.t + a.id < b.t + b.id ? -1 : 1));
};
const pause = (ms = 3) => new Promise((r) => setTimeout(r, ms));

/** Two phones, each set up on its own with the same two people, then paired. */
async function pairUp() {
  const s = new Server();
  const w = await wire(s, newSecret());
  const [a, b] = [await phone(), await phone()];
  const omarA = await repo.upsertMember(a, { name: 'Omar', coat: 'midnight' });
  await repo.upsertMember(a, { name: 'Priya', coat: 'ginger' });
  await repo.upsertMember(b, { name: 'omar', coat: 'grey' });
  const priyaB = await repo.upsertMember(b, { name: 'Priya', coat: 'ginger' });
  await repo.setSetting(a, 'me', omarA);
  await repo.setSetting(b, 'me', priyaB);
  const milk = await repo.addStock(a, item('Milk', await place(a, 'Fridge › Door')), omarA);
  const curd = await repo.addStock(b, item('Curd', await place(b, 'Fridge › Door')), priyaB);
  await start(a, w);
  await round(a, w);
  await join(b, w);
  await round(b, w);
  await round(a, w);
  return { s, w, a, b, milk, curd };
}

test('joining: one fridge, two cats, everyone’s food', async () => {
  const { a, b } = await pairUp();
  assert.deepEqual(await all(a), await all(b));
  for (const db of [a, b]) {
    assert.deepEqual((await repo.listLocations(db)).filter((l) => l.name === 'Fridge').length, 1);
    assert.deepEqual((await repo.listMembers(db)).map((m) => m.name).sort(), ['Omar', 'Priya']);
    const food = await repo.listActive(db);
    assert.deepEqual(food.map((i) => [i.name, i.location_path]).sort(), [['Curd', 'Fridge › Door'], ['Milk', 'Fridge › Door']]);
  }
  assert.equal((await repo.getMe(b))!.name, 'Priya'); // the same cat, by her new id
  assert.equal(await waiting(a), 0);
  assert.equal(await waiting(b), 0);
});

test('both phones change the same milk with no signal: both changes stay', async () => {
  const { a, b, w, milk } = await pairUp();
  await repo.act(a, milk, { type: 'moved', locationId: await place(a, 'Freezer') }, null);
  await pause();
  await repo.act(b, milk, { type: 'used', level: 'low', pct: 25 }, null);
  for (const db of [b, a, b, a]) await round(db, w);
  assert.deepEqual(await all(a), await all(b));
  const m = (await repo.getStock(a, milk))!;
  assert.deepEqual([m.location_path, m.pct, m.level], ['Freezer', 25, 'low']);
  assert.equal((await repo.listEvents(b, milk)).length, 3);
});

test('finished on one phone, edited on the other: still finished', async () => {
  const { a, b, w, milk } = await pairUp();
  await repo.act(a, milk, { type: 'finished' }, null);
  await pause();
  const was = item('Milk', null);
  await repo.editStock(b, milk, { ...was, note: 'the blue one' }, was, null);
  for (const db of [a, b, a]) await round(db, w);
  const m = (await repo.getStock(b, milk))!;
  assert.deepEqual([m.status, m.note, m.location_path], ['finished', 'the blue one', 'Fridge › Door']);
  assert.deepEqual(await all(a), await all(b));
});

test('a phone whose clock is wrong still can’t block a later change seen by the other', async () => {
  const { a, b, w, milk } = await pairUp();
  await a.runAsync(`UPDATE clock SET ms = ms + 86400000 * 365 WHERE id = ?`, milk); // a year ahead
  await a.runAsync(`UPDATE outbox SET n = 1`);
  await repo.act(a, milk, { type: 'opened' }, null);
  await round(a, w);
  await round(b, w);
  const place2 = await place(b, 'Counter');
  await repo.act(b, milk, { type: 'moved', locationId: place2 }, null);
  await round(b, w);
  await round(a, w);
  assert.equal((await repo.getStock(a, milk))!.location_path, 'Counter');
});

test('signal lost half way: nothing lost, nothing twice', async () => {
  const { s, a, b, w } = await pairUp();
  const id = await repo.addStock(a, item('Ghee', null), null);
  const rpc = s.rpc;
  // the push arrives but its answer doesn't
  w.rpc = (async (fn: string, args: unknown) => {
    const r = await rpc(fn, args);
    if (fn === 'purr_push') throw new Error('lost');
    return r;
  }) as Wire['rpc'];
  await assert.rejects(round(a, w));
  assert.ok((await waiting(a)) > 0);
  w.rpc = rpc as Wire['rpc'];
  for (const db of [a, b, a]) await round(db, w);
  assert.equal((await repo.listActive(b)).filter((i) => i.id === id).length, 1);
  assert.deepEqual(await all(a), await all(b));
});

test('a change made while the last one is on its way is sent next time', async () => {
  const { s, a, b, w, milk } = await pairUp();
  await repo.act(a, milk, { type: 'opened' }, null);
  const rpc = s.rpc;
  let once = true;
  w.rpc = (async (fn: string, args: unknown) => {
    const r = await rpc(fn, args);
    if (fn === 'purr_push' && once) {
      once = false;
      await repo.act(a, milk, { type: 'finished' }, null);
    }
    return r;
  }) as Wire['rpc'];
  await round(a, w); // its loop goes round again and finds the newer change
  await round(b, w);
  assert.equal((await repo.getStock(b, milk))!.status, 'finished');
});

test('a wiped shared list is filled again from the phones', async () => {
  const { s, a, b, w } = await pairUp();
  s.slots.clear();
  s.epoch = 'e2';
  await repo.addStock(b, item('Paneer', null), null);
  for (const db of [a, b, a]) await round(db, w);
  assert.deepEqual(await all(a), await all(b));
  assert.ok(s.slots.size > 10);
});

test('random days: any order of changes and rounds ends with the same list on both phones', async () => {
  const { s, a, b, w, milk, curd } = await pairUp();
  let seed = 99;
  const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  const ids = [milk, curd];
  for (let k = 0; k < 250; k++) {
    const db = rnd(2) ? a : b;
    const known = (await repo.listActive(db)).map((i) => i.id);
    const id = known.length ? known[rnd(known.length)] : null;
    const spots = await repo.listLocations(db);
    const at = spots[rnd(spots.length)].id;
    switch (rnd(9)) {
      case 0: ids.push(await repo.addStock(db, item(`Food ${k}`, at), null)); break;
      case 1: if (id) await repo.act(db, id, { type: 'used', level: 'half', pct: 5 + rnd(90), locationId: at }, null); break;
      case 2: if (id) await repo.act(db, id, { type: 'moved', locationId: at }, null); break;
      case 3: if (id) await repo.act(db, id, { type: 'finished' }, null); break;
      case 4: await repo.act(db, ids[rnd(ids.length)], { type: 'restored' }, null); break;
      case 5: await repo.renameLocation(db, at, `Spot ${k}`); break;
      case 6: await repo.deleteLocation(db, at); break;
      default: s.down = !rnd(4); await round(db, w).catch(() => {}); s.down = false;
    }
  }
  for (const db of [a, b, a, b]) await round(db, w);
  assert.deepEqual(await all(a), await all(b));
  assert.equal(await waiting(a) + (await waiting(b)), 0);
  const calls = s.calls;
  await round(a, w);
  assert.equal(s.calls, calls + 1); // at rest: one question, nothing sent back and forth
});

test('the database holds nothing readable, and a swapped or altered row is refused', async () => {
  const { s, w, a } = await pairUp();
  const text = JSON.stringify([...s.slots.values()]);
  for (const word of ['Milk', 'Priya', 'Fridge', 'dairy', '2026-12-20']) assert.ok(!text.includes(word), word);
  const [x, y] = [...s.slots.values()];
  await assert.rejects(w.open(`${x.rid}/${x.dev}`, y.body));
  const stranger = await wire(s, newSecret());
  await assert.rejects(round(a, stranger), /wrong household/);
});

test('a list kept before sharing existed: every row gets a clock and is sent', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  void DatabaseSync;
  const db = await phone();
  const id = await repo.addStock(db, item('Old rice', null), null);
  const s = new Server();
  const w = await wire(s, newSecret());
  await db.runAsync('DELETE FROM outbox');
  await start(db, w);
  await round(db, w);
  assert.ok([...s.slots.keys()].some((k) => k.startsWith(`stock:${id}`)));
});

test('a backup brought back on a new phone is the same kitchen, and twice is the same as once', async () => {
  const { a, milk } = await pairUp();
  const file = JSON.parse(JSON.stringify(await readStates(a)));
  const c = await phone();
  for (let k = 0; k < 2; k++)
    await write(c, async () => {
      await adopt(c, file);
      await applyStates(c, file, true);
    });
  assert.deepEqual(await all(c), await all(a));
  assert.equal((await repo.getStock(c, milk))!.location_path, 'Fridge › Door');
});

test('invites: link, code or the whole message; never a secret key', () => {
  const p = { url: 'https://abcdefghijklmnopqrst.supabase.co', key: 'sb_publishable_' + randomBytes(16).toString('base64url'), secret: newSecret() };
  const code = pair.encodePairing(p);
  assert.deepEqual(pair.decodePairing(code), p);
  assert.deepEqual(pair.decodePairing(`Join our kitchen: https://x.github.io/purrventory/#join=${code}\nsee you`), p);
  assert.deepEqual(pair.decodePairing(code.replaceAll('~', '%7E')), p);
  assert.equal(pair.decodePairing(code.slice(0, -4)), null);
  assert.equal(pair.projectUrl('https://supabase.com/dashboard/project/abcdefghijklmnopqrst/settings/api-keys'), p.url);
  assert.equal(pair.projectUrl('https://example.com'), null);
  assert.deepEqual(pair.projectKey('sb_secret_abcdefghijkl'), { problem: 'secret' });
  const jwt = (role: string) => ['{"alg":"HS256"}', JSON.stringify({ role }), 'x'].map((x) => Buffer.from(x).toString('base64url')).join('.');
  assert.deepEqual(pair.projectKey(jwt('service_role')), { problem: 'secret' });
  assert.ok('key' in pair.projectKey(jwt('anon')));
});

test('a copy saved before joining, brought back while sharing: still one fridge, and the food in it', async () => {
  const { saveCopy, readCopy, bringBack } = await import('../src/db/backup.ts');
  const s = new Server();
  const w = await wire(s, newSecret());
  const [a, b] = [await phone(), await phone()];
  await repo.upsertMember(a, { name: 'Omar', coat: 'midnight' });
  const priya = await repo.upsertMember(b, { name: 'omar', coat: 'ginger' });
  await repo.addStock(b, item('Curd', await place(b, 'Fridge › Door')), priya);
  const file = await saveCopy(b);
  await start(a, w);
  await round(a, w);
  await join(b, w);
  await round(b, w);
  const copy = readCopy(file);
  assert.ok('copy' in copy);
  await bringBack(b, copy.copy);
  await repo.addStock(a, item('Milk', await place(a, 'Fridge › Door')), null);
  for (const db of [b, a, b, a]) await round(db, w);
  for (const db of [a, b]) {
    assert.equal((await repo.listLocations(db)).filter((l) => l.path === 'Fridge').length, 1);
    assert.equal((await repo.listMembers(db)).length, 1);
    assert.deepEqual((await repo.listActive(db)).map((i) => [i.name, i.location_path]).sort(), [['Curd', 'Fridge › Door'], ['Milk', 'Fridge › Door']]);
  }
  assert.deepEqual(await all(a), await all(b));
});

test('the setup script takes the longest note the app allows', async () => {
  const { readFileSync } = await import('node:fs');
  const limit = Number(/length\(r ->> 'body'\) between 1 and (\d+)/.exec(readFileSync(new URL('../docs/sharing.sql', import.meta.url), 'utf8'))![1]);
  const k = await keysFrom(newSecret());
  const longest = await seal(k, 'x', JSON.stringify({ name: '🥒'.repeat(200), note: '🥒'.repeat(2000), pad: 'x'.repeat(4000) }));
  assert.ok(longest.length < limit / 2, `${longest.length}`);
});

test('an invite this phone has already joined is old news; another one is not', async () => {
  const { isOldNews } = await import('../src/sync/invite.ts');
  const db = await phone();
  const p = { url: 'https://abcdefghijklmnopqrst.supabase.co', key: 'sb_publishable_abcdefghijkl', secret: newSecret() };
  const link = `https://x.example/#join=${pair.encodePairing(p)}`;
  assert.equal(await isOldNews(db, link), false);
  await repo.setSetting(db, 'pairing', JSON.stringify(p));
  assert.equal(await isOldNews(db, link), true);
  assert.equal(await isOldNews(db, `${link}&me=69ad0248-f3be-4a51-9d0c-0a1b2c3d4e5f`), true, 'with the cat of an icon behind it');
  assert.equal(await isOldNews(db, `#join=${pair.encodePairing({ ...p, secret: newSecret() })}`), false);
  await repo.setSetting(db, 'pairing', null); // stopped sharing: the link may start it again
  await repo.setSetting(db, 'pairing_kept', JSON.stringify(p));
  assert.equal(await isOldNews(db, link), false);
});
