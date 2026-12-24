import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { today } from '@/domain/expiry';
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

let day = today();
/** A new day changes every "days left" though nothing was written: read it all again. */
export function useDayRollover() {
  useEffect(() => {
    const check = () => {
      if (today() === day) return;
      day = today();
      bump();
    };
    const sub = AppState.addEventListener('change', check); // back to the tab the next morning
    const t = setInterval(check, 30_000); // left open over midnight
    return () => {
      sub.remove();
      clearInterval(t);
    };
  }, []);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** For things that aren't a screen (sharing). Returns how to stop listening. */
export const onDbChange = (l: () => void): (() => void) => {
  subscribe(l);
  return () => listeners.delete(l);
};

export function useDbVersion() {
  return useSyncExternalStore(subscribe, () => version, () => version);
}

/**
 * `fresh` is false while `data` still belongs to earlier deps (the last search term, say): the old data stays up so
 * the screen doesn't blank, but nothing may be claimed from it.
 */
export function useDbQuery<T>(fn: (db: SQLiteDatabase) => Promise<T>, deps: unknown[], initial: T) {
  const db = useSQLiteContext();
  const v = useDbVersion();
  // Re-run when the db changes, any write happens, or the caller's deps change.
  const key = JSON.stringify(deps);
  const [state, setState] = useState<{ data: T; key: string | null; loading: boolean }>({ data: initial, key: null, loading: true });
  useEffect(() => {
    let alive = true;
    fn(db)
      .then(
        (r) =>
          alive &&
          setState((s) => {
            const same = JSON.stringify(r) === JSON.stringify(s.data);
            // an unrelated write: keep the old object, so nothing re-renders (a re-render would cut a tab's slide short)
            if (same && s.key === key && !s.loading) return s;
            return { data: same ? s.data : r, key, loading: false };
          }),
      )
      .catch((e) => {
        console.warn('[db]', e);
        if (alive) setState((s) => (s.loading ? { ...s, loading: false } : s));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, v, key]);
  return { data: state.data, loading: state.loading, fresh: state.key === key };
}
