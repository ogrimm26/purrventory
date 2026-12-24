import type { SQLiteDatabase } from 'expo-sqlite';
import { mergeRow, type RowState } from '@/domain/merge';
import { adopt, applyStates, readStates } from '@/db/states';
import { claim, mustClaim } from '@/db/phones';
import { SCHEMA_VERSION } from '@/db/schema';

/**
 * One round of sharing: fetch what the other phone changed, merge it, then send what changed here. Every step can
 * stop half way (no signal, app closed) and simply be done again: merging twice changes nothing.
 */
export interface Wire {
  rpc: <T>(fn: 'purr_start' | 'purr_push' | 'purr_pull', args: Record<string, unknown>) => Promise<T>;
  seal: (slot: string, text: string) => Promise<string>;
  open: (slot: string, body: string) => Promise<string>;
  token: string;
  write: <T>(db: SQLiteDatabase, fn: () => Promise<T>, silent?: boolean) => Promise<T>;
}

interface Slot {
  rid: string;
  dev: string;
  seq: number;
  body: string;
}

export const PAGE = 500;
export const BATCH = 200;

const meta = async (db: SQLiteDatabase, key: string) => (await db.getFirstAsync<{ value: string | null }>('SELECT value FROM sync_meta WHERE key = ?', key))?.value ?? null;
const setMeta = (db: SQLiteDatabase, key: string, value: string) => db.runAsync('INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)', key, value);

/** Everything here waits to be sent again: for a new shared list, or one that was wiped. */
const queueAll = async (db: SQLiteDatabase) => {
  await db.runAsync(`INSERT INTO outbox (tbl, id, n) SELECT DISTINCT tbl, id, 1 FROM clock WHERE true ON CONFLICT (tbl, id) DO UPDATE SET n = n + 1`);
};

/** First phone: claim the empty shared list and queue ours for it. */
export async function start(db: SQLiteDatabase, w: Wire) {
  const { epoch } = await w.rpc<{ epoch: string }>('purr_start', { p_token: w.token });
  await w.write(db, async () => {
    await settle(db, epoch, 0);
    await queueAll(db);
  });
}

/** Second phone: read the whole shared list and move in, before anything of ours is sent. */
export async function join(db: SQLiteDatabase, w: Wire) {
  const theirs: RowState[] = [];
  let after = 0;
  let epoch: string;
  for (;;) {
    const r = await pull(db, w, after, ''); // from every phone, this one before a reinstall or a pause included
    epoch = r.epoch;
    theirs.push(...(await unseal(w, r.rows)));
    after = r.rows.at(-1)?.seq ?? after;
    if (r.rows.length < PAGE) break;
  }
  await w.write(db, async () => {
    await adopt(db, theirs);
    await applyStates(db, theirs);
    await settle(db, epoch, after);
    // send only what their list lacks
    const known = new Map<string, RowState>();
    for (const s of theirs) known.set(`${s.t}:${s.id}`, mergeRow(known.get(`${s.t}:${s.id}`), s).row);
    const ours = (await readStates(db)).filter((s) => mergeRow(known.get(`${s.t}:${s.id}`), s).changed);
    await db.runAsync('DELETE FROM outbox');
    await db.runAsync(
      `INSERT INTO outbox (tbl, id, n) SELECT json_extract(value, '$.t'), json_extract(value, '$.id'), 1 FROM json_each(?)`,
      JSON.stringify(ours.map(({ t, id }) => ({ t, id }))),
    );
  });
}

/** The regular round. Returns how many rows changed here. */
export async function round(db: SQLiteDatabase, w: Wire): Promise<number> {
  let changed = 0;
  // an update of the app may know fields it ignored before: read the whole list once more
  let after = (await meta(db, 'schema')) === String(SCHEMA_VERSION) ? Number(await meta(db, 'cursor')) || 0 : 0;
  for (;;) {
    const r = await pull(db, w, after);
    if (r.epoch !== (await meta(db, 'epoch'))) {
      // the shared copy was wiped: this phone's list is as good as any, so send all of it
      after = 0;
      await w.write(db, async () => {
        await settle(db, r.epoch, 0);
        await queueAll(db);
      });
      continue;
    }
    const states = await unseal(w, r.rows);
    after = r.rows.at(-1)?.seq ?? after;
    if (states.length || (await meta(db, 'schema')) !== String(SCHEMA_VERSION))
      await w.write(db, async () => {
        changed += await applyStates(db, states);
        await settle(db, r.epoch, after);
      });
    if (r.rows.length < PAGE) break;
  }
  if (await mustClaim(db)) await w.write(db, () => claim(db), true);
  for (;;) {
    const due = await db.getAllAsync<{ tbl: string; id: string; n: number }>('SELECT tbl, id, n FROM outbox LIMIT ?', BATCH);
    if (!due.length) return changed;
    const dev = (await meta(db, 'dev'))!;
    // in the queue, so a row and its clocks are read together
    const states = await w.write(db, () => readStates(db, due.map((d) => ({ t: d.tbl, id: d.id }))), true);
    const rows = await Promise.all(
      states.map(async (s) => {
        const rid = `${s.t}:${s.id}`;
        return { rid, body: await w.seal(`${rid}/${dev}`, JSON.stringify(s)) };
      }),
    );
    if (rows.length) await w.rpc('purr_push', { p_token: w.token, p_dev: dev, p_rows: rows });
    // a row changed again while it was on its way stays queued
    await w.write(db, () =>
      db.runAsync(
        `DELETE FROM outbox WHERE (tbl, id, n) IN (SELECT value ->> '$.tbl', value ->> '$.id', value ->> '$.n' FROM json_each(?))`,
        JSON.stringify(due),
      ),
      true,
    );
  }
}

/** Is anything here waiting to be sent? */
export const waiting = async (db: SQLiteDatabase) => (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM outbox'))?.n ?? 0;

const pull = async (db: SQLiteDatabase, w: Wire, after: number, dev?: string) =>
  w.rpc<{ epoch: string; rows: Slot[] }>('purr_pull', { p_token: w.token, p_dev: dev ?? (await meta(db, 'dev')), p_after: after, p_limit: PAGE });

const settle = async (db: SQLiteDatabase, epoch: string, cursor: number) => {
  await setMeta(db, 'epoch', epoch);
  await setMeta(db, 'cursor', String(cursor));
  await setMeta(db, 'schema', String(SCHEMA_VERSION));
};

async function unseal(w: Wire, rows: Slot[]): Promise<RowState[]> {
  const out: RowState[] = [];
  for (const r of rows) {
    try {
      out.push(JSON.parse(await w.open(`${r.rid}/${r.dev}`, r.body)));
    } catch (e) {
      console.warn('[sync] a row that doesn’t open was skipped', r.rid, e);
    }
  }
  return out;
}
