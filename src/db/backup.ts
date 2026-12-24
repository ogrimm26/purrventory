import type { SQLiteDatabase } from 'expo-sqlite';
import { sameMembers, samePlaces, type RowState, type Value } from '@/domain/merge';
import { adopt, applyStates, readStates } from './states';
import { SCHEMA_VERSION } from './schema';
import { write } from './write';

/** A copy of the whole list as text, and the way back. What is about the phones (their looks, who uses them, sharing) stays out. */
export interface Copy {
  app: 'purrventory';
  /** SCHEMA_VERSION of the app that made it */
  version: number;
  saved_at: string;
  rows: RowState[];
}

export async function saveCopy(db: SQLiteDatabase): Promise<string> {
  // in the write queue, so nothing changes half way through
  const rows = (await write(db, () => readStates(db))).filter((r) => r.t !== 'phones');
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

/** A copy from before this phone joined: its places and cats under the ids we share now. */
async function toOurs(db: SQLiteDatabase, rows: RowState[]): Promise<RowState[]> {
  const live = (t: string) => rows.filter((r) => r.t === t && !r.v.deleted).map((r) => ({ id: r.id, ...r.v })) as never[];
  const all = await readStates(db);
  const ours = (t: string) => all.filter((r) => r.t === t && !r.v.deleted).map((r) => ({ id: r.id, ...r.v })) as never[];
  const map: Record<string, string> = { ...samePlaces(live('locations'), ours('locations')), ...sameMembers(live('members'), ours('members')) };
  const to = (x: Value) => (typeof x === 'string' && Object.hasOwn(map, x) ? map[x] : x);
  return rows
    .filter((r) => !Object.hasOwn(map, r.id))
    .map((r) => ({ ...r, v: Object.fromEntries(Object.entries(r.v).map(([f, x]) => [f, ['location_id', 'parent_id', 'last_used_by', 'added_by', 'member_id', 'detail'].includes(f) ? to(x) : x])) }));
}

/**
 * Merges a copy into this list: what is missing comes back, and where both know a thing the newer change stays. Nothing
 * is removed. Doing it twice is the same as once. `things`: food that is back; `changed`: rows of any kind.
 */
export async function bringBack(db: SQLiteDatabase, copy: Copy): Promise<{ things: number; changed: number }> {
  const count = async () => (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM stock WHERE status = 'active' AND deleted = 0"))!.n;
  return write(db, async () => {
    const before = await count();
    // sharing: the other phone knows our places and cats by our ids, so the copy moves to ours, not ours to the copy's
    const shares = await db.getFirstAsync("SELECT 1 FROM sync_meta WHERE key = 'epoch'");
    if (!shares) await adopt(db, copy.rows);
    const changed = await applyStates(db, shares ? await toOurs(db, copy.rows) : copy.rows, true);
    return { things: Math.max(0, (await count()) - before), changed };
  });
}
