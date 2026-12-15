import { useEffect, useState, useSyncExternalStore } from 'react';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';

/**
 * Tiny change bus: every write calls bump(); every useDbQuery re-runs when the
 * version changes. Plenty for a two-person household database.
 */
let version = 0;
const listeners = new Set<() => void>();

export function bump() {
  version += 1;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDbVersion() {
  return useSyncExternalStore(subscribe, () => version, () => version);
}

export function useDbQuery<T>(fn: (db: SQLiteDatabase) => Promise<T>, deps: unknown[], initial: T) {
  const db = useSQLiteContext();
  const v = useDbVersion();
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  // Re-run when the db changes, any write happens, or the caller's deps change.
  const key = JSON.stringify(deps);
  useEffect(() => {
    let alive = true;
    fn(db)
      .then((r) => alive && setData(r))
      .catch((e) => console.warn('[db]', e))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, v, key]);
  return { data, loading };
}
