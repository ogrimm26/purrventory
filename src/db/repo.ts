import type { SQLiteDatabase } from 'expo-sqlite';
import { searchTerms } from '@/domain/foodMatch';
import { randomUUID } from 'expo-crypto';
import { daysLeft, diffDays, freshnessOf, today, type Freshness, type IsoDate, type Kind } from '@/domain/expiry';
import type { Level, Storage } from '@/domain/categories';
import type { SizeUnit } from '@/domain/amounts';
import { write } from './write';

export interface Member {
  id: string;
  name: string;
  coat: string;
}

export interface Location {
  id: string;
  name: string;
  parent_id: string | null;
  storage: Storage;
  sort: number;
  /** "Fridge › Door" */
  path: string;
}

export interface StockRow {
  id: string;
  name: string;
  category: string;
  kind: Kind;
  level: Level;
  /** Rough percentage left (5–100); null when not tracked or never set. */
  pct: number | null;
  count: number | null;
  /** Pack size in grams or millilitres. */
  size_qty: number | null;
  size_unit: SizeUnit | null;
  bought_on: IsoDate;
  expires_on: IsoDate | null;
  /** 1: expires_on is our own rough guess, not the pack's date. Past it, say "check it", never "expired". */
  expires_guess: number;
  opened_on: IsoDate | null;
  open_life_days: number | null;
  location_id: string | null;
  last_used_on: IsoDate | null;
  last_used_by: string | null;
  status: 'active' | 'finished' | 'discarded';
  note: string | null;
  added_by: string | null;
  updated_at: string;
}

export interface StockView extends StockRow {
  location_path: string | null;
  storage: Storage | null;
  last_used_name: string | null;
  last_used_coat: string | null;
  days_left: number | null;
  freshness: Freshness;
  /** Its day has come, but that day was only our guess: say "check it", never "expired", and never toss it with the rest. */
  check: boolean;
}

export type StockInput = Omit<StockRow, 'id' | 'updated_at' | 'status' | 'last_used_on' | 'last_used_by' | 'expires_guess'> & { expires_guess?: number };

const nowTs = () => new Date().toISOString();

// ---------- members & settings ----------

export async function listMembers(db: SQLiteDatabase): Promise<Member[]> {
  return db.getAllAsync<Member>('SELECT id, name, coat FROM members WHERE deleted = 0 ORDER BY created_at');
}

export async function upsertMember(db: SQLiteDatabase, m: Partial<Member> & { name: string; coat: string }) {
  const ts = nowTs();
  const id = m.id ?? randomUUID();
  await write(db, () =>
    db.runAsync(
      `INSERT INTO members (id, name, coat, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, coat = excluded.coat, updated_at = excluded.updated_at`,
      id, m.name.trim(), m.coat, ts, ts,
    ),
  );
  return id;
}

export async function removeMember(db: SQLiteDatabase, id: string) {
  await write(db, () => db.runAsync('UPDATE members SET deleted = 1, updated_at = ? WHERE id = ?', nowTs(), id));
}

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM settings WHERE key = ?', key);
  return r?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string | null) {
  await write(db, () => db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value));
}

/** The household member who is using this phone. */
export async function getMe(db: SQLiteDatabase): Promise<Member | null> {
  const id = await getSetting(db, 'me');
  if (!id) return null;
  return db.getFirstAsync<Member>('SELECT id, name, coat FROM members WHERE id = ? AND deleted = 0', id);
}

// ---------- locations ----------

