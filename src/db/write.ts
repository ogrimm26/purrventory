import type { SQLiteDatabase } from 'expo-sqlite';
import { bump } from './bus';

/**
 * Every write goes through here: one at a time, all of it or none of it. A second BEGIN on the same connection fails,
 * and its ROLLBACK would undo the first one's work. Screens re-read once, after the commit.
 * Never call write() from inside a write(): it would wait for itself.
 */
let queue: Promise<unknown> = Promise.resolve();

/** `silent`: nothing a screen shows changes, so none need to re-read. */
export function write<T>(db: SQLiteDatabase, fn: () => Promise<T>, silent = false): Promise<T> {
  const mine = queue.then(async () => {
    let out!: T;
    await db.withTransactionAsync(async () => {
      out = await fn();
    });
    return out;
  });
  queue = mine.catch(() => {});
  return mine.then((out) => {
    if (!silent) bump();
    return out;
  });
}
