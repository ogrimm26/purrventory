import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '@/db/repo';
import { onDbChange } from '@/db/bus';
import { write } from '@/db/write';
import { keysFrom, open, seal, newSecret } from './crypto';
import { join, round, start, waiting, type Wire } from './round';
import type { Pairing } from './pair';

/**
 * Keeps this phone's list and the shared one together while the app is open: a moment after every change here, when
 * the app comes back to the front, and every few seconds in between. Nothing on screen ever waits for it.
 */
export type SyncState =
  | { on: false }
  | {
      on: true;
      /** 'ok' up to date; 'busy' talking; 'offline' no signal; 'asleep' the free project was paused; 'broken' needs a look */
      state: 'ok' | 'busy' | 'offline' | 'asleep' | 'broken';
      /** last time both were the same, ms */
      last: number | null;
      waiting: number;
      problem?: string;
    };

/** What went wrong, in words for the screen. */
export class SyncError extends Error {
  kind: 'offline' | 'asleep' | 'setup' | 'key' | 'household' | 'server';
  constructor(kind: SyncError['kind'], message: string) {
    super(message);
    this.kind = kind;
  }
}

const EVERY = 20_000;
const SLOWEST = 5 * 60_000;

async function wire(p: Pairing): Promise<Wire> {
  const keys = await keysFrom(p.secret);
  const legacy = p.key.startsWith('eyJ'); // the older kind of key is a token as well
  return {
    token: keys.token,
    seal: (slot, text) => seal(keys, slot, text),
    open: (slot, body) => open(keys, slot, body),
    write,
    rpc: async (fn, args) => {
      const stop = new AbortController();
      const t = setTimeout(() => stop.abort(), 20_000);
      let res: Response;
      try {
        res = await fetch(`${p.url}/rest/v1/rpc/${fn}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: p.key, ...(legacy ? { Authorization: `Bearer ${p.key}` } : {}) },
          body: JSON.stringify(args),
          signal: stop.signal,
        });
      } catch {
        // a paused project has no address either, so offline and asleep can look the same here
        throw new SyncError('offline', 'No answer from the shared list. It will catch up when there is signal.');
      } finally {
        clearTimeout(t);
      }
      if (res.ok) return res.json();
      const text = await res.text().catch(() => '');
      if (/wrong household/.test(text)) throw new SyncError('household', 'This list belongs to another invite. Ask for a new one.');
      if (/PGRST202|Could not find the function|42501|permission denied/.test(text)) throw new SyncError('setup', 'The project is there, but the setup script hasn’t been run in it yet.');
      if (res.status === 401 || res.status === 403) throw new SyncError('key', 'The project didn’t accept that key. Copy the publishable key again.');
      if (res.status === 540 || /paused/i.test(text)) throw new SyncError('asleep', 'The free project has gone to sleep. Wake it from the Supabase website.');
      throw new SyncError('server', `The shared list answered with an error (${res.status}).`);
    },
  };
}

// ---------- state for the screens ----------

let now: SyncState = { on: false };
const listeners = new Set<() => void>();
const show = (s: SyncState) => {
  now = s;
  listeners.forEach((l) => l());
};
export const useSync = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => now, () => now);

// ---------- pairing ----------

const saved = async (db: SQLiteDatabase): Promise<Pairing | null> => {
  const s = await getSetting(db, 'pairing');
  return s ? (JSON.parse(s) as Pairing) : null;
};
export const getPairing = saved;

/** First phone. Throws a SyncError with words for the screen. */
export async function startSharing(db: SQLiteDatabase, url: string, key: string): Promise<Pairing> {
  const p = { url, key, secret: newSecret() };
  await start(db, await wire(p));
  await setSetting(db, 'pairing', JSON.stringify(p));
  begin(db);
  return p;
}

/** Second phone, or this one again after a reinstall. */
export async function joinSharing(db: SQLiteDatabase, p: Pairing): Promise<void> {
  await join(db, await wire(p));
  await setSetting(db, 'pairing', JSON.stringify(p));
  begin(db);
}

/** This phone keeps its list and goes its own way; the other phone is not touched. */
export async function stopSharing(db: SQLiteDatabase) {
  end();
  await setSetting(db, 'pairing', null);
  show({ on: false });
}

// ---------- the loop ----------

let running: { stop: () => void; poke: () => void } | null = null;
const end = () => {
  running?.stop();
  running = null;
};

/** Try now, for a "Try again" button or a pull to refresh. */
export const syncNow = () => running?.poke();

/** Start keeping the list in step, if this phone shares it. Safe to call again. */
export function begin(db: SQLiteDatabase): () => void {
  end();
  let alive = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let again = false;
  let fails = 0;
  let w: Wire | null = null;
  let last: number | null = null;

  const awake = () => (Platform.OS === 'web' ? document.visibilityState !== 'hidden' : AppState.currentState !== 'background');
  const next = (ms: number) => {
    clearTimeout(timer);
    if (alive) timer = setTimeout(go, ms);
  };
  const go = async () => {
    if (!alive || !w) return;
    if (busy) {
      again = true;
      return;
    }
    if (!awake()) return; // coming back to the front pokes it
    busy = true;
    if (now.on) show({ ...now, state: now.state === 'ok' ? 'ok' : 'busy' });
    try {
      await round(db, w);
      fails = 0;
      last = Date.now();
      if (alive) show({ on: true, state: 'ok', last, waiting: 0 });
    } catch (e) {
      fails++;
      const kind = e instanceof SyncError ? e.kind : 'server';
      if (!(e instanceof SyncError)) console.warn('[sync]', e);
      const n = await waiting(db).catch(() => 0);
      if (alive)
        show({
          on: true,
          state: kind === 'offline' ? 'offline' : kind === 'asleep' ? 'asleep' : 'broken',
          last,
          waiting: n,
          problem: e instanceof SyncError ? e.message : 'Something went wrong while sharing. It will try again.',
        });
    }
    busy = false;
    next(again ? 300 : fails ? Math.min(SLOWEST, EVERY * 2 ** (fails - 1)) : EVERY);
    again = false;
  };
  const poke = () => {
    fails = 0;
    next(0);
  };
  // our own changes: a moment later, so a burst of taps goes as one. The other phone's changes queue nothing.
  const offChange = onDbChange(() => {
    waiting(db)
      .then((n) => n > 0 && next(busy ? 1500 : 800))
      .catch(() => {});
  });
  const sub = AppState.addEventListener('change', (s) => s === 'active' && poke());
  if (Platform.OS === 'web') window.addEventListener('online', poke);

  saved(db)
    .then(async (p) => {
      if (!p || !alive) return;
      show({ on: true, state: 'busy', last: null, waiting: 0 });
      w = await wire(p);
      next(0);
    })
    .catch((e) => console.warn('[sync]', e));

  const me = {
    poke,
    stop: () => {
      alive = false;
      clearTimeout(timer);
      offChange();
      sub.remove();
      if (Platform.OS === 'web') window.removeEventListener('online', poke);
    },
  };
  running = me;
  return () => {
    if (running === me) end();
    else me.stop();
  };
}