export async function listLocations(db: SQLiteDatabase): Promise<Location[]> {
  const rows = await db.getAllAsync<Omit<Location, 'path'>>(
    'SELECT id, name, parent_id, storage, sort FROM locations WHERE deleted = 0 ORDER BY sort, name',
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const pathOf = (r: Omit<Location, 'path'>): string => {
    const parts = [r.name];
    let p = r.parent_id ? byId.get(r.parent_id) : undefined;
    for (let guard = 0; p && guard < 10; guard++) {
      parts.unshift(p.name);
      p = p.parent_id ? byId.get(p.parent_id) : undefined;
    }
    return parts.join(' › ');
  };
  // Order: each parent followed by its children.
  const out: Location[] = [];
  const visit = (parent: string | null) => {
    // a shelf whose cupboard was removed on the other phone still shows, on its own
    for (const r of rows.filter((x) => (x.parent_id && byId.has(x.parent_id) ? x.parent_id : null) === parent)) {
      out.push({ ...r, path: pathOf(r) });
      visit(r.id);
    }
  };
  visit(null);
  return out;
}

export async function addLocation(db: SQLiteDatabase, name: string, storage: Storage, parentId: string | null) {
  const id = randomUUID();
  await write(db, () =>
    db.runAsync(
      'INSERT INTO locations (id, name, parent_id, storage, sort, updated_at) VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM locations), ?)',
      id, name.trim(), parentId, storage, nowTs(),
    ),
  );
  return id;
}

export async function renameLocation(db: SQLiteDatabase, id: string, name: string) {
  await write(db, () => db.runAsync('UPDATE locations SET name = ?, updated_at = ? WHERE id = ?', name.trim(), nowTs(), id));
}

/** Soft-deletes a location; only allowed when nothing active is stored in it or its children. */
export async function deleteLocation(db: SQLiteDatabase, id: string): Promise<boolean> {
  return write(db, async () => {
    const busy = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM stock WHERE status = 'active' AND deleted = 0
         AND location_id IN (SELECT id FROM locations WHERE id = ? OR parent_id = ?)`,
      id, id,
    );
    if ((busy?.n ?? 0) > 0) return false;
    await db.runAsync('UPDATE locations SET deleted = 1, updated_at = ? WHERE id = ? OR parent_id = ?', nowTs(), id, id);
    return true;
  });
}

// ---------- stock ----------

const STOCK_SELECT = `
  SELECT s.*, m.name AS last_used_name, m.coat AS last_used_coat, l.storage AS storage
  FROM stock s
  LEFT JOIN members m ON m.id = s.last_used_by
  LEFT JOIN locations l ON l.id = s.location_id AND l.deleted = 0
`;

async function decorate(db: SQLiteDatabase, rows: (StockRow & { last_used_name: string | null; last_used_coat: string | null; storage: Storage | null })[]): Promise<StockView[]> {
  const locs = await listLocations(db);
  const paths = new Map(locs.map((l) => [l.id, l.path]));
  const t = today();
  const soonDays = Math.min(7, Math.max(1, Number(await getSetting(db, 'soonDays')) || 3));
  return rows.map((r) => {
    const d = daysLeft(
      { kind: r.kind, boughtOn: r.bought_on, expiresOn: r.expires_on, openedOn: r.opened_on, openLifeDays: r.open_life_days },
      t,
    );
    const check = !!r.expires_guess && d != null && d <= 0 && r.expires_on != null && diffDays(t, r.expires_on) === d;
    return {
      ...r,
      location_id: r.storage ? r.location_id : null, // its place was removed: nowhere, until it is put somewhere
      location_path: r.location_id ? paths.get(r.location_id) ?? null : null,
      days_left: d,
      freshness: check ? 'soon' : freshnessOf(d, soonDays),
      check,
    };
  });
}

export const byUrgency = (a: StockView, b: StockView) =>
  (a.days_left ?? Number.POSITIVE_INFINITY) - (b.days_left ?? Number.POSITIVE_INFINITY) || a.name.localeCompare(b.name);

export async function listActive(db: SQLiteDatabase): Promise<StockView[]> {
  const rows = await db.getAllAsync<any>(`${STOCK_SELECT} WHERE s.status = 'active' AND s.deleted = 0`);
  return (await decorate(db, rows)).sort(byUrgency);
}

export async function listInLocation(db: SQLiteDatabase, locationId: string): Promise<StockView[]> {
  const rows = await db.getAllAsync<any>(
    `${STOCK_SELECT} WHERE s.status = 'active' AND s.deleted = 0
       AND (s.location_id = ? OR s.location_id IN (SELECT id FROM locations WHERE parent_id = ?))`,
    locationId, locationId,
  );
  return (await decorate(db, rows)).sort(byUrgency);
}

export async function getStock(db: SQLiteDatabase, id: string): Promise<StockView | null> {
  const rows = await db.getAllAsync<any>(`${STOCK_SELECT} WHERE s.id = ?`, id);
  return rows.length ? (await decorate(db, rows))[0] : null;
}

/** Escape LIKE wildcards in user input. */
const likeArg = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function searchStock(db: SQLiteDatabase, q: string, includeGone = false): Promise<StockView[]> {
  const term = q.trim();
  if (!term) return [];
  const status = includeGone ? '' : `AND s.status = 'active'`;
  // What you typed matches at the start of any word ("pan" → Paneer, "milk" → "Amul Taaza milk", but "tea" not
  // "steak"); its other names (milk / doodh / दूध) must match a whole word (so "gur" isn't found in "yogurt").
  const terms = searchTerms(term);
  const clauses: string[] = [];
  const args: string[] = [];
  const esc = (t: string) => t.replace(/[\\%_]/g, (c) => `\\${c}`);
  for (const col of ['s.name', 's.note']) {
    clauses.push(`${col} LIKE ? ESCAPE '\\'`, `${col} LIKE ? ESCAPE '\\'`);
    args.push(`${esc(term)}%`, `% ${esc(term)}%`);
    for (const w of terms.slice(1)) {
      for (const v of [w, `${w}s`, `${w}es`]) {
        clauses.push(`${col} LIKE ? ESCAPE '\\'`, `${col} LIKE ? ESCAPE '\\'`, `${col} LIKE ? ESCAPE '\\'`, `${col} LIKE ? ESCAPE '\\'`);
        args.push(esc(v), `${esc(v)} %`, `% ${esc(v)}`, `% ${esc(v)} %`);
      }
    }
  }
  clauses.push(`s.category LIKE ? ESCAPE '\\'`);
  args.push(`${esc(term)}%`);
  const rows = await db.getAllAsync<any>(
    `${STOCK_SELECT} WHERE s.deleted = 0 ${status}
       AND (${clauses.join(' OR ')})
     ORDER BY s.status = 'active' DESC, s.updated_at DESC LIMIT 100`,
    ...args,
  );
  return decorate(db, rows);
}

/** Active items with the same name (case-insensitive) — the "you already have this!" check. */
export async function findSameName(db: SQLiteDatabase, name: string, excludeId?: string): Promise<StockView[]> {
  const rows = await db.getAllAsync<any>(
    `${STOCK_SELECT} WHERE s.status = 'active' AND s.deleted = 0 AND s.name = ? COLLATE NOCASE AND s.id != ?`,
    name.trim(), excludeId ?? '',
  );
  return decorate(db, rows);
}

export interface NameSuggestion {
  name: string;
  category: string;
  location_id: string | null;
  open_life_days: number | null;
  kind: Kind;
  size_qty: number | null;
  size_unit: SizeUnit | null;
}

/** Previously-entered names (any status) for autocomplete; most recent first. */
export async function suggestNames(db: SQLiteDatabase, prefix: string): Promise<NameSuggestion[]> {
  const term = prefix.trim();
  if (term.length < 1) return [];
  return db.getAllAsync<NameSuggestion>(
    `SELECT name, category, location_id, open_life_days, kind, size_qty, size_unit FROM stock s
     WHERE deleted = 0 AND name LIKE ? ESCAPE '\\'
       AND updated_at = (SELECT MAX(updated_at) FROM stock t WHERE t.name = s.name COLLATE NOCASE AND t.deleted = 0)
     GROUP BY name COLLATE NOCASE ORDER BY updated_at DESC LIMIT 6`,
    likeArg(term),
  );
}

/** Most recently used names (any status), for "again?" quick picks. */
export async function recentNames(db: SQLiteDatabase, limit = 8): Promise<NameSuggestion[]> {
  return db.getAllAsync<NameSuggestion>(
    `SELECT name, category, location_id, open_life_days, kind, size_qty, size_unit FROM stock s
     WHERE deleted = 0
       AND updated_at = (SELECT MAX(updated_at) FROM stock t WHERE t.name = s.name COLLATE NOCASE AND t.deleted = 0)
     GROUP BY name COLLATE NOCASE ORDER BY updated_at DESC LIMIT ?`,
    limit,
  );
}

async function logEvent(db: SQLiteDatabase, stockId: string, memberId: string | null, action: string, detail?: string) {
  await db.runAsync(
    'INSERT INTO events (id, stock_id, member_id, action, detail, at) VALUES (?, ?, ?, ?, ?, ?)',
    randomUUID(), stockId, memberId, action, detail ?? null, nowTs(),
  );
}

/** `id`: decided beforehand by a form that may save twice, or by the shopping list. */
export async function addStock(db: SQLiteDatabase, x: StockInput, memberId: string | null, id: string = randomUUID()): Promise<string> {
  await write(db, () => insertStock(db, x, memberId, id));
  return id;
}

/** addStock for several at once, inside a write(). */
export async function insertStock(db: SQLiteDatabase, x: StockInput, memberId: string | null, id: string) {
  const ts = nowTs();
  await db.runAsync(
    `INSERT INTO stock (id, name, category, kind, level, pct, count, size_qty, size_unit, bought_on, expires_on, expires_guess, opened_on, open_life_days,
       location_id, note, barcode, added_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
    id, x.name.trim(), x.category, x.kind, x.level, x.pct ?? null, x.count, x.size_qty, x.size_unit, x.bought_on, x.expires_on, x.expires_guess ?? 0, x.opened_on,
    x.open_life_days, x.location_id, x.note, memberId, ts, ts,
  );
  await logEvent(db, id, memberId, x.kind === 'prepped' ? 'made' : 'added');
}

/** The columns an edit form may change. */
const EDITABLE = [
  'name', 'category', 'kind', 'level', 'pct', 'count', 'size_qty', 'size_unit', 'bought_on', 'expires_on', 'expires_guess', 'opened_on', 'open_life_days', 'location_id', 'note',
] as const satisfies readonly (keyof StockInput)[];

/** Saves only what the form changed since it opened (`before`): the rest may have moved on meanwhile, here or on the other phone. */
export async function editStock(db: SQLiteDatabase, id: string, x: StockInput, before: StockInput, memberId: string | null) {
  const clean = (v: StockInput) => ({ ...v, name: v.name.trim(), pct: v.pct ?? null, expires_guess: v.expires_guess ?? 0 });
  const [now, was] = [clean(x), clean(before)];
  const changed = EDITABLE.filter((k) => now[k] !== was[k]);
  if (!changed.length) return;
  await write(db, async () => {
    await db.runAsync(`UPDATE stock SET ${changed.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`, ...changed.map((k) => now[k] ?? null), nowTs(), id);
    await logEvent(db, id, memberId, 'edited');
  });
}

export type Action =
  /** Used some; `locationId` is where it was put back afterwards. */
  | { type: 'used'; level?: Level; pct?: number | null; count?: number | null; locationId?: string }
  | { type: 'opened' }
  | { type: 'moved'; locationId: string }
  | { type: 'finished' }
  | { type: 'discarded' }
  | { type: 'restored' };

/** One-tap actions from the item screen. Every action records who and when. */
export async function act(db: SQLiteDatabase, id: string, a: Action, memberId: string | null) {
  await write(db, () => record(db, id, a, memberId));
}

/** The same for several things at once: all of them or none, and the screens read it all again only once. */
export async function actAll(db: SQLiteDatabase, ids: string[], a: Action, memberId: string | null) {
  await write(db, async () => {
    for (const id of ids) await record(db, id, a, memberId);
  });
}

/** act() inside a write() of your own. */
export async function record(db: SQLiteDatabase, id: string, a: Action, memberId: string | null) {
  const t = today();
  const ts = nowTs();
  switch (a.type) {
    case 'used':
      await db.runAsync(
        `UPDATE stock SET last_used_on = ?, last_used_by = ?, level = COALESCE(?, level),
           pct = CASE WHEN ? = 'na' THEN NULL ELSE COALESCE(?, pct) END, count = COALESCE(?, count),
           location_id = COALESCE(?, location_id),
           opened_on = COALESCE(opened_on, CASE WHEN kind = 'bought' THEN ? END), updated_at = ? WHERE id = ?`,
        t, memberId, a.level ?? null, a.level ?? null, a.pct ?? null, a.count ?? null, a.locationId ?? null, t, ts, id,
      );
      // detail: the level, plus the percentage when known ("half:60")
      await logEvent(db, id, memberId, 'used', a.level ? (a.pct != null ? `${a.level}:${a.pct}` : a.level) : undefined);
      if (a.locationId) await logEvent(db, id, memberId, 'put_back', a.locationId);
      break;
    case 'opened':
      await db.runAsync('UPDATE stock SET opened_on = ?, updated_at = ? WHERE id = ?', t, ts, id);
      await logEvent(db, id, memberId, 'opened');
      break;
    case 'moved':
      await db.runAsync('UPDATE stock SET location_id = ?, updated_at = ? WHERE id = ?', a.locationId, ts, id);
      await logEvent(db, id, memberId, 'moved', a.locationId);
      break;
    case 'finished':
    case 'discarded':
      await db.runAsync(
        `UPDATE stock SET status = ?, last_used_on = CASE WHEN ? = 'finished' THEN ? ELSE last_used_on END,
           last_used_by = CASE WHEN ? = 'finished' THEN ? ELSE last_used_by END, updated_at = ? WHERE id = ?`,
        a.type, a.type, t, a.type, memberId, ts, id,
      );
      await logEvent(db, id, memberId, a.type);
      break;
    case 'restored': {
      // finishing it counted as a use: go back to the last real one
      const s = await db.getFirstAsync<{ status: string }>('SELECT status FROM stock WHERE id = ?', id);
      if (s?.status === 'finished') {
        const u = await db.getFirstAsync<{ member_id: string | null; at: string }>(`SELECT member_id, at FROM events WHERE stock_id = ? AND action = 'used' ORDER BY at DESC LIMIT 1`, id);
        await db.runAsync('UPDATE stock SET last_used_on = ?, last_used_by = ? WHERE id = ?', u ? today(new Date(u.at)) : null, u?.member_id ?? null, id);
      }
      await db.runAsync(`UPDATE stock SET status = 'active', updated_at = ? WHERE id = ?`, ts, id);
      await logEvent(db, id, memberId, 'restored');
      break;
    }
  }
}

export interface EventView {
  id: string;
  action: string;
  detail: string | null;
  at: string;
  member_name: string | null;
  member_coat: string | null;
}

export async function listEvents(db: SQLiteDatabase, stockId: string): Promise<EventView[]> {
  return db.getAllAsync<EventView>(
    `SELECT e.id, e.action, e.detail, e.at, m.name AS member_name, m.coat AS member_coat
     FROM events e LEFT JOIN members m ON m.id = e.member_id WHERE e.stock_id = ? ORDER BY e.at DESC LIMIT 30`,
    stockId,
  );
}

/** Items per place; '' counts those whose place is gone. */
export async function countByLocation(db: SQLiteDatabase): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ location_id: string | null; n: number }>(
    `SELECT l.id AS location_id, COUNT(*) AS n FROM stock s LEFT JOIN locations l ON l.id = s.location_id AND l.deleted = 0
      WHERE s.status = 'active' AND s.deleted = 0 GROUP BY l.id`,
  );
  return Object.fromEntries(rows.map((r) => [r.location_id ?? '', r.n]));
}
