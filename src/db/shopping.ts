import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { categoryById, isLow, type Level } from '@/domain/categories';
import type { SizeUnit } from '@/domain/amounts';
import { addDays, today } from '@/domain/expiry';
import { matchCategory, matchStorage, sameFood } from '@/domain/foodMatch';
import { guessLife, guessOpenLife } from '@/domain/life';
import { insertStock, listActive, listLocations, record, type Location, type StockInput, type StockView } from './repo';
import { write } from './write';

/**
 * The shopping list. A row is needed, then in the basket ('got'), then put away ('done') or taken off ('removed').
 * Put away, it becomes an item with the row's own id: two phones that both do it still make one item.
 */

export interface ShoppingRow {
  id: string;
  /** Every row for this food: both phones may have added it. An action goes to all of them. */
  ids: string[];
  name: string;
  category: string;
  status: 'need' | 'got';
  why: string | null;
  added_name: string | null;
  /** The packs of it at home that are still good. */
  have: StockView[];
}

export type Why = 'low' | 'finished' | 'gone';
export interface LowFood {
  name: string;
  category: string;
  why: Why;
  stock_id: string;
}

export interface Shopping {
  need: ShoppingRow[];
  got: ShoppingRow[];
  low: LowFood[];
  usual: { name: string; category: string }[];
}

interface Raw {
  id: string;
  name: string;
  category: string;
  status: 'need' | 'got';
  why: string | null;
  stock_id: string | null;
  added_name: string | null;
  created_at: string;
  updated_at: string;
}

/** Food finished or thrown out this long ago is no longer news. */
const RECENT_DAYS = 14;
const USUAL_TIMES = 3;
const USUAL_MAX = 8;

const nowTs = () => new Date().toISOString();

// The same few hundred names are compared after every change.
const compared = new Map<string, boolean>();
function same(a: string, b: string): boolean {
  const key = a < b ? `${a}\n${b}` : `${b}\n${a}`;
  let yes = compared.get(key);
  if (yes === undefined) {
    if (compared.size > 50_000) compared.clear();
    compared.set(key, (yes = sameFood(a, b)));
  }
  return yes;
}

/** At home and still good. Cooked food doesn't count: leftover rajma isn't a packet of rajma. */
const usable = (i: StockView) => i.kind === 'bought' && i.freshness !== 'expired';
const runningLow = (i: StockView) => isLow(i.level) || i.count === 1;

/** Rows still to buy or in the basket, oldest first. One whose item exists was put away, whatever the other phone said later. */
const openRows = (db: SQLiteDatabase) =>
  db.getAllAsync<Raw>(
    `SELECT s.id, s.name, s.category, s.status, s.why, s.stock_id, s.created_at, s.updated_at, m.name AS added_name
       FROM shopping s LEFT JOIN members m ON m.id = s.added_by
      WHERE s.deleted = 0 AND s.status IN ('need', 'got') AND NOT EXISTS (SELECT 1 FROM stock k WHERE k.id = s.id AND k.deleted = 0)
      ORDER BY s.created_at, s.id`,
  );

