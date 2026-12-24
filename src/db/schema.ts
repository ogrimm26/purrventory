import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { firstClocksSql, triggerSql } from './tables';

/**
 * Schema notes (two phones share these rows, see tables.ts and src/sync):
 *  - TEXT UUID primary keys so two phones can create rows offline without clashes.
 *  - every mutable row has updated_at (ISO timestamp) and a soft-delete flag.
 *  - events is an append-only log of who did what, so merges never lose history.
 */
const MIGRATIONS: string[] = [
  /* v1 */ `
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
  /* v2: level 'na' (not tracked) + pack size. SQLite can't change a CHECK, so
     rebuild the table (the documented 12-step way; foreign keys off meanwhile). */ `
  CREATE TABLE stock_new (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    kind TEXT NOT NULL DEFAULT 'bought' CHECK (kind IN ('bought','prepped')),
    level TEXT NOT NULL DEFAULT 'full' CHECK (level IN ('full','half','low','out','na')),
    count INTEGER,
    size_qty REAL,
    size_unit TEXT CHECK (size_unit IN ('g','ml')),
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
  INSERT INTO stock_new (id, name, category, kind, level, count, bought_on, expires_on, opened_on, open_life_days, location_id,
    last_used_on, last_used_by, status, note, barcode, added_by, created_at, updated_at, deleted)
  SELECT id, name, category, kind, level, count, bought_on, expires_on, opened_on, open_life_days, location_id,
    last_used_on, last_used_by, status, note, barcode, added_by, created_at, updated_at, deleted FROM stock;
  DROP TABLE stock;
  ALTER TABLE stock_new RENAME TO stock;
  CREATE INDEX stock_status ON stock(status, deleted);
  CREATE INDEX stock_name ON stock(name COLLATE NOCASE);
  `,
  /* v3: amount left as a rough percentage (5–100); level stays as its coarse band. */
  `
  ALTER TABLE stock ADD COLUMN pct INTEGER;
  UPDATE stock SET pct = CASE level WHEN 'full' THEN 100 WHEN 'half' THEN 50 WHEN 'low' THEN 25 WHEN 'out' THEN 8 END;
  `,
  /* v4: the shopping list, dates that are only our guess, and what sharing needs: a clock per changed field and the
     rows not sent yet (tables.ts). `clock` holds one '*' row per item until a field of it changes. */
  `
  ALTER TABLE stock ADD COLUMN expires_guess INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE shopping (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    status TEXT NOT NULL DEFAULT 'need', -- need, got (in the basket), done (put away), removed
    why TEXT,                            -- low, finished, gone (thrown out), typed, meal
    stock_id TEXT,                       -- the item that ran out
    added_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE clock (tbl TEXT NOT NULL, id TEXT NOT NULL, field TEXT NOT NULL, ms INTEGER NOT NULL, dev TEXT NOT NULL,
    PRIMARY KEY (tbl, id, field)) WITHOUT ROWID;
  CREATE TABLE outbox (tbl TEXT NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (tbl, id)) WITHOUT ROWID;
  CREATE TABLE sync_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT) WITHOUT ROWID;
  INSERT INTO sync_meta VALUES ('applying', '0'), ('dev', lower(hex(randomblob(6))));
  ${firstClocksSql()}
  `,
  /* v5: which cat each phone is, so two phones don't end up as one (phones.ts). */
  `
  CREATE TABLE phones (id TEXT PRIMARY KEY NOT NULL, member_id TEXT, updated_at TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
  `,
];
export const SCHEMA_VERSION = MIGRATIONS.length;

type Seed = { name: string; storage: 'fridge' | 'freezer' | 'shelf' | 'counter'; children?: string[] };
const DEFAULT_LOCATIONS: Seed[] = [
  { name: 'Fridge', storage: 'fridge', children: ['Top shelf', 'Middle shelf', 'Door', 'Veg drawer'] },
  { name: 'Freezer', storage: 'freezer' },
  { name: 'Kitchen shelves', storage: 'shelf', children: ['Spice rack', 'Dal & grains', 'Snack cupboard'] },
  { name: 'Store room', storage: 'shelf' },
  { name: 'Counter', storage: 'counter', children: ['Counter rack', 'Fruit basket'] },
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;'); // neither works inside a transaction
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    // all of a step or none of it: a page closed half way starts it again next time
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      if (version === 0) await seedLocations(db);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
  // Foreign keys stay off: another phone's rows can arrive before the place or person they name, and nothing is ever
  // really deleted here. Every query copes with a missing one.
  await db.execAsync(`${triggerSql()}\n UPDATE sync_meta SET value = '0' WHERE key = 'applying';`);
  await addMissingLocations(db);
}

/** Spots added after first install (e.g. the counter rack), added once if missing. */
async function addMissingLocations(db: SQLiteDatabase) {
  const done = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'seed_counter_rack'");
  if (done) return;
  const counter = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM locations WHERE parent_id IS NULL AND storage = 'counter' AND deleted = 0 ORDER BY sort LIMIT 1",
  );
  const has = await db.getFirstAsync<{ id: string }>("SELECT id FROM locations WHERE name = 'Counter rack' AND deleted = 0");
  if (counter && !has) {
    const now = new Date().toISOString();
    await db.runAsync(
      'INSERT INTO locations (id, name, parent_id, storage, sort, updated_at) VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM locations), ?)',
      randomUUID(), 'Counter rack', counter.id, 'counter', now,
    );
  }
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('seed_counter_rack', '1')");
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
