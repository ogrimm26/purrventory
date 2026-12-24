/// <reference types="node" />
import { beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import type { SQLiteDatabase } from 'expo-sqlite';
import { openDb } from './phone.ts';

// a browser tab, as far as the engine looks at one
const tab = Object.assign(new EventTarget(), {});
Object.assign(globalThis, { window: tab, document: { visibilityState: 'visible' } });

const repo = await import('../src/db/repo.ts');
const { migrate } = await import('../src/db/schema.ts');
const E = await import('../src/sync/engine.ts');

const URL_ = 'https://abcdefghijklmnopqrst.supabase.co';
const KEY = 'sb_publishable_0123456789abcdef';

/** The project: what docs/sharing.sql does, behind fetch. `mode` is how it answers. */
const srv = { token: null as string | null, epoch: 1, seq: 0, slots: new Map<string, any>(), mode: 'ok' as 'ok' | 'down' | 'asleep' | 'lost' | 'held', calls: 0, release: () => {} };
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
globalThis.fetch = (async (url: string, init: RequestInit) => {
  srv.calls++;
  const fn = String(url).split('/').at(-1);
  const a = JSON.parse(String(init.body));
  if (srv.mode === 'down') throw new TypeError('Failed to fetch');
  if (srv.mode === 'asleep') return answer(540, { message: 'project paused' });
  if (srv.mode === 'held')
    await new Promise<void>((ok, no) => {
      srv.release = ok;
      init.signal!.addEventListener('abort', () => no(new Error('aborted')));
    });
  if (fn === 'purr_start') srv.token ??= a.p_token;
  if (srv.mode === 'lost') throw new TypeError('Failed to fetch');
  if (a.p_token !== srv.token) return answer(403, { message: 'purr: wrong household' });
  if (fn === 'purr_push') for (const r of a.p_rows) srv.slots.set(`${r.rid}/${a.p_dev}`, { ...r, dev: a.p_dev, seq: ++srv.seq });
  const rows = [...srv.slots.values()].filter((s) => s.seq > a.p_after && s.dev !== a.p_dev).sort((x, y) => x.seq - y.seq).slice(0, a.p_limit);
  return answer(200, fn === 'purr_pull' ? { epoch: `e${srv.epoch}`, rows } : { epoch: `e${srv.epoch}` });
}) as typeof fetch;
const wipe = () => {
  srv.token = null;
  srv.slots.clear();
  srv.epoch++;
};

// real scrambling runs beside the test, slower when the computer is busy: count what is under way
let work = 0;
for (const f of ['digest', 'encrypt', 'decrypt', 'importKey'] as const) {
  const real = crypto.subtle[f].bind(crypto.subtle) as (...a: unknown[]) => Promise<unknown>;
  Object.defineProperty(crypto.subtle, f, { value: (...a: unknown[]) => (work++, real(...a).finally(() => work--)) });
}
/** Let what is under way finish, then move the clock. */
const settle = async () => {
  for (let still = 0; still < 40; still = work ? 0 : still + 1) await new Promise((r) => setImmediate(r));
};
const wait = async (ms: number) => {
  await settle();
  mock.timers.tick(ms);
  await settle();
};
const phone = async () => {
  const db = openDb();
  await migrate(db);
  return db;
};
const state = () => {
  const s = E.syncState();
  assert.ok(s.on);
  return s;
};
const milk = (db: SQLiteDatabase, name = 'Milk') =>
  repo.addStock(db, { name, category: 'dairy', kind: 'bought', level: 'full', pct: 100, count: null, size_qty: null, size_unit: null, bought_on: '2026-12-20', expires_on: null, opened_on: null, open_life_days: null, location_id: null, note: null, added_by: null }, null);

mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-12-24T09:00:00Z') });
beforeEach(() => {
  wipe();
  srv.mode = 'ok';
});

test('sharing starts, sends, and says it is up to date', async () => {
  const db = await phone();
  await repo.upsertMember(db, { name: 'Omar', coat: 'midnight' });
  await E.startSharing(db, URL_, KEY);
  await wait(1);
  assert.equal(state().state, 'ok');
  assert.ok(srv.slots.size > 5);
  await milk(db);
  await wait(900);
  assert.ok([...srv.slots.keys()].some((k) => k.startsWith('stock:')));
  await E.stopSharing(db);
  assert.deepEqual(E.syncState(), { on: false });
});

test('opened with no signal: says so with what waits, tries less and less often, and catches up', async () => {
  const db = await phone();
  await E.startSharing(db, URL_, KEY);
  await wait(1);
  srv.mode = 'down';
  await milk(db);
  E.begin(db); // the app opened again
  await wait(1);
  assert.deepEqual([state().state, state().last], ['offline', null]);
  assert.ok(state().waiting > 0);
  const before = srv.calls;
  for (let k = 0; k < 12; k++) await wait(20_000);
  assert.ok(srv.calls - before <= 5, String(srv.calls - before));
  assert.ok(state().misses >= 3);
  assert.equal(state().state, 'offline'); // never "busy" for a try nobody asked for
  srv.mode = 'ok';
  tab.dispatchEvent(new Event('online'));
  await wait(1);
  assert.deepEqual([state().state, state().waiting, state().misses], ['ok', 0, 0]);
  await E.stopSharing(db);
});

test('a paused project, and "Try again"', async () => {
  const db = await phone();
  await E.startSharing(db, URL_, KEY);
  srv.mode = 'asleep';
  await wait(1);
  assert.equal(state().state, 'asleep');
  srv.mode = 'ok';
  E.syncNow();
  assert.equal(state().state, 'busy');
  await wait(1);
  assert.equal(state().state, 'ok');
  await E.stopSharing(db);
});

test('two quick begins make one loop', async () => {
  const db = await phone();
  await E.startSharing(db, URL_, KEY);
  await wait(1);
  E.begin(db);
  E.begin(db);
  await wait(1);
  const before = srv.calls;
  await wait(20_000);
  assert.equal(srv.calls - before, 1);
  await E.stopSharing(db);
});

test('stopped in the middle of a round: it says nothing and writes nothing afterwards', async () => {
  const db = await phone();
  await E.startSharing(db, URL_, KEY);
  await wait(1);
  srv.mode = 'held';
  await milk(db);
  await wait(900);
  await E.stopSharing(db);
  srv.release();
  await settle();
  assert.deepEqual(E.syncState(), { on: false });
  const calls = srv.calls;
  await wait(600_000);
  assert.equal(srv.calls, calls);
  assert.ok((await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM outbox WHERE tbl = 'stock'"))!.n > 0);
  assert.equal(await E.getPairing(db), null);
});

test('the clock jumps back a year: it goes on as before', async () => {
  const db = await phone();
  await E.startSharing(db, URL_, KEY);
  await wait(1);
  mock.timers.setTime(new Date('2025-12-24T09:00:00Z').getTime());
  await milk(db);
  await wait(900);
  assert.equal(state().state, 'ok');
  assert.equal(state().waiting, 0);
  await E.stopSharing(db);
  mock.timers.setTime(new Date('2026-12-24T10:00:00Z').getTime());
});

test('the answer to the first call is lost: trying again works, with the same secret', async () => {
  const db = await phone();
  srv.mode = 'lost';
  await assert.rejects(E.startSharing(db, URL_, KEY), /No answer from that address/);
  assert.ok(srv.token);
  srv.mode = 'ok';
  await E.startSharing(db, URL_, KEY);
  await wait(1);
  assert.equal(state().state, 'ok');
  // stop, and start again with the same project: the invite is still the same one
  const p = (await E.getPairing(db))!;
  await E.stopSharing(db);
  assert.equal((await E.startSharing(db, URL_, KEY)).secret, p.secret);
  // cleared to make an old invite useless: a new secret
  await E.stopSharing(db);
  wipe();
  assert.notEqual((await E.startSharing(db, URL_, KEY)).secret, p.secret);
  await E.stopSharing(db);
});

test('the shared copy is wiped: said plainly, and this phone can fill it again', async () => {
  const db = await phone();
  await repo.upsertMember(db, { name: 'Omar', coat: 'midnight' });
  await E.startSharing(db, URL_, KEY);
  await wait(1);
  wipe();
  await wait(20_000);
  assert.deepEqual([state().state, state().kind], ['broken', 'household']);
  await E.restartSharing(db);
  await wait(1);
  assert.equal(state().state, 'ok');
  assert.ok([...srv.slots.keys()].some((k) => k.startsWith('members:')));
  await E.stopSharing(db);
});

test('joining waits for the other phone’s list, or both would have two fridges', async () => {
  const [a, b] = [await phone(), await phone()];
  await repo.upsertMember(a, { name: 'Omar', coat: 'midnight' });
  const p = await E.startSharing(a, URL_, KEY);
  await assert.rejects(E.joinSharing(b, p), /hasn’t sent its list yet/);
  await wait(1);
  await E.joinSharing(b, p);
  await wait(1);
  assert.equal((await repo.listLocations(b)).filter((l) => l.name === 'Fridge').length, 1);
  assert.equal((await repo.listMembers(b))[0].name, 'Omar');
  await E.stopSharing(b);
  await assert.rejects(E.joinSharing(b, { ...p, secret: 'A'.repeat(22) }), /no longer works/);
});