export async function listShopping(db: SQLiteDatabase): Promise<Shopping> {
  const home = (await listActive(db)).filter((i) => i.kind === 'bought');
  const good = home.filter(usable);
  const rows: (ShoppingRow & { touched: string })[] = [];
  for (const r of await openRows(db)) {
    const twin = rows.find((x) => same(x.name, r.name));
    if (twin) {
      twin.ids.push(r.id);
      if (r.updated_at > twin.touched) [twin.status, twin.touched] = [r.status, r.updated_at]; // the later word on it
      continue;
    }
    const { id, name, category, status, why, added_name } = r;
    rows.push({ id, ids: [id], name, category, status, why, added_name, have: good.filter((i) => same(i.name, name)), touched: r.updated_at });
  }

  const listed = (name: string) => rows.some((r) => same(r.name, name));
  const refused = await takenOff(db);
  const low: LowFood[] = [];
  const offer = (i: { id: string; name: string; category: string }, why: Why) => {
    if (!listed(i.name) && !refused(i.name) && !low.some((l) => same(l.name, i.name))) low.push({ name: i.name, category: i.category, why, stock_id: i.id });
  };
  for (const i of home) if (runningLow(i) && !good.some((g) => !runningLow(g) && same(g.name, i.name))) offer(i, 'low');
  const over = await db.getAllAsync<{ id: string; name: string; category: string; status: 'finished' | 'discarded' }>(
    `SELECT id, name, category, status FROM stock
      WHERE deleted = 0 AND kind = 'bought' AND status IN ('finished', 'discarded') AND updated_at >= ? ORDER BY updated_at DESC`,
    new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString(),
  );
  for (const i of over) if (!good.some((g) => same(g.name, i.name))) offer(i, i.status === 'finished' ? 'finished' : 'gone');

  const names = await db.getAllAsync<{ name: string; category: string; n: number }>(
    // a bare column beside MAX() is that of the newest
    `SELECT name, category, COUNT(*) AS n, MAX(created_at) FROM stock WHERE deleted = 0 AND kind = 'bought' GROUP BY name COLLATE NOCASE ORDER BY n DESC, name`,
  );
  const foods: { name: string; category: string; n: number }[] = [];
  for (const { name, category, n } of names) {
    const twin = foods.find((f) => same(f.name, name));
    if (twin) twin.n += n;
    else foods.push({ name, category, n });
  }
  const usual = foods
    .filter((f) => f.n >= USUAL_TIMES && !good.some((g) => same(g.name, f.name)) && !listed(f.name) && !refused(f.name) && !low.some((l) => same(l.name, f.name)))
    .sort((a, b) => b.n - a.n)
    .slice(0, USUAL_MAX)
    .map(({ name, category }) => ({ name, category }));

  const out = (status: 'need' | 'got') => rows.filter((r) => r.status === status);
  const plain = ({ touched: _, ...r }: (typeof rows)[number]): ShoppingRow => r;
  // the last one ticked is on top, where a slip is easy to put right
  return { need: out('need').map(plain), got: out('got').sort((a, b) => (a.touched < b.touched ? 1 : a.touched > b.touched ? -1 : 0)).map(plain), low, usual };
}

/** Food someone took off the list stays off the suggestions until it is used, finished, thrown out or bought again. */
async function takenOff(db: SQLiteDatabase): Promise<(name: string) => boolean> {
  const off = await db.getAllAsync<{ name: string; at: string }>(`SELECT name, MAX(updated_at) AS at FROM shopping WHERE status = 'removed' AND deleted = 0 GROUP BY name COLLATE NOCASE`);
  if (!off.length) return () => false;
  const since = await db.getAllAsync<{ name: string; at: string }>(
    `SELECT s.name, MAX(e.at) AS at FROM events e JOIN stock s ON s.id = e.stock_id
      WHERE s.deleted = 0 AND e.action IN ('added', 'used', 'finished', 'discarded') GROUP BY s.name COLLATE NOCASE`,
  );
  const last = (list: { name: string; at: string }[], name: string) => list.reduce((at, x) => (x.at > at && same(x.name, name) ? x.at : at), '');
  return (name) => last(off, name) > last(since, name);
}

