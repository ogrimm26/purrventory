import type { SQLiteDatabase } from 'expo-sqlite';
import { mergeRow, sameMembers, samePlaces, type Clock, type PlaceRow, type RowState, type Value } from '@/domain/merge';
import { TABLE_NAMES, TABLES, type Table } from './tables';

/** Rows with their clocks, in and out of the database: what sharing sends and what a backup file holds. Call inside write(). */

const isTable = (t: string): t is Table => (TABLE_NAMES as string[]).includes(t);
const group = <T extends { t: string }>(xs: T[]) => {
  const m = new Map<Table, T[]>();
  for (const x of xs) if (isTable(x.t)) m.set(x.t, [...(m.get(x.t) ?? []), x]);
  return m;
};

/** The states of these rows (all rows of every table when left out). */
export async function readStates(db: SQLiteDatabase, keys?: { t: string; id: string }[]): Promise<RowState[]> {
  const out: RowState[] = [];
  const wanted = keys ? group(keys) : new Map(TABLE_NAMES.map((t) => [t, null]));
  for (const [t, ks] of wanted) {
    const only = ks ? `AND id IN (SELECT value FROM json_each(?))` : '';
    const args = ks ? [JSON.stringify(ks.map((k) => k.id))] : [];
    const rows = await db.getAllAsync<Record<string, Value>>(`SELECT id, ${TABLES[t].join(', ')} FROM ${t} WHERE true ${only}`, ...args);
    const clocks = await db.getAllAsync<{ id: string; field: string; ms: number; dev: string }>(`SELECT id, field, ms, dev FROM clock WHERE tbl = ? ${only}`, t, ...args);
    const byId = new Map<string, Record<string, Clock>>();
    for (const k of clocks) {
      const c = byId.get(k.id) ?? {};
      c[k.field] = [k.ms, k.dev];
      byId.set(k.id, c);
    }
    for (const { id, ...v } of rows) out.push({ t, id: id as string, v, c: byId.get(id as string) ?? {} });
  }
  return out;
}

async function writeRows(db: SQLiteDatabase, t: Table, rows: RowState[]) {
  const cols = TABLES[t];
  await db.runAsync(
    `INSERT OR REPLACE INTO ${t} (id, ${cols.join(', ')}) SELECT json_extract(value, '$.id'), ${cols.map((c) => `json_extract(value, '$.v.${c}')`).join(', ')} FROM json_each(?)`,
    JSON.stringify(rows),
  );
  await db.runAsync(`DELETE FROM clock WHERE tbl = ? AND id IN (SELECT value FROM json_each(?))`, t, JSON.stringify(rows.map((r) => r.id)));
  await db.runAsync(
    `INSERT INTO clock (tbl, id, field, ms, dev) SELECT ?, r.value ->> '$.id', c.key, json_extract(c.value, '$[0]'), json_extract(c.value, '$[1]')
       FROM json_each(?) AS r, json_each(r.value, '$.c') AS c`,
    t, JSON.stringify(rows),
  );
}

/** Quietly: the change triggers leave these writes alone, so they keep the clocks they came with. */
export async function quietly<T>(db: SQLiteDatabase, fn: () => Promise<T>): Promise<T> {
  await db.runAsync(`UPDATE sync_meta SET value = '1' WHERE key = 'applying'`);
  try {
    return await fn();
  } finally {
    await db.runAsync(`UPDATE sync_meta SET value = '0' WHERE key = 'applying'`);
  }
}

/**
 * Merge rows from the other phone or a backup into ours. `send`: they came from a file, so the other phone may need them too.
 * Returns how many rows changed here.
 */
export async function applyStates(db: SQLiteDatabase, states: RowState[], send = false): Promise<number> {
  let n = 0;
  await quietly(db, async () => {
    for (const [t, theirs] of group(states)) {
      const mine = new Map((await readStates(db, theirs)).map((s) => [s.id, s]));
      const changed = new Map<string, RowState>();
      for (const s of theirs) {
        // the same row can come twice, from two phones: the second merges into the first
        const { row, changed: differs } = mergeRow(changed.get(s.id) ?? mine.get(s.id), s);
        if (differs) changed.set(s.id, row);
      }
      const rows = [...changed.values()].map((r) => fill(t, r));
      for (let k = 0; k < rows.length; k += 200) {
        const part = rows.slice(k, k + 200);
        try {
          await writeRows(db, t, part);
        } catch {
          // one row this version can't store must not keep the others out
          for (const r of part) await writeRows(db, t, [r]).catch((e) => console.warn('[sync] skipped', t, r.id, e));
        }
      }
      n += rows.length;
      if (send && rows.length)
        await db.runAsync(
          `INSERT INTO outbox (tbl, id, n) SELECT ?, value, 1 FROM json_each(?) WHERE true ON CONFLICT (tbl, id) DO UPDATE SET n = n + 1`,
          t, JSON.stringify(rows.map((r) => r.id)),
        );
    }
  });
  return n;
}

