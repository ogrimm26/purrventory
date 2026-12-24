import type { SQLiteDatabase } from 'expo-sqlite';
import type { RowState } from '@/domain/merge';
import { adopt, applyStates, readStates } from './states';
import { SCHEMA_VERSION } from './schema';
import { write } from './write';

/** A copy of the whole list as text, and the way back. Settings of this phone (its look, who uses it, sharing) stay out. */
export interface Copy {
  app: 'purrventory';
  /** SCHEMA_VERSION of the app that made it */
  version: number;
  saved_at: string;
  rows: RowState[];
}

export async function saveCopy(db: SQLiteDatabase): Promise<string> {
  const rows = await write(db, () => readStates(db)); // in the write queue, so nothing changes half way through
  return JSON.stringify({ app: 'purrventory', version: SCHEMA_VERSION, saved_at: new Date().toISOString(), rows } satisfies Copy);
}

/** Food in a copy that is still in the kitchen. */
const inKitchen = (r: RowState) => r.t === 'stock' && r.v.status === 'active' && !r.v.deleted;
export const thingsIn = (c: Copy) => c.rows.filter(inKitchen).length;

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isRow = (r: unknown): r is RowState =>
  isObject(r) &&
  typeof r.t === 'string' &&
  typeof r.id === 'string' &&
  isObject(r.v) &&
  Object.values(r.v).every((x) => x === null || typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x))) &&
  isObject(r.c) &&
  Object.values(r.c).every((k) => Array.isArray(k) && k.length === 2 && Number.isSafeInteger(k[0]) && typeof k[1] === 'string');

/** Reads a file or a pasted copy. A copy cut short is refused whole: half a list is worse than being told. */
export function readCopy(text: string): { copy: Copy } | { problem: string } {
  const not = { problem: 'That isn’t a Purrventory copy.' };
  let x: unknown;
  try {
    x = JSON.parse(text.trim().replace(/^\uFEFF/, ''));
  } catch {
    return /"app":\s*"purrventory"/.test(text) ? { problem: 'Part of that copy is missing. Bring back the whole of it.' } : not;
  }
  if (!isObject(x) || x.app !== 'purrventory' || typeof x.version !== 'number' || !Array.isArray(x.rows)) return not;
  if (x.version > SCHEMA_VERSION) return { problem: 'That copy was made by a newer version. Update Purrventory first.' };
  if (!x.rows.every(isRow)) return { problem: 'That copy is damaged, so nothing was changed.' };
  return { copy: x as unknown as Copy };
}

/**
 * Merges a copy into this list: what is missing comes back, and where both know a thing the newer change stays. Nothing
 * is removed. Doing it twice is the same as once. `things`: food that is back; `changed`: rows of any kind.
 */
export async function bringBack(db: SQLiteDatabase, copy: Copy): Promise<{ things: number; changed: number }> {
  const count = async () => (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM stock WHERE status = 'active' AND deleted = 0"))!.n;
  return write(db, async () => {
    const before = await count();
    await adopt(db, copy.rows);
    const changed = await applyStates(db, copy.rows, true);
    return { things: Math.max(0, (await count()) - before), changed };
  });
}