/** "milk, eggs, bread": the names in it. */
export function splitNames(text: string): string[] {
  return text
    .split(/[,;\n]+/)
    .map((n) => n.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .map((n) => n[0].toUpperCase() + n.slice(1));
}

export interface ListItem {
  name: string;
  category?: string;
  why?: string;
  stock_id?: string;
}

/** Inside a write(): puts on the list what isn't there yet. */
async function addRows(db: SQLiteDatabase, items: ListItem[], who: string | null, status: 'need' | 'got'): Promise<string[]> {
  const there = (await openRows(db)).map((r) => r.name);
  const ids: string[] = [];
  for (const x of items) {
    const name = x.name.trim();
    if (!name || there.some((n) => same(n, name))) continue;
    there.push(name);
    const id = randomUUID();
    const ts = new Date(Date.now() + ids.length).toISOString(); // a tick apart, so they stay in the order they were typed
    const category = x.category ?? (await lastBought(db, name))?.category ?? matchCategory(name) ?? 'other';
    await db.runAsync(
      `INSERT INTO shopping (id, name, category, status, why, stock_id, added_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, name, category, status, x.why ?? 'typed', x.stock_id ?? null, who, ts, ts,
    );
    ids.push(id);
  }
  return ids;
}

/** Skips what is on the list already; returns the ids of the new rows. */
export async function addToList(db: SQLiteDatabase, items: ListItem[], who: string | null): Promise<string[]> {
  return write(db, () => addRows(db, items, who, 'need'));
}

/** Bought without being on the list: straight into the basket. One that was on the list is ticked instead. */
export async function addToBasket(db: SQLiteDatabase, names: string[], who: string | null): Promise<void> {
  await write(db, async () => {
    const waiting = (await openRows(db)).filter((r) => r.status === 'need' && names.some((n) => same(n, r.name)));
    await setStatus(db, waiting.map((r) => r.id), 'got');
    await addRows(db, names.map((name) => ({ name })), who, 'got');
  });
}

const setStatus = (db: SQLiteDatabase, ids: string[], status: 'need' | 'got' | 'removed' | 'done') =>
  db.runAsync(`UPDATE shopping SET status = ?, updated_at = ? WHERE status != ? AND id IN (SELECT value FROM json_each(?))`, status, nowTs(), status, JSON.stringify(ids));

export async function setShopping(db: SQLiteDatabase, ids: string[], status: 'need' | 'got' | 'removed'): Promise<void> {
  await write(db, () => setStatus(db, ids, status));
}

// ---------- finishing something ----------

/** Bought and put in the stash through the Add form: it is off the list. */
export async function boughtFood(db: SQLiteDatabase, name: string): Promise<void> {
  const rows = await db.getAllAsync<{ id: string; name: string }>("SELECT id, name FROM shopping WHERE deleted = 0 AND status IN ('need', 'got')");
  const ids = rows.filter((r) => sameFood(r.name, name)).map((r) => r.id);
  if (!ids.length) return;
  await write(db, () =>
    db.runAsync("UPDATE shopping SET status = 'done', updated_at = ? WHERE id IN (SELECT value FROM json_each(?))", new Date().toISOString(), JSON.stringify(ids)),
  );
}

/** Finished: bought food goes on the list, unless there is more of it at home. Returns the rows it added to the list. */
export async function finishStock(db: SQLiteDatabase, items: StockView[], who: string | null): Promise<string[]> {
  return write(db, async () => {
    for (const i of items) await record(db, i.id, { type: 'finished' }, who);
    const left = (await listActive(db)).filter(usable);
    const out = items.filter((i) => i.kind === 'bought' && !left.some((l) => same(l.name, i.name)));
    return addRows(db, out.map((i) => ({ name: i.name, category: i.category, why: 'finished', stock_id: i.id })), who, 'need');
  });
}

/** Takes finishStock back. The rows go for good: 'removed' would mean the person doesn't want them suggested. */
export async function undoFinish(db: SQLiteDatabase, stockIds: string[], listIds: string[], who: string | null): Promise<void> {
  await write(db, async () => {
    for (const id of stockIds) await record(db, id, { type: 'restored' }, who);
    await db.runAsync(`UPDATE shopping SET deleted = 1, updated_at = ? WHERE status = 'need' AND id IN (SELECT value FROM json_each(?))`, nowTs(), JSON.stringify(listIds));
  });
}

// ---------- putting the shopping away ----------

interface Bought {
  category: string;
  location_id: string | null;
  open_life_days: number | null;
  size_qty: number | null;
  size_unit: SizeUnit | null;
  level: Level;
}

/** How this food was kept the last time it was bought: the pack that ran out, else the same name, else the same food. */
async function lastBought(db: SQLiteDatabase, name: string, stockId?: string | null): Promise<Bought | null> {
  const rows = await db.getAllAsync<Bought & { id: string; name: string }>(
    `SELECT id, name, category, location_id, open_life_days, size_qty, size_unit, level, MAX(created_at) FROM stock
      WHERE deleted = 0 AND kind = 'bought' GROUP BY name COLLATE NOCASE ORDER BY MAX(created_at) DESC`,
  );
  const n = name.trim().toLowerCase();
  return rows.find((r) => r.id === stockId) ?? rows.find((r) => r.name.toLowerCase() === n) ?? rows.find((r) => same(r.name, name)) ?? null;
}

/** A thing from the basket and where we think it goes. */
export interface Unpack {
  /** the shopping row's id, which becomes the item's */
  id: string;
  ids: string[];
  name: string;
  category: string;
  location_id: string | null;
  /** days until it probably goes off; null: no date */
  days: number | null;
  open_life_days: number | null;
  size_qty: number | null;
  size_unit: SizeUnit | null;
  level: Level;
  /** packs of it at home that have gone off */
  old: { id: string; name: string }[];
}

/** Nothing keeps to its usual days in the freezer. */
export const daysIn = (name: string, category: string, place: Location | undefined): number | null =>
  place?.storage === 'freezer' && category !== 'frozen' ? null : guessLife(name, category);

export async function listUnpack(db: SQLiteDatabase): Promise<Unpack[]> {
  const { got } = await listShopping(db);
  if (!got.length) return [];
  const locs = await listLocations(db);
  const gone = (await listActive(db)).filter((i) => i.kind === 'bought' && i.freshness === 'expired');
  const from = new Map((await openRows(db)).map((r) => [r.id, r.stock_id]));
  const out: Unpack[] = [];
  // the last one in comes last, next to the box it was typed in
  for (const { id, ids, name, category: listed } of got.reverse()) {
    const last = await lastBought(db, name, from.get(id));
    const category = last?.category ?? listed;
    const storage = (category === 'produce' && matchStorage(name)) || categoryById(category).storage;
    const place = locs.find((l) => l.id === last?.location_id) ?? locs.find((l) => l.storage === storage) ?? locs[0];
    out.push({
      id,
      ids,
      name,
      category,
      location_id: place?.id ?? null,
      days: daysIn(name, category, place),
      open_life_days: last && last.open_life_days !== categoryById(category).openLifeDays ? last.open_life_days : guessOpenLife(name, category),
      size_qty: last?.size_qty ?? null,
      size_unit: last?.size_unit ?? null,
      level: last?.level === 'na' ? 'na' : 'full',
      old: gone.filter((g) => same(g.name, name)).map((g) => ({ id: g.id, name: g.name })),
    });
  }
  return out;
}

export interface PutAway {
  /** the items it made */
  stock: string[];
  /** the list rows they came from */
  list: string[];
  thrown: string[];
}

/** Everything unpacked, all of it or none, and the old packs thrown out with it. Undo with undoPutAway(). */
export async function putAway(db: SQLiteDatabase, things: Unpack[], throwOut: string[], who: string | null): Promise<PutAway> {
  const day = today();
  return write(db, async () => {
    const done: PutAway = { stock: [], list: [], thrown: [] };
    for (const x of things) {
      const before = await db.getAllAsync<{ id: string; deleted: number }>(`SELECT id, deleted FROM stock WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify(x.ids));
      await setStatus(db, x.ids, 'done');
      if (before.some((s) => !s.deleted)) continue; // the other phone has put it away already
      const input: StockInput = {
        name: x.name,
        category: x.category,
        kind: 'bought',
        level: x.level,
        pct: x.level === 'na' ? null : 100,
        count: null,
        size_qty: x.size_qty,
        size_unit: x.size_unit,
        bought_on: day,
        expires_on: x.days == null ? null : addDays(day, x.days),
        expires_guess: x.days == null ? 0 : 1,
        opened_on: null,
        open_life_days: x.open_life_days,
        location_id: x.location_id,
        note: null,
        added_by: who,
      };
      // put away, undone and put away again: the same item comes back
      if (before.some((s) => s.id === x.id)) await revive(db, x.id, input);
      else await insertStock(db, input, who, x.id);
      done.stock.push(x.id);
      done.list.push(...x.ids);
    }
    for (const id of throwOut) {
      const s = await db.getFirstAsync<{ status: string }>('SELECT status FROM stock WHERE id = ? AND deleted = 0', id);
      if (s?.status !== 'active') continue;
      await record(db, id, { type: 'discarded' }, who);
      done.thrown.push(id);
    }
    return done;
  });
}

async function revive(db: SQLiteDatabase, id: string, x: StockInput) {
  const cols = ['name', 'category', 'level', 'pct', 'size_qty', 'size_unit', 'bought_on', 'expires_on', 'expires_guess', 'open_life_days', 'location_id', 'added_by'] as const;
  await db.runAsync(`UPDATE stock SET ${cols.map((c) => `${c} = ?`).join(', ')}, status = 'active', deleted = 0, updated_at = ? WHERE id = ?`, ...cols.map((c) => x[c] ?? null), nowTs(), id);
}

/** Back into the basket, and the old packs back on the shelf. */
export async function undoPutAway(db: SQLiteDatabase, done: PutAway, who: string | null): Promise<void> {
  await write(db, async () => {
    await db.runAsync(`UPDATE stock SET deleted = 1, updated_at = ? WHERE id IN (SELECT value FROM json_each(?))`, nowTs(), JSON.stringify(done.stock));
    await setStatus(db, done.list, 'got');
    for (const id of done.thrown) await record(db, id, { type: 'restored' }, who);
  });
}
