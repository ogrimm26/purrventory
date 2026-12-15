import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';

/**
 * Schema notes (sync-ready for milestone M2):
 *  - TEXT UUID primary keys so two phones can create rows offline without clashes.
 *  - every mutable row has updated_at (ISO timestamp) and a soft-delete flag.
 *  - events is an append-only log of who did what, so merges never lose history.
 */
const MIGRATIONS: string[] = [
  /* v1 */ `
  PRAGMA journal_mode = WAL;
  CREATE TABLE members (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    coat TEXT NOT NULL DEFAULT 'ginger',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE locations (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    parent_id TEXT REFERENCES locations(id),
    storage TEXT NOT NULL CHECK (storage IN ('fridge','freezer','shelf','counter')),
    sort INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE stock (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    kind TEXT NOT NULL DEFAULT 'bought' CHECK (kind IN ('bought','prepped')),
    level TEXT NOT NULL DEFAULT 'full' CHECK (level IN ('full','half','low','out')),
    count INTEGER,
    bought_on TEXT NOT NULL,
    expires_on TEXT,
    opened_on TEXT,
    open_life_days INTEGER,
    location_id TEXT REFERENCES locations(id),
    last_used_on TEXT,
    last_used_by TEXT REFERENCES members(id),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','finished','discarded')),
    note TEXT,
    barcode TEXT,
    added_by TEXT REFERENCES members(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX stock_status ON stock(status, deleted);
  CREATE INDEX stock_name ON stock(name COLLATE NOCASE);
  CREATE TABLE events (
    id TEXT PRIMARY KEY NOT NULL,
    stock_id TEXT NOT NULL REFERENCES stock(id),
    member_id TEXT REFERENCES members(id),
    action TEXT NOT NULL,
    detail TEXT,
    at TEXT NOT NULL
  );
  CREATE INDEX events_stock ON events(stock_id, at);
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT);
  `,
];

type Seed = { name: string; storage: 'fridge' | 'freezer' | 'shelf' | 'counter'; children?: string[] };
const DEFAULT_LOCATIONS: Seed[] = [
  { name: 'Fridge', storage: 'fridge', children: ['Top shelf', 'Middle shelf', 'Door', 'Veg drawer'] },
  { name: 'Freezer', storage: 'freezer' },
  { name: 'Kitchen shelves', storage: 'shelf', children: ['Spice rack', 'Dal & grains', 'Snack cupboard'] },
  { name: 'Store room', storage: 'shelf' },
  { name: 'Counter', storage: 'counter', children: ['Fruit basket'] },
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.execAsync(MIGRATIONS[version]);
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
    if (version === 1) await seedLocations(db);
  }
}

async function seedLocations(db: SQLiteDatabase) {
  const now = new Date().toISOString();
  let sort = 0;
  for (const loc of DEFAULT_LOCATIONS) {
    const id = randomUUID();
    await db.runAsync(
      'INSERT INTO locations (id, name, parent_id, storage, sort, updated_at) VALUES (?, ?, NULL, ?, ?, ?)',
      id, loc.name, loc.storage, sort++, now,
    );
    for (const child of loc.children ?? []) {
      await db.runAsync(
        'INSERT INTO locations (id, name, parent_id, storage, sort, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        randomUUID(), child, id, loc.storage, sort++, now,
      );
    }
  }
}
