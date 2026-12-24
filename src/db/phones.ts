import type { SQLiteDatabase } from 'expo-sqlite';
import type { Member } from './repo';
import { write } from './write';

/**
 * Which cat each phone is. The choice itself is this phone's own ('me' in settings) and never travels; what the phones
 * share is one row each saying what they chose, so that nobody takes the other's cat, or renames it, by accident.
 */
const DEV = `(SELECT value FROM sync_meta WHERE key = 'dev')`;
const ME = `(SELECT value FROM settings WHERE key = 'me')`;
const SHARES = `EXISTS (SELECT 1 FROM settings WHERE key = 'pairing' AND value IS NOT NULL)`;

/** Say which cat this phone is, if that isn't known yet. Inside a write(). */
export const claim = (db: SQLiteDatabase) =>
  db.runAsync(
    `INSERT INTO phones (id, member_id, updated_at) SELECT ${DEV}, ${ME}, ? WHERE ${ME} IS NOT NULL
       ON CONFLICT (id) DO UPDATE SET member_id = excluded.member_id, updated_at = excluded.updated_at, deleted = 0
       WHERE member_id IS NOT excluded.member_id OR deleted = 1`,
    new Date().toISOString(),
  );

/** Does the others' picture of this phone need putting right? */
export const mustClaim = async (db: SQLiteDatabase) =>
  !!(await db.getFirstAsync(
    `SELECT 1 FROM settings s WHERE s.key = 'me' AND s.value IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM phones p WHERE p.id = ${DEV} AND p.member_id = s.value AND p.deleted = 0)`,
  ));

/** Has another phone, one from before phones said which cat they are, had a hand in this cat? */
const ELSEWHERE = `NOT EXISTS (SELECT 1 FROM phones WHERE id != ${DEV})
  AND EXISTS (SELECT 1 FROM clock WHERE tbl = 'members' AND id = m.id AND dev != ${DEV})`;

/**
 * The cats other phones are. While the other phone still has an older version it can't say; but if there is only one
 * cat, and that phone made it or changed it, then that is who it is.
 */
export async function catsElsewhere(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM members m WHERE deleted = 0 AND ${SHARES} AND (
       EXISTS (SELECT 1 FROM phones p WHERE p.member_id = m.id AND p.deleted = 0 AND p.id != ${DEV})
       OR (${ELSEWHERE} AND (SELECT COUNT(*) FROM members WHERE deleted = 0) = 1))
     ORDER BY id`,
  );
  return rows.map((r) => r.id);
}

/** Both phones are the same cat, and nobody has said that this is right. */
export async function sameCat(db: SQLiteDatabase): Promise<Member | null> {
  const m = await db.getFirstAsync<Member>(
    `SELECT id, name, coat FROM members WHERE deleted = 0 AND id = ${ME} AND id IS NOT (SELECT value FROM settings WHERE key = 'same_cat_ok')`,
  );
  return m && (await catsElsewhere(db)).includes(m.id) ? m : null;
}

/** Just joined: does this phone still have to say which cat it is? Not if it came with one of its own. */
export async function mustChoose(db: SQLiteDatabase): Promise<boolean> {
  const me = await db.getFirstAsync<{ id: string; unsure: number }>(`SELECT id, ${ELSEWHERE} AS unsure FROM members m WHERE deleted = 0 AND id = ${ME}`);
  return !me || !!me.unsure || (await catsElsewhere(db)).includes(me.id);
}

/**
 * This phone is this cat from now on; a cat that isn't there yet is added. `mine`: they are sure although another phone
 * says it is that cat (their old phone, or both are theirs), so that one is no longer counted, until it says so again.
 */
export async function beCat(db: SQLiteDatabase, cat: Member, mine = false): Promise<void> {
  const ts = new Date().toISOString();
  await write(db, async () => {
    const was = await db.getFirstAsync<{ id: string; unsure: number }>(`SELECT id, ${ELSEWHERE} AS unsure FROM members m WHERE id = ${ME}`);
    const shared = !!was && was.id !== cat.id && (!!was.unsure || (await catsElsewhere(db)).includes(was.id));
    await db.runAsync(
      'INSERT INTO members (id, name, coat, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING',
      cat.id, cat.name.trim(), cat.coat, ts, ts,
    );
    await db.runAsync(`INSERT INTO settings (key, value) VALUES ('me', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`, cat.id);
    if (mine) {
      await db.runAsync(`UPDATE phones SET deleted = 1, updated_at = ? WHERE member_id = ? AND id != ${DEV}`, ts, cat.id);
      await db.runAsync(`INSERT OR REPLACE INTO settings (key, value) VALUES ('same_cat_ok', ?)`, cat.id);
    }
    if (shared) await takeAlong(db, was.id, cat.id);
    await claim(db);
  });
}

/** Two phones were one cat and this one gets its own: what was done on this phone goes with it, the rest stays. */
async function takeAlong(db: SQLiteDatabase, from: string, to: string) {
  for (const [t, col] of [['events', 'member_id'], ['stock', 'last_used_by'], ['stock', 'added_by'], ['shopping', 'added_by']] as const)
    await db.runAsync(
      `UPDATE ${t} SET ${col} = ? WHERE ${col} = ? AND ${DEV} = COALESCE(
         (SELECT dev FROM clock c WHERE c.tbl = '${t}' AND c.id = ${t}.id AND c.field = '${col}'),
         (SELECT dev FROM clock c WHERE c.tbl = '${t}' AND c.id = ${t}.id AND c.field = '*'))`,
      to, from,
    );
}