/** Fields an older version didn't have yet, and never a missing "not deleted". */
const fill = (t: Table, r: RowState): RowState => {
  const v = { ...r.v };
  for (const c of TABLES[t]) if (v[c] === undefined) v[c] = null;
  for (const c of ['deleted', 'expires_guess', 'sort']) if (c in v && v[c] === null) v[c] = 0;
  return { ...r, v };
};

/**
 * This phone was set up on its own and now joins a kitchen that has the same fridge and the same cats: its things move
 * to theirs, and its own copies of those places and cats go. Do this before anything is sent.
 */
export async function adopt(db: SQLiteDatabase, theirs: RowState[]): Promise<void> {
  const live = (t: string) => theirs.filter((s) => s.t === t && !s.v.deleted).map((s) => ({ id: s.id, ...s.v }));
  const places = samePlaces(
    await db.getAllAsync<PlaceRow>('SELECT id, name, parent_id, storage FROM locations WHERE deleted = 0'),
    live('locations') as unknown as PlaceRow[],
  );
  const members = sameMembers(
    await db.getAllAsync<{ id: string; name: string }>('SELECT id, name FROM members WHERE deleted = 0'),
    live('members') as unknown as { id: string; name: string }[],
  );
  await quietly(db, async () => {
    const swap = async (table: Table, col: string, map: Record<string, string>) => {
      const m = JSON.stringify(map);
      await db.runAsync(
        `INSERT INTO outbox (tbl, id, n) SELECT ?, id, 1 FROM ${table} WHERE ${col} IN (SELECT key FROM json_each(?)) ON CONFLICT (tbl, id) DO UPDATE SET n = n + 1`,
        table, m,
      );
      await db.runAsync(`UPDATE ${table} SET ${col} = (SELECT value FROM json_each(?) WHERE key = ${col}) WHERE ${col} IN (SELECT key FROM json_each(?))`, m, m);
    };
    if (Object.keys(places).length) {
      await swap('stock', 'location_id', places);
      await swap('locations', 'parent_id', places);
      await swap('events', 'detail', places); // "put back in", "moved to"
    }
    if (Object.keys(members).length) {
      await swap('stock', 'last_used_by', members);
      await swap('stock', 'added_by', members);
      await swap('shopping', 'added_by', members);
      await swap('events', 'member_id', members);
      const m = JSON.stringify(members);
      await db.runAsync(`UPDATE settings SET value = (SELECT value FROM json_each(?) WHERE key = settings.value) WHERE key = 'me' AND value IN (SELECT key FROM json_each(?))`, m, m);
    }
    for (const [t, map] of [['locations', places], ['members', members]] as const) {
      const ids = JSON.stringify(Object.keys(map));
      await db.runAsync(`DELETE FROM ${t} WHERE id IN (SELECT value FROM json_each(?))`, ids);
      for (const own of ['clock', 'outbox']) await db.runAsync(`DELETE FROM ${own} WHERE tbl = ? AND id IN (SELECT value FROM json_each(?))`, t, ids);
    }
    await dropUnusedSeeds(db, theirs);
  });
}

/**
 * A phone that never held any food has only the places the app starts with. Those their kitchen renamed or removed must
 * not come back with it. They were all made in one go, so they share the oldest time; one that was changed has a later one.
 */
async function dropUnusedSeeds(db: SQLiteDatabase, theirs: RowState[]) {
  if (await db.getFirstAsync('SELECT id FROM stock LIMIT 1') || !theirs.some((s) => s.t === 'locations')) return;
  const known = JSON.stringify(theirs.map((s) => s.id));
  const seeds = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM locations WHERE updated_at = (SELECT MIN(updated_at) FROM locations) AND id NOT IN (SELECT value FROM json_each(?))
       AND id NOT IN (SELECT parent_id FROM locations WHERE parent_id IS NOT NULL AND updated_at > (SELECT MIN(updated_at) FROM locations))`,
    known,
  );
  const ids = JSON.stringify(seeds.map((s) => s.id));
  await db.runAsync('DELETE FROM locations WHERE id IN (SELECT value FROM json_each(?))', ids);
  for (const own of ['clock', 'outbox']) await db.runAsync(`DELETE FROM ${own} WHERE tbl = 'locations' AND id IN (SELECT value FROM json_each(?))`, ids);
}
