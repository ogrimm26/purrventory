/**
 * What two phones (and a backup file) share. Pure, so the tests can use it.
 *
 * Every shared row carries a clock per field: when it last changed and on which phone. The newer change of each field
 * wins, so one phone can move the milk while the other logs a glass of it, and both stay (src/domain/merge.ts).
 */
export const TABLES = {
  members: ['name', 'coat', 'created_at', 'updated_at', 'deleted'],
  locations: ['name', 'parent_id', 'storage', 'sort', 'updated_at', 'deleted'],
  stock: [
    'name', 'category', 'kind', 'level', 'pct', 'count', 'size_qty', 'size_unit', 'bought_on', 'expires_on', 'expires_guess', 'opened_on',
    'open_life_days', 'location_id', 'last_used_on', 'last_used_by', 'status', 'note', 'barcode', 'added_by', 'created_at', 'updated_at', 'deleted',
  ],
  shopping: ['name', 'category', 'status', 'why', 'stock_id', 'added_by', 'created_at', 'updated_at', 'deleted'],
  events: ['stock_id', 'member_id', 'action', 'detail', 'at'],
  phones: ['member_id', 'updated_at', 'deleted'], // which cat each phone is; id: the phone's 'dev' (phones.ts)
} as const;

export type Table = keyof typeof TABLES;
export const TABLE_NAMES = Object.keys(TABLES) as Table[];

/** Fields that mean something only together: a change to one is a change to all of them. */
const TOGETHER: Partial<Record<Table, string[][]>> = {
  stock: [
    ['level', 'pct'],
    ['size_qty', 'size_unit'],
    ['expires_on', 'expires_guess'],
    ['last_used_on', 'last_used_by'],
  ],
};

const NOW_MS = `CAST(ROUND((julianday('now') - 2440587.5) * 86400000) AS INTEGER)`;
/** An ISO time stored in a column, in milliseconds. */
const msOf = (col: string) => `COALESCE(CAST(ROUND((julianday(${col}) - 2440587.5) * 86400000) AS INTEGER), 0)`;
const DEV = `(SELECT value FROM sync_meta WHERE key = 'dev')`;
/** Off while another phone's changes are being written: those keep their own clocks. */
const LOCAL = `(SELECT value FROM sync_meta WHERE key = 'applying') = '0'`;

/** The database notes every change itself, so no screen or query can forget to. Rebuilt at each start, from the lists above. */
export function triggerSql(): string {
  return TABLE_NAMES.map((t) => {
    const changed = TABLES[t].map((f) => {
      const mates = TOGETHER[t]?.find((g) => g.includes(f)) ?? [f];
      return `SELECT '${f}' AS f WHERE ${mates.map((m) => `OLD.${m} IS NOT NEW.${m}`).join(' OR ')}`;
    });
    const queue = `INSERT INTO outbox (tbl, id, n) VALUES ('${t}', NEW.id, 1) ON CONFLICT (tbl, id) DO UPDATE SET n = n + 1;`;
    return `
    DROP TRIGGER IF EXISTS sync_${t}_insert;
    CREATE TRIGGER sync_${t}_insert AFTER INSERT ON ${t} WHEN ${LOCAL} BEGIN
      INSERT OR REPLACE INTO clock (tbl, id, field, ms, dev) VALUES ('${t}', NEW.id, '*', ${NOW_MS}, ${DEV});
      ${queue}
    END;
    DROP TRIGGER IF EXISTS sync_${t}_update;
    CREATE TRIGGER sync_${t}_update AFTER UPDATE ON ${t} WHEN ${LOCAL} BEGIN
      INSERT INTO clock (tbl, id, field, ms, dev)
        SELECT '${t}', NEW.id, f,
          MAX(${NOW_MS}, COALESCE((SELECT MAX(ms) FROM clock WHERE tbl = '${t}' AND id = NEW.id AND field IN (f, '*')), 0) + 1), ${DEV}
        FROM (${changed.join(' UNION ALL ')}) WHERE true
        ON CONFLICT (tbl, id, field) DO UPDATE SET ms = excluded.ms, dev = excluded.dev;
      ${queue}
    END;`;
  }).join('\n');
}

/** Clocks for everything written before there were clocks, and all of it waiting to be shared. */
export function firstClocksSql(): string {
  // the tables of that day: a later one doesn't exist yet when this runs
  return (['members', 'locations', 'stock', 'shopping', 'events'] as const).map((t) => {
    const when = msOf(t === 'events' ? 'at' : 'updated_at');
    return `
    INSERT OR IGNORE INTO clock (tbl, id, field, ms, dev) SELECT '${t}', id, '*', ${when}, ${DEV} FROM ${t};
    INSERT OR IGNORE INTO outbox (tbl, id, n) SELECT '${t}', id, 1 FROM ${t};`;
  }).join('\n');
}
